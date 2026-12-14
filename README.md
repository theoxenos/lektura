# Lektura

Lektura is a language-learning app built around reading. Explore lessons, read and listen to texts, save vocabulary, review words with spaced repetition, and track your learning progress. You can also import content from web pages, YouTube, or audio.

## Getting Started

**Requirements:** [Bun](https://bun.sh/)

1. Install dependencies:
   ```sh
   bun install
   ```
2. Apply the SQLite migration:
   ```sh
   bun run db:migrate
   ```
3. (Optional) Add a `GEMINI_API_KEY` to a `.env` file in the project root to enable AI-powered dictionary, speech, and transcription features.
4. Start the development server:
   ```sh
   bun run dev
   ```

The app is served at [http://localhost:3000](http://localhost:3000).
The SQLite database defaults to `./data/lektura.sqlite`; set `SQLITE_DB_PATH` to a persistent file path when deploying. On first state access after migrations, the app initializes one shared learner profile from `backup.json`; no separate seed command is required. All browsers connected to the same installation and database use that profile. The app does not provide accounts, multiple profiles, or profile switching.

To destructively restore the shared profile and all its learning data from `backup.json`, run `bun run db:reset-profile`. This command replaces the profile, vocabulary, lessons, progress, activity, challenges, and AI settings; there is no in-app reset control.

## Scripts

- `bun run dev` — start the development server.
- `bun run build` — build the Next.js app.
- `bun run start` — start the production Next.js server after building.
- `bun run lint` — run the TypeScript checks.
- `bun run test` — run provider, API, migration, seed, and repository tests.
- `bun run db:generate` — generate a migration from the current Drizzle schema.
- `bun run db:migrate` — apply pending SQLite migrations.
- `bun run db:seed` — manually initialize the shared profile from `backup.json` if needed; normally this happens automatically on first state access.
- `bun run db:reset-profile` — destructively replace the shared profile and its learning data from `backup.json`.
