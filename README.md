# Lektura

Lektura is a language-learning reader built around authentic texts. Read and listen to lessons, look up and track vocabulary in context, review words with spaced repetition, and follow your progress. Import articles, YouTube videos, or audio to make your own lessons.

[GitHub repository](https://github.com/theoxenos/lektura) · [Report an issue](https://github.com/theoxenos/lektura/issues)

Built with Next.js, React, TypeScript, SQLite, and Drizzle ORM.

## Features

- Read curated lessons or import web articles, YouTube videos, and audio.
- Save words and phrases while reading, then track their learning status across lessons.
- Listen to lesson audio alongside the text.
- Review saved vocabulary with spaced repetition and track learning activity.
- Configure AI-powered dictionary, speech, and transcription features when desired.

## Project Structure

- `app/` — Next.js application entry point, page metadata, and API routes.
- `src/components/` — Main application views and UI components.
- `src/store/` — Client-side learning state and API interactions.
- `src/server/` — Server handlers, AI integrations, and data access.
- `src/data/` — Language definitions and curated lessons.
- `drizzle/` — SQLite schema migrations.
- `backup.json` — Seed data used to initialize the installation's shared learner profile.

## Getting Started

**Requirements:** [Bun](https://bun.sh/).

1. Install dependencies:
   ```sh
   bun install
   ```
2. Apply the SQLite migration:
   ```sh
   bun run db:migrate
   ```
3. (Optional) Add `GEMINI_API_KEY=...` to a `.env` file in the project root to enable Gemini-powered dictionary, speech, and transcription features.
4. Start the development server:
   ```sh
   bun run dev
   ```

The app is served at [http://localhost:3000](http://localhost:3000).

The SQLite database defaults to `./data/lektura.sqlite`; set `SQLITE_DB_PATH` to a persistent file path when deploying. After migrations, the app initializes one shared learner profile from `backup.json` on first state access, so no separate seed command is required. All browsers connected to the same installation and database use that profile. The app does not provide accounts, multiple profiles, or profile switching; do not expose one installation to unrelated learners expecting separate data.

To destructively restore the shared profile and all its learning data from `backup.json`, run `bun run db:reset-profile`. This replaces the profile, vocabulary, lessons, progress, activity, challenges, and AI settings; there is no in-app reset control.

## Contributing and Reviewing

Contributions and code reviews are welcome. For a substantial change, open an [issue](https://github.com/theoxenos/lektura/issues) first to discuss the approach. For a pull request:

1. Keep the change focused and explain the user problem it addresses.
2. Add or update tests for behavior changes; include a database migration when changing the schema.
3. Run `bun run lint` and `bun run test`. Run `bun run build` as well for changes that affect pages, routing, or production builds.
4. Describe the implementation and test results in the pull request. Include screenshots for visual changes and call out any migration or configuration steps.

When reviewing, check the affected user flows and regression coverage. Pay particular attention to shared-profile behavior, data persistence, and keeping AI features optional when reviewing changes in those areas.

## Scripts

- `bun run dev` — start the development server.
- `bun run build` — build the Next.js app.
- `bun run start` — start the production Next.js server after building.
- `bun run lint` — run the TypeScript type check (`tsc --noEmit`).
- `bun run test` — run provider, API, migration, seed, and repository tests.
- `bun run db:generate` — generate a migration from the current Drizzle schema.
- `bun run db:migrate` — apply pending SQLite migrations.
- `bun run db:seed` — manually initialize the shared profile from `backup.json` if needed; normally this happens automatically on first state access.
- `bun run db:reset-profile` — destructively replace the shared profile and its learning data from `backup.json`.
