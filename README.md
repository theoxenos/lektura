# Lektura

Lektura is a language-learning app built around reading. Explore lessons, read and listen to texts, save vocabulary, review words with spaced repetition, and track your learning progress. You can also import content from web pages, YouTube, or audio.

## Getting Started

**Requirements:** [Bun](https://bun.sh/)

1. Install dependencies:
   ```sh
   bun install
   ```
2. Apply the SQLite migration and seed the first guest profile from `backup.json`:
   ```sh
   bun run db:migrate
   bun run db:seed
   ```
3. (Optional) Add a `GEMINI_API_KEY` to a `.env` file in the project root to enable AI-powered dictionary, speech, and transcription features.
4. Start the development server:
   ```sh
   bun run dev
   ```

The app is served at [http://localhost:3000](http://localhost:3000).
The SQLite database defaults to `./data/lektura.sqlite`; set `SQLITE_DB_PATH` to a persistent file path when deploying.
Guest data is associated with an HTTP-only browser cookie; this separates browsers but is not account authentication or cross-device sync. Clearing or losing the cookie makes that guest profile inaccessible from that browser.

## Scripts

- `bun run dev` — start the development server.
- `bun run build` — build the Next.js app.
- `bun run start` — start the production Next.js server after building.
- `bun run lint` — run the TypeScript checks.
- `bun run test` — run provider, API, migration, seed, and repository tests.
- `bun run db:generate` — generate a migration from the current Drizzle schema.
- `bun run db:migrate` — apply pending SQLite migrations.
- `bun run db:seed` — idempotently import `backup.json` for the first guest profile.
