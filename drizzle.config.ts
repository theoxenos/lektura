import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { defineConfig } from 'drizzle-kit';

const databasePath = process.env.SQLITE_DB_PATH ?? './data/lektura.sqlite';

if (databasePath !== ':memory:') {
  mkdirSync(dirname(resolve(process.cwd(), databasePath)), { recursive: true });
}

export default defineConfig({
  dialect: 'sqlite',
  schema: './src/server/db/schema.ts',
  out: './drizzle',
  dbCredentials: {
    url: databasePath,
  },
});