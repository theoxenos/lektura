import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { eq } from 'drizzle-orm';
import type { BetterSQLite3Database, BetterSQLiteTransaction } from 'drizzle-orm/better-sqlite3';
import type { ActivityLog, AiSettings, Lesson, ReadingLevel, UserChallenge, UserProfile, WordEntry } from '../../types';
import { LOCAL_PROFILE_ID } from './profile-id';
import * as schema from './schema';
import {
  activityLogs,
  aiSettings,
  challenges,
  completedPages,
  guestProfiles,
  lessonProgress,
  userLessons,
  wordTags,
  words,
} from './schema';

interface BackupProgress {
  currentPage: number;
  completedPages: number[];
  isCompleted: boolean;
}

interface BackupSnapshot {
  profile: Omit<UserProfile, 'readingLevel'> & { readingLevel?: ReadingLevel; uid?: string };
  words: Array<WordEntry & { uid?: string }>;
  userLessons: Lesson[];
  activityLogs: ActivityLog[];
  challenges: UserChallenge[];
  lessonProgress?: Record<string, BackupProgress>;
}

export interface BackupFile {
  lektura_state_v1: BackupSnapshot;
  lektura_ai_settings_v1: AiSettings;
}

type SeedDatabase = BetterSQLite3Database<typeof schema>;
type SeedTransaction = BetterSQLiteTransaction<typeof schema, any>;

function insertInBatches<T>(values: T[], insert: (batch: T[]) => void): void {
  for (let index = 0; index < values.length; index += 40) {
    insert(values.slice(index, index + 40));
  }
}

function mapLesson(guestId: string, lesson: Lesson) {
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

function mapProgress(guestId: string, lesson: Lesson, progress?: BackupProgress) {
  return {
    guestId,
    lessonId: lesson.id,
    currentPage: progress?.currentPage ?? lesson.currentPage ?? 0,
    isCompleted: progress?.isCompleted ?? lesson.isCompleted ?? false,
    completedPages: progress?.completedPages ?? lesson.completedPages ?? [],
  };
}

export function seedBackupData(db: SeedDatabase, backup: BackupFile): boolean {
  return initializeProfileFromBackup(db, LOCAL_PROFILE_ID, backup);
}

function insertBackupData(transaction: SeedTransaction, guestId: string, backup: BackupFile): void {
  const { lektura_state_v1: state, lektura_ai_settings_v1: settings } = backup;

  transaction.insert(guestProfiles).values({
    id: guestId,
    displayName: state.profile.displayName,
    activeLanguage: state.profile.activeLanguage,
    readingLevel: state.profile.readingLevel ?? 'ALL',
    dailyWordGoal: state.profile.dailyWordGoal,
    planTier: state.profile.planTier,
    coins: state.profile.coins,
    streakDays: state.profile.streakDays,
    longestStreak: state.profile.longestStreak,
    lastActiveDate: state.profile.lastActiveDate,
    autoMarkKnownOnPageTurn: state.profile.autoMarkKnownOnPageTurn,
    transcribedMinutesUsed: state.profile.transcribedMinutesUsed,
  }).run();

  transaction.insert(aiSettings).values({ guestId, ...settings }).run();

  const wordRows = state.words.map((word) => {
    const { tags: _tags, uid: _uid, ...entry } = word;
    return { guestId, ...entry };
  });
  insertInBatches(wordRows, (batch) => transaction.insert(words).values(batch).run());

  const tagRows = state.words.flatMap((word) => [...new Set(word.tags)].map((tag) => ({
    guestId,
    wordId: word.id,
    tag,
  })));
  insertInBatches(tagRows, (batch) => transaction.insert(wordTags).values(batch).run());

  const lessonRows = state.userLessons.map((lesson) => mapLesson(guestId, lesson));
  insertInBatches(lessonRows, (batch) => transaction.insert(userLessons).values(batch).run());

  const progressByLesson = new Map(state.userLessons.map((lesson) => [
    lesson.id,
    mapProgress(guestId, lesson, state.lessonProgress?.[lesson.id]),
  ]));
  for (const [lessonId, progress] of Object.entries(state.lessonProgress ?? {})) {
    progressByLesson.set(lessonId, {
      guestId,
      lessonId,
      currentPage: progress.currentPage,
      isCompleted: progress.isCompleted,
      completedPages: progress.completedPages,
    });
  }

  const progressRows = [...progressByLesson.values()].map(({ completedPages: _pages, ...progress }) => progress);
  insertInBatches(progressRows, (batch) => transaction.insert(lessonProgress).values(batch).run());

  const completedPageRows = [...progressByLesson.values()].flatMap((progress) =>
    [...new Set(progress.completedPages)].map((pageIndex) => ({ guestId, lessonId: progress.lessonId, pageIndex })),
  );
  insertInBatches(completedPageRows, (batch) => transaction.insert(completedPages).values(batch).run());

  const activityRows = state.activityLogs.map((activity) => ({ guestId, ...activity }));
  insertInBatches(activityRows, (batch) => transaction.insert(activityLogs).values(batch).run());

  const challengeRows = state.challenges.map((challenge) => ({ guestId, ...challenge }));
  insertInBatches(challengeRows, (batch) => transaction.insert(challenges).values(batch).run());
}

export function initializeProfileFromBackup(db: SeedDatabase, guestId: string, backup: BackupFile): boolean {
  return db.transaction((transaction) => {
    const existing = transaction.select({ id: guestProfiles.id }).from(guestProfiles)
      .where(eq(guestProfiles.id, guestId)).get();
    if (existing) return false;

    insertBackupData(transaction, guestId, backup);
    return true;
  }, { behavior: 'immediate' });
}

export function resetProfileFromBackup(db: SeedDatabase, guestId: string, backup: BackupFile): void {
  db.transaction((transaction) => {
    transaction.delete(guestProfiles).where(eq(guestProfiles.id, guestId)).run();
    insertBackupData(transaction, guestId, backup);
  }, { behavior: 'immediate' });
}

export function readBackupFile(): BackupFile {
  return JSON.parse(readFileSync(resolve(process.cwd(), 'backup.json'), 'utf8')) as BackupFile;
}

export async function runSeed(): Promise<void> {
  const backup = readBackupFile();
  const { db, closeDatabase } = await import('./index');

  try {
    const initialized = seedBackupData(db, backup);
    console.info(initialized ? 'Initialized the shared profile from backup.json.' : 'Shared profile already exists; no changes made.');
  } finally {
    closeDatabase();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  runSeed().catch((error: unknown) => {
    console.error('Unable to initialize the shared profile from backup.json.', error);
    process.exitCode = 1;
  });
}