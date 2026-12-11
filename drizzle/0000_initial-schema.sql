CREATE TABLE `activity_logs` (
	`guest_id` text NOT NULL,
	`date_key` text NOT NULL,
	`language` text NOT NULL,
	`words_read` integer NOT NULL,
	`listening_minutes` integer NOT NULL,
	`linx_created` integer NOT NULL,
	`reviews_done` integer NOT NULL,
	`coins_earned` integer NOT NULL,
	PRIMARY KEY(`guest_id`, `date_key`, `language`),
	FOREIGN KEY (`guest_id`) REFERENCES `guest_profiles`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `activity_logs_guest_date_idx` ON `activity_logs` (`guest_id`,`date_key`);--> statement-breakpoint
CREATE TABLE `ai_settings` (
	`guest_id` text PRIMARY KEY NOT NULL,
	`mode` text NOT NULL,
	`local_endpoint` text NOT NULL,
	`local_model` text NOT NULL,
	`local_api_key` text NOT NULL,
	`use_cloud_tts` integer NOT NULL,
	FOREIGN KEY (`guest_id`) REFERENCES `guest_profiles`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `app_metadata` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `challenges` (
	`guest_id` text NOT NULL,
	`id` text NOT NULL,
	`title` text NOT NULL,
	`description` text NOT NULL,
	`language` text NOT NULL,
	`target_words` integer NOT NULL,
	`progress_words` integer NOT NULL,
	`duration_days` integer NOT NULL,
	`joined` integer NOT NULL,
	PRIMARY KEY(`guest_id`, `id`),
	FOREIGN KEY (`guest_id`) REFERENCES `guest_profiles`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `completed_pages` (
	`guest_id` text NOT NULL,
	`lesson_id` text NOT NULL,
	`page_index` integer NOT NULL,
	PRIMARY KEY(`guest_id`, `lesson_id`, `page_index`),
	FOREIGN KEY (`guest_id`,`lesson_id`) REFERENCES `lesson_progress`(`guest_id`,`lesson_id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `guest_profiles` (
	`id` text PRIMARY KEY NOT NULL,
	`display_name` text NOT NULL,
	`active_language` text NOT NULL,
	`daily_word_goal` integer NOT NULL,
	`plan_tier` text NOT NULL,
	`coins` integer NOT NULL,
	`streak_days` integer NOT NULL,
	`longest_streak` integer NOT NULL,
	`last_active_date` text NOT NULL,
	`auto_mark_known_on_page_turn` integer NOT NULL,
	`transcribed_minutes_used` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `lesson_progress` (
	`guest_id` text NOT NULL,
	`lesson_id` text NOT NULL,
	`current_page` integer NOT NULL,
	`is_completed` integer NOT NULL,
	PRIMARY KEY(`guest_id`, `lesson_id`),
	FOREIGN KEY (`guest_id`) REFERENCES `guest_profiles`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `user_lessons` (
	`guest_id` text NOT NULL,
	`id` text NOT NULL,
	`language` text NOT NULL,
	`title` text NOT NULL,
	`subtitle` text,
	`category` text NOT NULL,
	`course_id` text,
	`course_title` text,
	`episode_number` integer,
	`level` text NOT NULL,
	`cover_image` text,
	`source_type` text NOT NULL,
	`source_url` text,
	`youtube_id` text,
	`text` text NOT NULL,
	`duration_minutes` integer,
	`word_count` integer NOT NULL,
	PRIMARY KEY(`guest_id`, `id`),
	FOREIGN KEY (`guest_id`) REFERENCES `guest_profiles`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `user_lessons_guest_language_idx` ON `user_lessons` (`guest_id`,`language`);--> statement-breakpoint
CREATE TABLE `word_tags` (
	`guest_id` text NOT NULL,
	`word_id` text NOT NULL,
	`tag` text NOT NULL,
	PRIMARY KEY(`guest_id`, `word_id`, `tag`),
	FOREIGN KEY (`guest_id`,`word_id`) REFERENCES `words`(`guest_id`,`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `word_tags_guest_tag_idx` ON `word_tags` (`guest_id`,`tag`);--> statement-breakpoint
CREATE TABLE `words` (
	`guest_id` text NOT NULL,
	`id` text NOT NULL,
	`language` text NOT NULL,
	`term` text NOT NULL,
	`normalized_term` text NOT NULL,
	`is_phrase` integer NOT NULL,
	`status` text NOT NULL,
	`definition` text NOT NULL,
	`context_sentence` text NOT NULL,
	`notes` text NOT NULL,
	`lesson_id` text NOT NULL,
	`lesson_title` text NOT NULL,
	`srs_interval_days` integer NOT NULL,
	`srs_streak` integer NOT NULL,
	`next_review_at` integer NOT NULL,
	`review_count` integer NOT NULL,
	`created_at_ms` integer NOT NULL,
	`updated_at_ms` integer NOT NULL,
	PRIMARY KEY(`guest_id`, `id`),
	FOREIGN KEY (`guest_id`) REFERENCES `guest_profiles`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `words_guest_language_normalized_term_unique` ON `words` (`guest_id`,`language`,`normalized_term`);--> statement-breakpoint
CREATE INDEX `words_guest_language_status_idx` ON `words` (`guest_id`,`language`,`status`);--> statement-breakpoint
CREATE INDEX `words_guest_next_review_idx` ON `words` (`guest_id`,`next_review_at`);