import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { resolve } from 'node:path';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import * as schema from './schema';
import { parseStateAction } from './actions';
import { initializeProfileFromBackup, resetProfileFromBackup, type BackupFile } from './seed';
import { createLearningRepository } from './repository';
import { isValidGuestId } from './guest-id';
import { LOCAL_PROFILE_ID } from './profile-id';

const backup = JSON.parse(readFileSync(new URL('../../../backup.json', import.meta.url), 'utf8')) as
  BackupFile;

function createTestRepository() {
  const sqlite = new Database(':memory:');
  sqlite.pragma('foreign_keys = ON');
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: resolve(process.cwd(), 'drizzle') });
  return { db, sqlite, repository: createLearningRepository(db) };
}

const firstGuestId = LOCAL_PROFILE_ID;
const secondGuestId = '961cceca-1a9b-437a-95ac-c882e647316c';

test('initializes the installation profile from backup without a separate seed step', () => {
  const { db, sqlite, repository } = createTestRepository();
  try {
    const state = repository.getState(firstGuestId);

    assert.equal(state.profile.activeLanguage, backup.lektura_state_v1.profile.activeLanguage);
    assert.equal(state.profile.coins, backup.lektura_state_v1.profile.coins);
    assert.equal(state.profile.readingLevel, 'ALL');
    assert.equal(state.words.length, backup.lektura_state_v1.words.length);
    assert.equal(state.userLessons.length, backup.lektura_state_v1.userLessons.length);
    assert.equal(initializeProfileFromBackup(db, firstGuestId, backup), false);
  } finally {
    sqlite.close();
  }
});

test('accepts supported shared reading-level preferences and rejects unsupported values', () => {
  assert.notEqual(parseStateAction({ type: 'updatePreferences', patch: { readingLevel: 'B1' } }), null);
  assert.equal(parseStateAction({ type: 'updatePreferences', patch: { readingLevel: 'D1' } }), null);
});

test('shares the backup-initialized installation profile without merging legacy guest records', () => {
  const { sqlite, repository } = createTestRepository();
  try {
    const legacyGuestState = repository.getState('a54d5bb5-e202-4828-aa31-903c8f7246bd');
    const firstBrowserState = repository.getState(firstGuestId);
    const secondGuestState = repository.getState(secondGuestId);
    assert.equal(secondGuestState.profile.planTier, 'free');
    assert.equal(secondGuestState.words.length, 6);
    assert.equal(secondGuestState.userLessons.length, 0);
    assert.equal(secondGuestState.aiSettings.mode, 'cloud');
    assert.equal(secondGuestState.words.some((word) => word.language === 'sv'), false);

    assert.equal(legacyGuestState.words.some((word) => word.language === 'sv'), false);
    assert.equal(firstBrowserState.profile.activeLanguage, backup.lektura_state_v1.profile.activeLanguage);
    assert.equal(firstBrowserState.aiSettings.localApiKey, backup.lektura_ai_settings_v1.localApiKey);
    repository.applyAction(firstGuestId, { type: 'updatePreferences', patch: { displayName: 'Shared Learner', readingLevel: 'B1' } });
    repository.applyAction(firstGuestId, { type: 'updateAiSettings', patch: { localApiKey: 'shared-key' } });
    repository.applyAction(firstGuestId, { type: 'setActiveLanguage', language: 'ja' });

    const secondBrowserState = repository.getState(firstGuestId);
    assert.equal(secondBrowserState.profile.displayName, 'Shared Learner');
    assert.equal(secondBrowserState.profile.activeLanguage, 'ja');
    assert.equal(secondBrowserState.profile.readingLevel, 'B1');
    assert.equal(secondBrowserState.aiSettings.localApiKey, 'shared-key');
    assert.equal(repository.getState('a54d5bb5-e202-4828-aa31-903c8f7246bd').profile.activeLanguage, 'es');
  } finally {
    sqlite.close();
  }
});

test('reviews update vocabulary, activity, profile, and challenges transactionally', () => {
  const { db, sqlite, repository } = createTestRepository();
  try {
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

test('reset replaces all shared learning data with the backup snapshot', () => {
  const { db, sqlite, repository } = createTestRepository();
  try {
    const initial = repository.getState(firstGuestId);
    repository.applyAction(firstGuestId, {
      type: 'updatePreferences',
      patch: { displayName: 'Changed Learner', readingLevel: 'B2', planTier: 'premium' },
    });
    repository.applyAction(firstGuestId, { type: 'updateAiSettings', patch: { localApiKey: 'changed-key' } });
    const savedWord = repository.applyAction(firstGuestId, {
      type: 'saveWordStatus',
      input: {
        term: 'reset-only-word',
        status: '1',
        definition: 'temporary word',
        contextSentence: 'This word should be removed by reset.',
        tags: ['temporary'],
        lessonId: 'reset-test',
        lessonTitle: 'Reset Test',
      },
    });
    assert.ok(savedWord && savedWord.ok);
    const imported = repository.applyAction(firstGuestId, {
      type: 'importLesson',
      input: {
        title: 'Temporary lesson',
        language: 'sv',
        category: 'Imported',
        level: 'A1',
        sourceType: 'text',
        text: 'Temporary lesson content.',
      },
    });
    assert.ok(imported && imported.ok && imported.lesson);
    repository.applyAction(firstGuestId, {
      type: 'recordReadingPage',
      lessonId: imported.lesson.id,
      pageIndex: 0,
      wordsOnPage: 12,
      autoKnownTerms: [],
      lessonTitle: imported.lesson.title,
      dateKey: '2099-03-02',
    });
    repository.applyAction(firstGuestId, { type: 'recordListeningMinutes', minutes: 1, dateKey: '2099-03-01' });
    repository.applyAction(firstGuestId, { type: 'toggleChallenge', challengeId: initial.challenges[0].id });
    const changed = repository.getState(firstGuestId);
    assert.ok(changed.words.some((word) => word.term === 'reset-only-word'));
    assert.equal(changed.userLessons.length, initial.userLessons.length + 1);
    assert.deepEqual(changed.lessonProgress[imported.lesson.id], { currentPage: 1, completedPages: [0], isCompleted: false });
    assert.ok(changed.activityLogs.some((log) => log.dateKey === '2099-03-02'));
    assert.ok(changed.activityLogs.some((log) => log.dateKey === '2099-03-01'));
    assert.notDeepEqual(changed.challenges, initial.challenges);

    resetProfileFromBackup(db, firstGuestId, backup);

    assert.deepEqual(repository.getState(firstGuestId), initial);
  } finally {
    sqlite.close();
  }
});

test('reset rolls back completely when restoring backup data fails', () => {
  const { db, sqlite, repository } = createTestRepository();
  try {
    repository.getState(firstGuestId);
    repository.applyAction(firstGuestId, { type: 'updatePreferences', patch: { displayName: 'Keep Me', readingLevel: 'C1' } });
    const beforeReset = repository.getState(firstGuestId);

    sqlite.exec(`
      CREATE TRIGGER reject_profile_reset_word
      BEFORE INSERT ON words
      WHEN NEW.guest_id = '${firstGuestId}'
      BEGIN SELECT RAISE(ABORT, 'blocked profile reset'); END;
    `);
    assert.throws(() => resetProfileFromBackup(db, firstGuestId, backup), /blocked profile reset/);
    assert.deepEqual(repository.getState(firstGuestId), beforeReset);
  } finally {
    sqlite.close();
  }
});

test('action parsing rejects client-controlled ownership and malformed values', () => {
  assert.equal(isValidGuestId('a54d5bb5-e202-4828-aa31-903c8f7246bd'), true);
  assert.equal(isValidGuestId(firstGuestId), false);
  assert.equal(parseStateAction({ type: 'setActiveLanguage', language: 'sv', guestId: secondGuestId }), null);
  assert.equal(parseStateAction({ type: 'recordReadingPage', pageIndex: -1 }), null);
  assert.deepEqual(parseStateAction({ type: 'setActiveLanguage', language: 'sv' }), {
    type: 'setActiveLanguage',
    language: 'sv',
  });
});