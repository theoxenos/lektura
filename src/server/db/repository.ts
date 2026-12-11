import { randomUUID } from 'node:crypto';
import { and, eq, inArray, sql } from 'drizzle-orm';
import type { BetterSQLite3Database, BetterSQLiteTransaction } from 'drizzle-orm/better-sqlite3';
import type { ActivityLog, AiSettings, Lesson, TrackedStatus, UserChallenge, UserProfile, WordEntry } from '../../types';
import { makeWordId, normalizeTerm } from '../../utils/tokenizer';
import { BACKUP_GUEST_ID, BACKUP_SEED_KEY } from './seed';
import { createDefaultGuestState } from './defaults';
import type { StateAction } from './actions';
import * as schema from './schema';
import {
  activityLogs,
  aiSettings,
  appMetadata,
  challenges,
  completedPages,
  guestProfiles,
  lessonProgress,
  userLessons,
  wordTags,
  words,
} from './schema';

type RepositoryDatabase = BetterSQLite3Database<typeof schema>;
type RepositoryTransaction = BetterSQLiteTransaction<typeof schema, any>;
type ActivityDelta = Partial<Omit<ActivityLog, 'dateKey' | 'language'>>;
type StateActionResult = { ok: boolean; reason?: string; lesson?: Lesson } | void;

export interface PersistedLearningState {
  profile: UserProfile;
  words: WordEntry[];
  userLessons: Lesson[];
  activityLogs: ActivityLog[];
  challenges: UserChallenge[];
  lessonProgress: Record<string, { currentPage: number; completedPages: number[]; isCompleted: boolean }>;
  aiSettings: AiSettings;
}

function getTodayKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function insertInBatches<T>(values: T[], insert: (batch: T[]) => void): void {
  for (let index = 0; index < values.length; index += 40) {
    insert(values.slice(index, index + 40));
  }
}

function toWordRow(guestId: string, word: WordEntry) {
  const { tags: _tags, ...entry } = word;
  return { guestId, ...entry };
}

function toLessonRow(guestId: string, lesson: Lesson) {
  return {
    guestId,
    id: lesson.id,
    language: lesson.language,
    title: lesson.title,
    subtitle: lesson.subtitle ?? null,
    category: lesson.category,
    courseId: lesson.courseId ?? null,
    courseTitle: lesson.courseTitle ?? null,
    episodeNumber: lesson.episodeNumber ?? null,
    level: lesson.level,
    coverImage: lesson.coverImage ?? null,
    sourceType: lesson.sourceType,
    sourceUrl: lesson.sourceUrl ?? null,
    youtubeId: lesson.youtubeId ?? null,
    text: lesson.text,
    durationMinutes: lesson.durationMinutes ?? null,
    wordCount: lesson.wordCount,
  };
}

function mapLessonRow(row: typeof userLessons.$inferSelect, progress?: {
  currentPage: number;
  completedPages: number[];
  isCompleted: boolean;
}): Lesson {
  return {
    id: row.id,
    language: row.language,
    title: row.title,
    subtitle: row.subtitle ?? undefined,
    category: row.category,
    courseId: row.courseId ?? undefined,
    courseTitle: row.courseTitle ?? undefined,
    episodeNumber: row.episodeNumber ?? undefined,
    level: row.level,
    coverImage: row.coverImage ?? undefined,
    sourceType: row.sourceType,
    sourceUrl: row.sourceUrl ?? undefined,
    youtubeId: row.youtubeId ?? undefined,
    text: row.text,
    durationMinutes: row.durationMinutes ?? undefined,
    currentPage: progress?.currentPage ?? 0,
    completedPages: progress?.completedPages ?? [],
    isCompleted: progress?.isCompleted ?? false,
    wordCount: row.wordCount,
  };
}

function applyActivityDelta(
  transaction: RepositoryTransaction,
  guestId: string,
  dateKey: string,
  language: string,
  delta: ActivityDelta,
): void {
  const existing = transaction.select().from(activityLogs).where(and(
    eq(activityLogs.guestId, guestId),
    eq(activityLogs.dateKey, dateKey),
    eq(activityLogs.language, language),
  )).get();
  const values = {
    guestId,
    dateKey,
    language,
    wordsRead: Math.max(0, (existing?.wordsRead ?? 0) + (delta.wordsRead ?? 0)),
    listeningMinutes: Math.max(0, (existing?.listeningMinutes ?? 0) + (delta.listeningMinutes ?? 0)),
    linxCreated: Math.max(0, (existing?.linxCreated ?? 0) + (delta.linxCreated ?? 0)),
    reviewsDone: Math.max(0, (existing?.reviewsDone ?? 0) + (delta.reviewsDone ?? 0)),
    coinsEarned: Math.max(0, (existing?.coinsEarned ?? 0) + (delta.coinsEarned ?? 0)),
  };

  transaction.insert(activityLogs).values(values).onConflictDoUpdate({
    target: [activityLogs.guestId, activityLogs.dateKey, activityLogs.language],
    set: {
      wordsRead: values.wordsRead,
      listeningMinutes: values.listeningMinutes,
      linxCreated: values.linxCreated,
      reviewsDone: values.reviewsDone,
      coinsEarned: values.coinsEarned,
    },
  }).run();

  const profile = transaction.select().from(guestProfiles).where(eq(guestProfiles.id, guestId)).get();
  if (!profile) throw new Error('Guest profile is missing while updating activity.');

  const coinsGain = delta.coinsEarned ?? 0;
  const nextStreak = profile.lastActiveDate !== dateKey
    ? profile.streakDays + 1
    : Math.max(1, profile.streakDays);
  transaction.update(guestProfiles).set({
    coins: profile.coins + coinsGain,
    streakDays: nextStreak,
    longestStreak: Math.max(profile.longestStreak, nextStreak),
    lastActiveDate: dateKey,
  }).where(eq(guestProfiles.id, guestId)).run();

  const wordsRead = delta.wordsRead ?? 0;
  if (wordsRead !== 0) {
    transaction.update(challenges).set({
      progressWords: sql`${challenges.progressWords} + ${wordsRead}`,
    }).where(and(eq(challenges.guestId, guestId), eq(challenges.joined, true))).run();
  }
}

function insertDefaultGuest(transaction: RepositoryTransaction, guestId: string): void {
  const defaults = createDefaultGuestState();
  transaction.insert(guestProfiles).values({ id: guestId, ...defaults.profile }).run();
  transaction.insert(aiSettings).values({ guestId, ...defaults.aiSettings }).run();

  const wordRows = defaults.words.map((word) => toWordRow(guestId, word));
  insertInBatches(wordRows, (batch) => transaction.insert(words).values(batch).run());

  const tags = defaults.words.flatMap((word) => [...new Set(word.tags)].map((tag) => ({ guestId, wordId: word.id, tag })));
  insertInBatches(tags, (batch) => transaction.insert(wordTags).values(batch).run());

  const logs = defaults.activityLogs.map((activity) => ({ guestId, ...activity }));
  insertInBatches(logs, (batch) => transaction.insert(activityLogs).values(batch).run());

  const defaultChallenges = defaults.challenges.map((challenge) => ({ guestId, ...challenge }));
  insertInBatches(defaultChallenges, (batch) => transaction.insert(challenges).values(batch).run());
}

export function createLearningRepository(db: RepositoryDatabase) {
  function claimBackupDataset(transaction: RepositoryTransaction, guestId: string): boolean {
    const seedState = transaction.select().from(appMetadata).where(eq(appMetadata.key, BACKUP_SEED_KEY)).get();
    if (seedState?.value !== 'available') return false;

    const backupProfile = transaction.select().from(guestProfiles).where(eq(guestProfiles.id, BACKUP_GUEST_ID)).get();
    if (!backupProfile) throw new Error('Backup dataset is marked available, but its profile is missing.');

    transaction.insert(guestProfiles).values({ ...backupProfile, id: guestId }).run();

    const backupAiSettings = transaction.select().from(aiSettings).where(eq(aiSettings.guestId, BACKUP_GUEST_ID)).get();
    if (backupAiSettings) transaction.insert(aiSettings).values({ ...backupAiSettings, guestId }).run();

    const backupWords = transaction.select().from(words).where(eq(words.guestId, BACKUP_GUEST_ID)).all();
    insertInBatches(backupWords.map((word) => ({ ...word, guestId })), (batch) => transaction.insert(words).values(batch).run());

    const backupWordTags = transaction.select().from(wordTags).where(eq(wordTags.guestId, BACKUP_GUEST_ID)).all();
    insertInBatches(backupWordTags.map((tag) => ({ ...tag, guestId })), (batch) => transaction.insert(wordTags).values(batch).run());

    const backupLessons = transaction.select().from(userLessons).where(eq(userLessons.guestId, BACKUP_GUEST_ID)).all();
    insertInBatches(backupLessons.map((lesson) => ({ ...lesson, guestId })), (batch) => transaction.insert(userLessons).values(batch).run());

    const backupProgress = transaction.select().from(lessonProgress).where(eq(lessonProgress.guestId, BACKUP_GUEST_ID)).all();
    insertInBatches(backupProgress.map((progress) => ({ ...progress, guestId })), (batch) => transaction.insert(lessonProgress).values(batch).run());

    const backupPages = transaction.select().from(completedPages).where(eq(completedPages.guestId, BACKUP_GUEST_ID)).all();
    insertInBatches(backupPages.map((page) => ({ ...page, guestId })), (batch) => transaction.insert(completedPages).values(batch).run());

    const backupActivity = transaction.select().from(activityLogs).where(eq(activityLogs.guestId, BACKUP_GUEST_ID)).all();
    insertInBatches(backupActivity.map((activity) => ({ ...activity, guestId })), (batch) => transaction.insert(activityLogs).values(batch).run());

    const backupChallenges = transaction.select().from(challenges).where(eq(challenges.guestId, BACKUP_GUEST_ID)).all();
    insertInBatches(backupChallenges.map((challenge) => ({ ...challenge, guestId })), (batch) => transaction.insert(challenges).values(batch).run());

    transaction.update(appMetadata).set({ value: `claimed:${guestId}` }).where(eq(appMetadata.key, BACKUP_SEED_KEY)).run();
    transaction.delete(guestProfiles).where(eq(guestProfiles.id, BACKUP_GUEST_ID)).run();
    return true;
  }

  function ensureGuest(guestId: string): void {
    db.transaction((transaction) => {
      const existing = transaction.select({ id: guestProfiles.id }).from(guestProfiles)
        .where(eq(guestProfiles.id, guestId)).get();
      if (existing) return;

      if (!claimBackupDataset(transaction, guestId)) insertDefaultGuest(transaction, guestId);
    }, { behavior: 'immediate' });
  }

  function getState(guestId: string): PersistedLearningState {
    ensureGuest(guestId);

    const profileRow = db.select().from(guestProfiles).where(eq(guestProfiles.id, guestId)).get();
    const aiSettingsRow = db.select().from(aiSettings).where(eq(aiSettings.guestId, guestId)).get();
    if (!profileRow || !aiSettingsRow) throw new Error('Guest state is incomplete.');

    const wordRows = db.select().from(words).where(eq(words.guestId, guestId)).all();
    const tagRows = db.select().from(wordTags).where(eq(wordTags.guestId, guestId)).all();
    const tagsByWord = new Map<string, string[]>();
    for (const row of tagRows) tagsByWord.set(row.wordId, [...(tagsByWord.get(row.wordId) ?? []), row.tag]);

    const progressRows = db.select().from(lessonProgress).where(eq(lessonProgress.guestId, guestId)).all();
    const pageRows = db.select().from(completedPages).where(eq(completedPages.guestId, guestId)).all();
    const pagesByLesson = new Map<string, number[]>();
    for (const row of pageRows) pagesByLesson.set(row.lessonId, [...(pagesByLesson.get(row.lessonId) ?? []), row.pageIndex]);

    const progress: PersistedLearningState['lessonProgress'] = {};
    for (const row of progressRows) {
      progress[row.lessonId] = {
        currentPage: row.currentPage,
        completedPages: pagesByLesson.get(row.lessonId) ?? [],
        isCompleted: row.isCompleted,
      };
    }

    const lessonRows = db.select().from(userLessons).where(eq(userLessons.guestId, guestId)).all();
    const activityRows = db.select().from(activityLogs).where(eq(activityLogs.guestId, guestId)).all();
    const challengeRows = db.select().from(challenges).where(eq(challenges.guestId, guestId)).all();

    const { id: _guestId, ...profile } = profileRow;
    const { guestId: _aiGuestId, ...settings } = aiSettingsRow;
    return {
      profile,
      words: wordRows.map(({ guestId: _wordGuestId, ...word }) => ({ ...word, tags: tagsByWord.get(word.id) ?? [] })),
      userLessons: lessonRows.map((lesson) => mapLessonRow(lesson, progress[lesson.id])),
      activityLogs: activityRows.map(({ guestId: _activityGuestId, ...activity }) => activity),
      challenges: challengeRows.map(({ guestId: _challengeGuestId, ...challenge }) => challenge),
      lessonProgress: progress,
      aiSettings: settings,
    };
  }

  function applyAction(guestId: string, action: StateAction): StateActionResult {
    ensureGuest(guestId);

    switch (action.type) {
      case 'setActiveLanguage':
        db.update(guestProfiles).set({ activeLanguage: action.language }).where(eq(guestProfiles.id, guestId)).run();
        return { ok: true };

      case 'updatePreferences':
        db.update(guestProfiles).set(action.patch).where(eq(guestProfiles.id, guestId)).run();
        return { ok: true };

      case 'updateAiSettings':
        db.update(aiSettings).set(action.patch).where(eq(aiSettings.guestId, guestId)).run();
        return { ok: true };

      case 'saveWordStatus': {
        const dateKey = action.dateKey ?? getTodayKey();
        return db.transaction((transaction) => {
          const profile = transaction.select().from(guestProfiles).where(eq(guestProfiles.id, guestId)).get();
          if (!profile) throw new Error('Guest profile is missing while saving a word.');
          const term = action.input.term.trim();
          const normalizedTerm = (action.input.isPhrase ? term.toLowerCase() : normalizeTerm(term, profile.activeLanguage)).slice(0, 160);
          if (!normalizedTerm) return { ok: false, reason: 'Empty term' };

          const existing = transaction.select().from(words).where(and(
            eq(words.guestId, guestId),
            eq(words.language, profile.activeLanguage),
            eq(words.normalizedTerm, normalizedTerm),
          )).get();
          if (!existing && profile.planTier === 'free') {
            const trackedCount = transaction.select().from(words).where(eq(words.guestId, guestId)).all()
              .filter((word) => word.status !== 'known' && word.status !== 'ignored').length;
            if (trackedCount >= 20) {
              return { ok: false, reason: 'Free tier limit reached (20 saved Linx). Switch to Premium in Settings for unlimited Linx.' };
            }
          }

          const statusIntervals: Record<TrackedStatus, number> = {
            '1': 0,
            '2': 1,
            '3': 3,
            '4': 14,
            known: 30,
            ignored: 365,
          };
          const now = Date.now();
          const intervalDays = statusIntervals[action.input.status];
          const id = existing?.id ?? makeWordId(profile.activeLanguage, normalizedTerm);
          const word: WordEntry = {
            id,
            language: profile.activeLanguage,
            term: term.slice(0, 160),
            normalizedTerm,
            isPhrase: action.input.isPhrase ?? false,
            status: action.input.status,
            definition: action.input.definition.trim().slice(0, 500),
            contextSentence: action.input.contextSentence.trim().slice(0, 1000),
            notes: (action.input.notes ?? '').trim().slice(0, 1000),
            tags: (action.input.tags ?? []).map((tag) => tag.trim().slice(0, 40)).filter(Boolean).slice(0, 10),
            lessonId: action.input.lessonId.slice(0, 128),
            lessonTitle: action.input.lessonTitle.slice(0, 200),
            srsIntervalDays: intervalDays,
            srsStreak: existing?.srsStreak ?? 0,
            nextReviewAt: action.input.status === '1' ? now : now + intervalDays * 86400000,
            reviewCount: existing?.reviewCount ?? 0,
            createdAtMs: existing?.createdAtMs ?? now,
            updatedAtMs: now,
          };

          const row = toWordRow(guestId, word);
          transaction.insert(words).values(row).onConflictDoUpdate({
            target: [words.guestId, words.id],
            set: {
              language: row.language,
              term: row.term,
              normalizedTerm: row.normalizedTerm,
              isPhrase: row.isPhrase,
              status: row.status,
              definition: row.definition,
              contextSentence: row.contextSentence,
              notes: row.notes,
              lessonId: row.lessonId,
              lessonTitle: row.lessonTitle,
              srsIntervalDays: row.srsIntervalDays,
              srsStreak: row.srsStreak,
              nextReviewAt: row.nextReviewAt,
              reviewCount: row.reviewCount,
              createdAtMs: row.createdAtMs,
              updatedAtMs: row.updatedAtMs,
            },
          }).run();
          transaction.delete(wordTags).where(and(eq(wordTags.guestId, guestId), eq(wordTags.wordId, id))).run();
          const tagRows = [...new Set(word.tags)].map((tag) => ({ guestId, wordId: id, tag }));
          if (tagRows.length) transaction.insert(wordTags).values(tagRows).run();

          const isNewLinx = !existing && ['1', '2', '3'].includes(word.status);
          if (isNewLinx) applyActivityDelta(transaction, guestId, dateKey, profile.activeLanguage, { linxCreated: 1, coinsEarned: 5 });
          else if (!existing && word.status === 'known') applyActivityDelta(transaction, guestId, dateKey, profile.activeLanguage, { coinsEarned: 2 });
          return { ok: true };
        }, { behavior: 'immediate' });
      }

      case 'bulkUpdateWordStatus':
        if (action.wordIds.length) {
          db.update(words).set({ status: action.status, updatedAtMs: Date.now() }).where(and(
            eq(words.guestId, guestId),
            inArray(words.id, action.wordIds),
          )).run();
        }
        return;

      case 'deleteWordEntry':
        db.delete(words).where(and(eq(words.guestId, guestId), eq(words.id, action.wordId))).run();
        return;

      case 'recordReviewResult': {
        const dateKey = action.dateKey ?? getTodayKey();
        db.transaction((transaction) => {
          const target = transaction.select().from(words).where(and(
            eq(words.guestId, guestId),
            eq(words.id, action.wordId),
          )).get();
          if (!target) return;
          const profile = transaction.select().from(guestProfiles).where(eq(guestProfiles.id, guestId)).get();
          if (!profile) throw new Error('Guest profile is missing while recording a review.');

          let nextStatus = target.status as TrackedStatus;
          let nextStreak = target.srsStreak;
          let nextInterval = target.srsIntervalDays;
          if (action.correct) {
            nextStreak += 1;
            if (target.status === '1') {
              nextStatus = '2';
              nextInterval = 1;
            } else if (target.status === '2') {
              nextStatus = '3';
              nextInterval = 3;
            } else if (target.status === '3') {
              nextStatus = '4';
              nextInterval = 14;
            } else {
              nextStatus = '4';
              nextInterval = 30;
            }
          } else {
            nextStreak = 0;
            nextInterval = 0;
            if (target.status === '4' || target.status === 'known') nextStatus = '1';
            else if (target.status === '3') nextStatus = '2';
            else nextStatus = '1';
          }

          transaction.update(words).set({
            status: nextStatus,
            srsStreak: nextStreak,
            srsIntervalDays: nextInterval,
            nextReviewAt: action.correct ? Date.now() + nextInterval * 86400000 : Date.now() + 60000,
            reviewCount: target.reviewCount + 1,
            updatedAtMs: Date.now(),
          }).where(and(eq(words.guestId, guestId), eq(words.id, action.wordId))).run();
          applyActivityDelta(transaction, guestId, dateKey, profile.activeLanguage, {
            reviewsDone: 1,
            coinsEarned: action.correct ? 4 : 1,
          });
        }, { behavior: 'immediate' });
        return;
      }

      case 'recordReadingPage': {
        const dateKey = action.dateKey ?? getTodayKey();
        db.transaction((transaction) => {
          const profile = transaction.select().from(guestProfiles).where(eq(guestProfiles.id, guestId)).get();
          if (!profile) throw new Error('Guest profile is missing while recording reading progress.');
          const previousProgress = transaction.select().from(lessonProgress).where(and(
            eq(lessonProgress.guestId, guestId),
            eq(lessonProgress.lessonId, action.lessonId),
          )).get();

          transaction.insert(lessonProgress).values({
            guestId,
            lessonId: action.lessonId,
            currentPage: action.pageIndex + 1,
            isCompleted: previousProgress?.isCompleted ?? false,
          }).onConflictDoUpdate({
            target: [lessonProgress.guestId, lessonProgress.lessonId],
            set: { currentPage: action.pageIndex + 1 },
          }).run();
          transaction.insert(completedPages).values({ guestId, lessonId: action.lessonId, pageIndex: action.pageIndex })
            .onConflictDoNothing().run();

          if (profile.autoMarkKnownOnPageTurn && action.autoKnownTerms.length) {
            const trackedCount = transaction.select().from(words).where(eq(words.guestId, guestId)).all()
              .filter((word) => word.status !== 'known' && word.status !== 'ignored').length;
            if (profile.planTier !== 'free' || trackedCount < 20) {
              const addedTerms = new Set<string>();
              const autoKnownWords: WordEntry[] = [];
              for (const term of action.autoKnownTerms) {
                const normalizedTerm = normalizeTerm(term, profile.activeLanguage).slice(0, 160);
                if (!normalizedTerm || addedTerms.has(normalizedTerm)) continue;
                addedTerms.add(normalizedTerm);
                const existing = transaction.select({ id: words.id }).from(words).where(and(
                  eq(words.guestId, guestId),
                  eq(words.language, profile.activeLanguage),
                  eq(words.normalizedTerm, normalizedTerm),
                )).get();
                if (existing) continue;
                const now = Date.now();
                autoKnownWords.push({
                  id: makeWordId(profile.activeLanguage, normalizedTerm),
                  language: profile.activeLanguage,
                  term: term.slice(0, 160),
                  normalizedTerm,
                  isPhrase: false,
                  status: 'known',
                  definition: '',
                  contextSentence: '',
                  notes: '',
                  tags: [],
                  lessonId: action.lessonId.slice(0, 128),
                  lessonTitle: action.lessonTitle.slice(0, 200),
                  srsIntervalDays: 30,
                  srsStreak: 3,
                  nextReviewAt: now + 30 * 86400000,
                  reviewCount: 0,
                  createdAtMs: now,
                  updatedAtMs: now,
                });
              }
              const wordRows = autoKnownWords.map((word) => toWordRow(guestId, word));
              insertInBatches(wordRows, (batch) => transaction.insert(words).values(batch).onConflictDoNothing().run());
            }
          }

          const coinsForPage = Math.max(2, Math.round(action.wordsOnPage / 25));
          applyActivityDelta(transaction, guestId, dateKey, profile.activeLanguage, {
            wordsRead: action.wordsOnPage,
            coinsEarned: coinsForPage,
          });
        }, { behavior: 'immediate' });
        return;
      }

      case 'recordListeningMinutes': {
        if (action.minutes <= 0) return;
        db.transaction((transaction) => {
          const profile = transaction.select().from(guestProfiles).where(eq(guestProfiles.id, guestId)).get();
          if (!profile) throw new Error('Guest profile is missing while recording listening time.');
          applyActivityDelta(transaction, guestId, action.dateKey ?? getTodayKey(), profile.activeLanguage, {
            listeningMinutes: action.minutes,
            coinsEarned: Math.max(1, Math.round(action.minutes * 3)),
          });
        }, { behavior: 'immediate' });
        return;
      }

      case 'importLesson': {
        return db.transaction((transaction) => {
          const profile = transaction.select().from(guestProfiles).where(eq(guestProfiles.id, guestId)).get();
          if (!profile) throw new Error('Guest profile is missing while importing a lesson.');
          if (profile.planTier === 'free') {
            const count = transaction.select().from(userLessons).where(eq(userLessons.guestId, guestId)).all().length;
            if (count >= 5) {
              return { ok: false, reason: 'Free tier limit reached (5 imported lessons). Switch to Premium in Settings for unlimited imports.' };
            }
          }

          const cleanText = action.input.text.trim().slice(0, 60000);
          const wordCount = cleanText.trim().split(/\s+/).filter(Boolean).length;
          const lesson: Lesson = {
            id: `imp_${Date.now()}_${randomUUID().replaceAll('-', '').slice(0, 8)}`,
            language: action.input.language,
            title: action.input.title.trim().slice(0, 200) || 'Imported Lesson',
            category: action.input.category,
            level: action.input.level,
            sourceType: action.input.sourceType,
            sourceUrl: (action.input.sourceUrl ?? '').slice(0, 500),
            youtubeId: (action.input.youtubeId ?? '').slice(0, 32),
            text: cleanText,
            currentPage: 0,
            completedPages: [],
            isCompleted: false,
            wordCount,
            durationMinutes: Math.max(1, Math.round(wordCount / 110)),
          };

          transaction.insert(userLessons).values(toLessonRow(guestId, lesson)).run();
          transaction.insert(lessonProgress).values({
            guestId,
            lessonId: lesson.id,
            currentPage: 0,
            isCompleted: false,
          }).run();
          transaction.update(guestProfiles).set({
            activeLanguage: action.input.language,
            transcribedMinutesUsed: profile.transcribedMinutesUsed + (action.input.transcribedMinutes ?? 0),
          }).where(eq(guestProfiles.id, guestId)).run();
          return { ok: true, lesson };
        }, { behavior: 'immediate' });
      }

      case 'deleteUserLesson':
        db.transaction((transaction) => {
          transaction.delete(completedPages).where(and(
            eq(completedPages.guestId, guestId),
            eq(completedPages.lessonId, action.lessonId),
          )).run();
          transaction.delete(lessonProgress).where(and(
            eq(lessonProgress.guestId, guestId),
            eq(lessonProgress.lessonId, action.lessonId),
          )).run();
          transaction.delete(userLessons).where(and(
            eq(userLessons.guestId, guestId),
            eq(userLessons.id, action.lessonId),
          )).run();
        }, { behavior: 'immediate' });
        return;

      case 'toggleChallenge': {
        const target = db.select().from(challenges).where(and(
          eq(challenges.guestId, guestId),
          eq(challenges.id, action.challengeId),
        )).get();
        if (target) {
          db.update(challenges).set({ joined: !target.joined }).where(and(
            eq(challenges.guestId, guestId),
            eq(challenges.id, action.challengeId),
          )).run();
        }
        return;
      }
    }
  }

  return { ensureGuest, getState, applyAction };
}