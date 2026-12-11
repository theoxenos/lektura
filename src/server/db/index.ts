import 'server-only';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import * as schema from './schema';

const databaseFile = process.env.SQLITE_DB_PATH ?? './data/lektura.sqlite';
const resolvedDatabaseFile = databaseFile === ':memory:' ? databaseFile : resolve(process.cwd(), databaseFile);

if (resolvedDatabaseFile !== ':memory:') {
  mkdirSync(dirname(resolvedDatabaseFile), { recursive: true });
}

export const sqlite = new Database(resolvedDatabaseFile);
sqlite.pragma('foreign_keys = ON');
sqlite.pragma('busy_timeout = 5000');

export const db = drizzle(sqlite, { schema });

export function closeDatabase(): void {
  sqlite.close();
}