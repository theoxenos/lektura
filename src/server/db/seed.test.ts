import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import test from 'node:test';
import { join, resolve } from 'node:path';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { and, eq } from 'drizzle-orm';
import * as schema from './schema';
import { seedBackupData } from './seed';
import { LOCAL_PROFILE_ID } from './profile-id';

const BACKUP_GUEST_ID = LOCAL_PROFILE_ID;

const backup = JSON.parse(readFileSync(new URL('../../../backup.json', import.meta.url), 'utf8')) as
  Parameters<typeof seedBackupData>[1];

test('applies migrations and initializes the shared profile from backup once', () => {
  const dataDirectory = resolve(process.cwd(), 'data');
  mkdirSync(dataDirectory, { recursive: true });
  const temporaryDirectory = mkdtempSync(join(dataDirectory, 'seed-test-'));
  const sqlite = new Database(join(temporaryDirectory, 'test.sqlite'));
  sqlite.pragma('foreign_keys = ON');
  const db = drizzle(sqlite, { schema });

  try {
    migrate(db, { migrationsFolder: resolve(process.cwd(), 'drizzle') });

    assert.equal(seedBackupData(db, backup), true);
    assert.equal(seedBackupData(db, backup), false);

    const state = backup.lektura_state_v1;
    const seededProfile = db.select().from(schema.guestProfiles).where(eq(schema.guestProfiles.id, BACKUP_GUEST_ID)).get();
    const seededAiSettings = db.select().from(schema.aiSettings).where(eq(schema.aiSettings.guestId, BACKUP_GUEST_ID)).get();
    const seededProgress = db.select().from(schema.lessonProgress).all();
    const seededPages = db.select().from(schema.completedPages).all();
    const firstWord = state.words[0];
    const seededWord = db.select().from(schema.words).where(and(
      eq(schema.words.guestId, BACKUP_GUEST_ID),
      eq(schema.words.id, firstWord.id),
    )).get();
    const seededWordTags = db.select().from(schema.wordTags).where(and(
      eq(schema.wordTags.guestId, BACKUP_GUEST_ID),
      eq(schema.wordTags.wordId, firstWord.id),
    )).all().map(({ tag }) => tag).sort();
    const firstLesson = state.userLessons[0];
    const lessonProgress = state.lessonProgress?.[firstLesson.id];
    const seededLessonProgress = seededProgress.find((progress) => progress.lessonId === firstLesson.id);
    const seededLessonPages = seededPages
      .filter((page) => page.lessonId === firstLesson.id)
      .map(({ pageIndex }) => pageIndex)
      .sort((left, right) => left - right);
    const firstActivity = state.activityLogs[0];
    const seededActivity = db.select().from(schema.activityLogs).where(and(
      eq(schema.activityLogs.guestId, BACKUP_GUEST_ID),
      eq(schema.activityLogs.dateKey, firstActivity.dateKey),
      eq(schema.activityLogs.language, firstActivity.language),
    )).get();
    const firstChallenge = state.challenges[0];
    const seededChallenge = db.select().from(schema.challenges).where(and(
      eq(schema.challenges.guestId, BACKUP_GUEST_ID),
      eq(schema.challenges.id, firstChallenge.id),
    )).get();

    assert.equal(seededProfile?.displayName, state.profile.displayName);
    assert.equal(seededProfile?.activeLanguage, state.profile.activeLanguage);
    assert.equal(seededProfile?.readingLevel, 'ALL');
    assert.equal(seededProfile?.coins, state.profile.coins);
    assert.equal(seededAiSettings?.localApiKey, backup.lektura_ai_settings_v1.localApiKey);
    assert.equal(seededAiSettings?.localEndpoint, backup.lektura_ai_settings_v1.localEndpoint);
    assert.equal(seededAiSettings?.mode, backup.lektura_ai_settings_v1.mode);
    assert.equal(seededAiSettings?.useCloudTts, backup.lektura_ai_settings_v1.useCloudTts);
    assert.equal(db.select().from(schema.words).all().length, state.words.length);
    assert.equal(seededWord?.term, firstWord.term);
    assert.equal(seededWord?.definition, firstWord.definition);
    assert.equal(seededWord?.status, firstWord.status);
    assert.deepEqual(seededWordTags, [...new Set(firstWord.tags)].sort());
    assert.equal(
      db.select().from(schema.wordTags).all().length,
      state.words.reduce((total, word) => total + new Set(word.tags).size, 0),
    );
    assert.equal(db.select().from(schema.userLessons).all().length, state.userLessons.length);
    assert.equal(seededProgress.length, new Set([...state.userLessons.map((lesson) => lesson.id), ...Object.keys(state.lessonProgress ?? {})]).size);
    assert.equal(seededLessonProgress?.currentPage, lessonProgress?.currentPage ?? firstLesson.currentPage);
    assert.equal(seededLessonProgress?.isCompleted, lessonProgress?.isCompleted ?? firstLesson.isCompleted);
    assert.deepEqual(
      seededLessonPages,
      [...new Set(lessonProgress?.completedPages ?? firstLesson.completedPages)].sort((left, right) => left - right),
    );
    assert.equal(db.select().from(schema.activityLogs).all().length, state.activityLogs.length);
    assert.equal(seededActivity?.wordsRead, firstActivity.wordsRead);
    assert.equal(seededActivity?.coinsEarned, firstActivity.coinsEarned);
    assert.equal(db.select().from(schema.challenges).all().length, state.challenges.length);
    assert.equal(seededChallenge?.progressWords, firstChallenge.progressWords);
    assert.equal(seededChallenge?.joined, firstChallenge.joined);
    assert.equal(db.select().from(schema.appMetadata).all().length, 0);
  } finally {
    sqlite.close();
    rmSync(temporaryDirectory, { recursive: true, force: true });
  }
});