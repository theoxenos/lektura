import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { eq } from 'drizzle-orm';
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import type { ActivityLog, AiSettings, Lesson, UserChallenge, UserProfile, WordEntry } from '../../types';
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

export const BACKUP_GUEST_ID = '__backup_seed__';
export const BACKUP_SEED_KEY = 'backup_dataset';

interface BackupProgress {
  currentPage: number;
  completedPages: number[];
  isCompleted: boolean;
}

interface BackupSnapshot {
  profile: UserProfile & { uid?: string };
  words: Array<WordEntry & { uid?: string }>;
  userLessons: Lesson[];
  activityLogs: ActivityLog[];
  challenges: UserChallenge[];
  lessonProgress?: Record<string, BackupProgress>;
}

interface BackupFile {
  lektura_state_v1: BackupSnapshot;
  lektura_ai_settings_v1: AiSettings;
}

type SeedDatabase = BetterSQLite3Database<typeof schema>;

function insertInBatches<T>(values: T[], insert: (batch: T[]) => void): void {
  for (let index = 0; index < values.length; index += 40) {
    insert(values.slice(index, index + 40));
  }
}

function mapLesson(lesson: Lesson) {
  return {
    guestId: BACKUP_GUEST_ID,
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

function mapProgress(lesson: Lesson, progress?: BackupProgress) {
  return {
    guestId: BACKUP_GUEST_ID,
    lessonId: lesson.id,
    currentPage: progress?.currentPage ?? lesson.currentPage ?? 0,
    isCompleted: progress?.isCompleted ?? lesson.isCompleted ?? false,
    completedPages: progress?.completedPages ?? lesson.completedPages ?? [],
  };
}

export function seedBackupData(db: SeedDatabase, backup: BackupFile): boolean {
  const { lektura_state_v1: state, lektura_ai_settings_v1: settings } = backup;

  return db.transaction((transaction) => {
    const seedState = transaction.select().from(appMetadata).where(eq(appMetadata.key, BACKUP_SEED_KEY)).get();
    if (seedState) return false;

    transaction.insert(guestProfiles).values({
      id: BACKUP_GUEST_ID,
      displayName: state.profile.displayName,
      activeLanguage: state.profile.activeLanguage,
      dailyWordGoal: state.profile.dailyWordGoal,
      planTier: state.profile.planTier,
      coins: state.profile.coins,
      streakDays: state.profile.streakDays,
      longestStreak: state.profile.longestStreak,
      lastActiveDate: state.profile.lastActiveDate,
      autoMarkKnownOnPageTurn: state.profile.autoMarkKnownOnPageTurn,
      transcribedMinutesUsed: state.profile.transcribedMinutesUsed,
    }).onConflictDoNothing().run();

    transaction.insert(aiSettings).values({
      guestId: BACKUP_GUEST_ID,
      mode: settings.mode,
      localEndpoint: settings.localEndpoint,
      localModel: settings.localModel,
      localApiKey: settings.localApiKey,
      useCloudTts: settings.useCloudTts,
    }).onConflictDoNothing().run();

    const wordRows = state.words.map((word) => ({
      guestId: BACKUP_GUEST_ID,
      id: word.id,
      language: word.language,
      term: word.term,
      normalizedTerm: word.normalizedTerm,
      isPhrase: word.isPhrase,
      status: word.status,
      definition: word.definition,
      contextSentence: word.contextSentence,
      notes: word.notes,
      lessonId: word.lessonId,
      lessonTitle: word.lessonTitle,
      srsIntervalDays: word.srsIntervalDays,
      srsStreak: word.srsStreak,
      nextReviewAt: word.nextReviewAt,
      reviewCount: word.reviewCount,
      createdAtMs: word.createdAtMs,
      updatedAtMs: word.updatedAtMs,
    }));
    insertInBatches(wordRows, (batch) => transaction.insert(words).values(batch).onConflictDoNothing().run());

    const tagRows = state.words.flatMap((word) => [...new Set(word.tags)].map((tag) => ({
      guestId: BACKUP_GUEST_ID,
      wordId: word.id,
      tag,
    })));
    insertInBatches(tagRows, (batch) => transaction.insert(wordTags).values(batch).onConflictDoNothing().run());

    const lessonRows = state.userLessons.map(mapLesson);
    insertInBatches(lessonRows, (batch) => transaction.insert(userLessons).values(batch).onConflictDoNothing().run());

    const progressByLesson = new Map(state.userLessons.map((lesson) => [
      lesson.id,
      mapProgress(lesson, state.lessonProgress?.[lesson.id]),
    ]));
    for (const [lessonId, progress] of Object.entries(state.lessonProgress ?? {})) {
      progressByLesson.set(lessonId, {
        guestId: BACKUP_GUEST_ID,
        lessonId,
        currentPage: progress.currentPage,
        isCompleted: progress.isCompleted,
        completedPages: progress.completedPages,
      });
    }

    const progressRows = [...progressByLesson.values()].map(({ completedPages: _pages, ...progress }) => progress);
    insertInBatches(progressRows, (batch) => transaction.insert(lessonProgress).values(batch).onConflictDoNothing().run());

    const completedPageRows = [...progressByLesson.values()].flatMap((progress) =>
      [...new Set(progress.completedPages)].map((pageIndex) => ({
        guestId: BACKUP_GUEST_ID,
        lessonId: progress.lessonId,
        pageIndex,
      })),
    );
    insertInBatches(completedPageRows, (batch) => transaction.insert(completedPages).values(batch).onConflictDoNothing().run());

    const activityRows = state.activityLogs.map((activity) => ({ guestId: BACKUP_GUEST_ID, ...activity }));
    insertInBatches(activityRows, (batch) => transaction.insert(activityLogs).values(batch).onConflictDoNothing().run());

    const challengeRows = state.challenges.map((challenge) => ({ guestId: BACKUP_GUEST_ID, ...challenge }));
    insertInBatches(challengeRows, (batch) => transaction.insert(challenges).values(batch).onConflictDoNothing().run());

    transaction.insert(appMetadata).values({ key: BACKUP_SEED_KEY, value: 'available' }).run();
    return true;
  }, { behavior: 'immediate' });
}

export async function runSeed(): Promise<void> {
  const backup = JSON.parse(readFileSync(new URL('../../../backup.json', import.meta.url), 'utf8')) as BackupFile;
  const { db, closeDatabase } = await import('./index');

  try {
    const seeded = seedBackupData(db, backup);
    console.info(seeded ? 'Seeded the backup dataset.' : 'Backup dataset is already present; no changes made.');
  } finally {
    closeDatabase();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  runSeed().catch((error: unknown) => {
    console.error('Unable to seed the backup dataset.', error);
    process.exitCode = 1;
  });
}