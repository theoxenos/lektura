import {
  foreignKey,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

export const guestProfiles = sqliteTable('guest_profiles', {
  id: text('id').primaryKey(),
  displayName: text('display_name').notNull(),
  activeLanguage: text('active_language').notNull(),
  readingLevel: text('reading_level', { enum: ['ALL', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'] }).notNull().default('ALL'),
  dailyWordGoal: integer('daily_word_goal').notNull(),
  planTier: text('plan_tier', { enum: ['free', 'premium', 'premium_plus'] }).notNull(),
  coins: integer('coins').notNull(),
  streakDays: integer('streak_days').notNull(),
  longestStreak: integer('longest_streak').notNull(),
  lastActiveDate: text('last_active_date').notNull(),
  autoMarkKnownOnPageTurn: integer('auto_mark_known_on_page_turn', { mode: 'boolean' }).notNull(),
  transcribedMinutesUsed: integer('transcribed_minutes_used').notNull(),
});

export const aiSettings = sqliteTable('ai_settings', {
  guestId: text('guest_id').primaryKey().references(() => guestProfiles.id, { onDelete: 'cascade' }),
  mode: text('mode', { enum: ['off', 'local', 'cloud'] }).notNull(),
  localEndpoint: text('local_endpoint').notNull(),
  localModel: text('local_model').notNull(),
  localApiKey: text('local_api_key').notNull(),
  useCloudTts: integer('use_cloud_tts', { mode: 'boolean' }).notNull(),
});

export const words = sqliteTable('words', {
  guestId: text('guest_id').notNull().references(() => guestProfiles.id, { onDelete: 'cascade' }),
  id: text('id').notNull(),
  language: text('language').notNull(),
  term: text('term').notNull(),
  normalizedTerm: text('normalized_term').notNull(),
  isPhrase: integer('is_phrase', { mode: 'boolean' }).notNull(),
  status: text('status', { enum: ['1', '2', '3', '4', 'known', 'ignored'] }).notNull(),
  definition: text('definition').notNull(),
  contextSentence: text('context_sentence').notNull(),
  notes: text('notes').notNull(),
  lessonId: text('lesson_id').notNull(),
  lessonTitle: text('lesson_title').notNull(),
  srsIntervalDays: integer('srs_interval_days').notNull(),
  srsStreak: integer('srs_streak').notNull(),
  nextReviewAt: integer('next_review_at').notNull(),
  reviewCount: integer('review_count').notNull(),
  createdAtMs: integer('created_at_ms').notNull(),
  updatedAtMs: integer('updated_at_ms').notNull(),
}, (table) => [
  primaryKey({ columns: [table.guestId, table.id] }),
  uniqueIndex('words_guest_language_normalized_term_unique').on(table.guestId, table.language, table.normalizedTerm),
  index('words_guest_language_status_idx').on(table.guestId, table.language, table.status),
  index('words_guest_next_review_idx').on(table.guestId, table.nextReviewAt),
]);

export const wordTags = sqliteTable('word_tags', {
  guestId: text('guest_id').notNull(),
  wordId: text('word_id').notNull(),
  tag: text('tag').notNull(),
}, (table) => [
  primaryKey({ columns: [table.guestId, table.wordId, table.tag] }),
  foreignKey({ columns: [table.guestId, table.wordId], foreignColumns: [words.guestId, words.id] }).onDelete('cascade'),
  index('word_tags_guest_tag_idx').on(table.guestId, table.tag),
]);

export const userLessons = sqliteTable('user_lessons', {
  guestId: text('guest_id').notNull().references(() => guestProfiles.id, { onDelete: 'cascade' }),
  id: text('id').notNull(),
  language: text('language').notNull(),
  title: text('title').notNull(),
  subtitle: text('subtitle'),
  category: text('category', {
    enum: ['Mini Stories', 'News', 'Podcast', 'Literature', 'Culture', 'Conversation', 'Imported', 'Custom'],
  }).notNull(),
  courseId: text('course_id'),
  courseTitle: text('course_title'),
  episodeNumber: integer('episode_number'),
  level: text('level', { enum: ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] }).notNull(),
  coverImage: text('cover_image'),
  sourceType: text('source_type', { enum: ['library', 'text', 'url', 'youtube', 'audio', 'custom'] }).notNull(),
  sourceUrl: text('source_url'),
  youtubeId: text('youtube_id'),
  text: text('text').notNull(),
  durationMinutes: integer('duration_minutes'),
  wordCount: integer('word_count').notNull(),
}, (table) => [
  primaryKey({ columns: [table.guestId, table.id] }),
  index('user_lessons_guest_language_idx').on(table.guestId, table.language),
]);

export const lessonProgress = sqliteTable('lesson_progress', {
  guestId: text('guest_id').notNull().references(() => guestProfiles.id, { onDelete: 'cascade' }),
  lessonId: text('lesson_id').notNull(),
  currentPage: integer('current_page').notNull(),
  isCompleted: integer('is_completed', { mode: 'boolean' }).notNull(),
}, (table) => [
  primaryKey({ columns: [table.guestId, table.lessonId] }),
]);

export const completedPages = sqliteTable('completed_pages', {
  guestId: text('guest_id').notNull(),
  lessonId: text('lesson_id').notNull(),
  pageIndex: integer('page_index').notNull(),
}, (table) => [
  primaryKey({ columns: [table.guestId, table.lessonId, table.pageIndex] }),
  foreignKey({ columns: [table.guestId, table.lessonId], foreignColumns: [lessonProgress.guestId, lessonProgress.lessonId] })
    .onDelete('cascade'),
]);

export const activityLogs = sqliteTable('activity_logs', {
  guestId: text('guest_id').notNull().references(() => guestProfiles.id, { onDelete: 'cascade' }),
  dateKey: text('date_key').notNull(),
  language: text('language').notNull(),
  wordsRead: integer('words_read').notNull(),
  listeningMinutes: integer('listening_minutes').notNull(),
  linxCreated: integer('linx_created').notNull(),
  reviewsDone: integer('reviews_done').notNull(),
  coinsEarned: integer('coins_earned').notNull(),
}, (table) => [
  primaryKey({ columns: [table.guestId, table.dateKey, table.language] }),
  index('activity_logs_guest_date_idx').on(table.guestId, table.dateKey),
]);

export const challenges = sqliteTable('challenges', {
  guestId: text('guest_id').notNull().references(() => guestProfiles.id, { onDelete: 'cascade' }),
  id: text('id').notNull(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  language: text('language').notNull(),
  targetWords: integer('target_words').notNull(),
  progressWords: integer('progress_words').notNull(),
  durationDays: integer('duration_days').notNull(),
  joined: integer('joined', { mode: 'boolean' }).notNull(),
}, (table) => [
  primaryKey({ columns: [table.guestId, table.id] }),
]);

export const appMetadata = sqliteTable('app_metadata', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});