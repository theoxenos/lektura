import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { resolve } from 'node:path';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { eq } from 'drizzle-orm';
import * as schema from './schema';
import { parseStateAction } from './actions';
import { BACKUP_GUEST_ID, BACKUP_SEED_KEY, seedBackupData } from './seed';
import { createLearningRepository } from './repository';
import { isValidGuestId } from './guest-id';

const backup = JSON.parse(readFileSync(new URL('../../../backup.json', import.meta.url), 'utf8')) as
  Parameters<typeof seedBackupData>[1];

function createTestRepository() {
  const sqlite = new Database(':memory:');
  sqlite.pragma('foreign_keys = ON');
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: resolve(process.cwd(), 'drizzle') });
  return { db, sqlite, repository: createLearningRepository(db) };
}

const firstGuestId = 'a54d5bb5-e202-4828-aa31-903c8f7246bd';
const secondGuestId = '961cceca-1a9b-437a-95ac-c882e647316c';

test('claims the seeded backup once and isolates later default guests', () => {
  const { db, sqlite, repository } = createTestRepository();
  try {
    assert.equal(seedBackupData(db, backup), true);

    const firstGuestState = repository.getState(firstGuestId);
    assert.equal(firstGuestState.profile.planTier, backup.lektura_state_v1.profile.planTier);
    assert.equal(firstGuestState.profile.coins, backup.lektura_state_v1.profile.coins);
    assert.equal(firstGuestState.words.length, backup.lektura_state_v1.words.length);
    assert.equal(firstGuestState.userLessons.length, backup.lektura_state_v1.userLessons.length);
    assert.equal(firstGuestState.aiSettings.localApiKey, backup.lektura_ai_settings_v1.localApiKey);
    assert.equal(db.select().from(schema.guestProfiles).where(eq(schema.guestProfiles.id, BACKUP_GUEST_ID)).get(), undefined);
    assert.equal(
      db.select().from(schema.appMetadata).where(eq(schema.appMetadata.key, BACKUP_SEED_KEY)).get()?.value,
      `claimed:${firstGuestId}`,
    );

    const secondGuestState = repository.getState(secondGuestId);
    assert.equal(secondGuestState.profile.planTier, 'free');
    assert.equal(secondGuestState.words.length, 6);
    assert.equal(secondGuestState.userLessons.length, 0);
    assert.equal(secondGuestState.aiSettings.mode, 'cloud');
    assert.equal(secondGuestState.words.some((word) => word.language === 'sv'), false);

    repository.applyAction(secondGuestId, { type: 'updatePreferences', patch: { displayName: 'Second Guest' } });
    repository.applyAction(secondGuestId, { type: 'updateAiSettings', patch: { localApiKey: 'second-guest-key' } });

    assert.equal(repository.getState(secondGuestId).profile.displayName, 'Second Guest');
    assert.equal(repository.getState(secondGuestId).aiSettings.localApiKey, 'second-guest-key');
    assert.equal(repository.getState(firstGuestId).profile.displayName, backup.lektura_state_v1.profile.displayName);
    assert.equal(repository.getState(firstGuestId).aiSettings.localApiKey, backup.lektura_ai_settings_v1.localApiKey);
    assert.equal(seedBackupData(db, backup), false);
  } finally {
    sqlite.close();
  }
});

test('reviews update vocabulary, activity, profile, and challenges transactionally', () => {
  const { db, sqlite, repository } = createTestRepository();
  try {
    seedBackupData(db, backup);
    const before = repository.getState(firstGuestId);
    const word = before.words.find((entry) => entry.status === '1' && entry.language === before.profile.activeLanguage);
    assert.ok(word);

    repository.applyAction(firstGuestId, {
      type: 'recordReviewResult',
      wordId: word.id,
      correct: true,
      dateKey: '2099-01-01',
    });

    const after = repository.getState(firstGuestId);
    const reviewedWord = after.words.find((entry) => entry.id === word.id);
    const activity = after.activityLogs.find((entry) => entry.dateKey === '2099-01-01' && entry.language === word.language);
    assert.equal(reviewedWord?.status, '2');
    assert.equal(reviewedWord?.reviewCount, word.reviewCount + 1);
    assert.equal(activity?.reviewsDone, 1);
    assert.equal(activity?.coinsEarned, 4);
    assert.equal(after.profile.coins, before.profile.coins + 4);

    sqlite.exec(`
      CREATE TRIGGER reject_review_activity
      BEFORE INSERT ON activity_logs
      WHEN NEW.date_key = '2099-01-02'
      BEGIN SELECT RAISE(ABORT, 'blocked activity'); END;
    `);
    assert.throws(() => repository.applyAction(firstGuestId, {
      type: 'recordReviewResult',
      wordId: word.id,
      correct: false,
      dateKey: '2099-01-02',
    }));
    assert.equal(repository.getState(firstGuestId).words.find((entry) => entry.id === word.id)?.status, '2');
    assert.equal(repository.getState(firstGuestId).activityLogs.some((entry) => entry.dateKey === '2099-01-02'), false);
  } finally {
    sqlite.close();
  }
});

test('reading progress, auto-known words, activity, and profile effects commit together', () => {
  const { db, sqlite, repository } = createTestRepository();
  try {
    seedBackupData(db, backup);
    const before = repository.getState(firstGuestId);
    repository.applyAction(firstGuestId, {
      type: 'recordReadingPage',
      lessonId: 'es_mini_1',
      pageIndex: 2,
      wordsOnPage: 30,
      autoKnownTerms: ['rareunikterm'],
      lessonTitle: 'A reader lesson',
      dateKey: '2099-02-01',
    });

    const after = repository.getState(firstGuestId);
    assert.deepEqual(after.lessonProgress.es_mini_1, { currentPage: 3, completedPages: [2], isCompleted: false });
    assert.equal(after.words.find((word) => word.term === 'rareunikterm')?.status, 'known');
    assert.equal(after.activityLogs.find((entry) => entry.dateKey === '2099-02-01')?.wordsRead, 30);
    assert.equal(after.profile.coins, before.profile.coins + 2);
    assert.equal(
      after.challenges.find((challenge) => challenge.id === 'challenge_90_day')?.progressWords,
      (before.challenges.find((challenge) => challenge.id === 'challenge_90_day')?.progressWords ?? 0) + 30,
    );

    sqlite.exec(`
      CREATE TRIGGER reject_page_activity
      BEFORE INSERT ON activity_logs
      WHEN NEW.date_key = '2099-02-02'
      BEGIN SELECT RAISE(ABORT, 'blocked page activity'); END;
    `);
    assert.throws(() => repository.applyAction(firstGuestId, {
      type: 'recordReadingPage',
      lessonId: 'rollback-lesson',
      pageIndex: 4,
      wordsOnPage: 10,
      autoKnownTerms: ['anotherrareterm'],
      lessonTitle: 'Rollback lesson',
      dateKey: '2099-02-02',
    }));
    const rolledBack = repository.getState(firstGuestId);
    assert.equal(rolledBack.lessonProgress['rollback-lesson'], undefined);
    assert.equal(rolledBack.words.some((word) => word.term === 'anotherrareterm'), false);
    assert.equal(rolledBack.activityLogs.some((entry) => entry.dateKey === '2099-02-02'), false);
  } finally {
    sqlite.close();
  }
});

test('lesson imports update lesson, progress, and profile atomically', () => {
  const { db, sqlite, repository } = createTestRepository();
  try {
    seedBackupData(db, backup);
    const before = repository.getState(firstGuestId);
    const result = repository.applyAction(firstGuestId, {
      type: 'importLesson',
      input: {
        title: 'Imported French text',
        language: 'fr',
        category: 'Imported',
        level: 'A1',
        sourceType: 'text',
        text: 'Bonjour tout le monde.',
        transcribedMinutes: 2,
      },
    });
    assert.ok(result && result.ok && result.lesson);

    const after = repository.getState(firstGuestId);
    assert.equal(after.profile.activeLanguage, 'fr');
    assert.equal(after.profile.transcribedMinutesUsed, before.profile.transcribedMinutesUsed + 2);
    assert.equal(after.userLessons.length, before.userLessons.length + 1);
    assert.deepEqual(after.lessonProgress[result.lesson.id], { currentPage: 0, completedPages: [], isCompleted: false });

    sqlite.exec(`
      CREATE TRIGGER reject_profile_language
      BEFORE UPDATE OF active_language ON guest_profiles
      WHEN NEW.active_language = 'zz'
      BEGIN SELECT RAISE(ABORT, 'blocked profile update'); END;
    `);
    const beforeFailedImport = repository.getState(firstGuestId);
    assert.throws(() => repository.applyAction(firstGuestId, {
      type: 'importLesson',
      input: {
        title: 'Should roll back',
        language: 'zz',
        category: 'Imported',
        level: 'A1',
        sourceType: 'text',
        text: 'No rows should persist.',
      },
    }));
    const afterFailedImport = repository.getState(firstGuestId);
    assert.equal(afterFailedImport.userLessons.length, beforeFailedImport.userLessons.length);
    assert.equal(afterFailedImport.profile.activeLanguage, beforeFailedImport.profile.activeLanguage);
  } finally {
    sqlite.close();
  }
});

test('action parsing rejects client-controlled ownership and malformed values', () => {
  assert.equal(isValidGuestId(firstGuestId), true);
  assert.equal(isValidGuestId(BACKUP_GUEST_ID), false);
  assert.equal(parseStateAction({ type: 'setActiveLanguage', language: 'sv', guestId: secondGuestId }), null);
  assert.equal(parseStateAction({ type: 'recordReadingPage', pageIndex: -1 }), null);
  assert.deepEqual(parseStateAction({ type: 'setActiveLanguage', language: 'sv' }), {
    type: 'setActiveLanguage',
    language: 'sv',
  });
});