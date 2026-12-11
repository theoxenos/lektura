# Lektura

Lektura is a language-learning app built around reading. Explore lessons, read and listen to texts, save vocabulary, review words with spaced repetition, and track your learning progress. You can also import content from web pages, YouTube, or audio.

## Getting Started

**Requirements:** [Bun](https://bun.sh/)

1. Install dependencies:
   ```sh
   bun install
   ```
2. (Optional) Add a `GEMINI_API_KEY` to a `.env` file in the project root to enable AI-powered dictionary, speech, and transcription features.
3. Start the development server:
   ```sh
   bun run dev
   ```

The app is served at [http://localhost:3000](http://localhost:3000).

## Scripts

- `bun run dev` — start the development server.
- `bun run build` — build the Next.js app.
- `bun run start` — start the production Next.js server after building.
- `bun run lint` — run the TypeScript checks.
- `bun run test` — run the storage-hydration and API request-boundary tests.
