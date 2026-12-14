import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { LOCAL_PROFILE_ID } from './guest';
import { readBackupFile, resetProfileFromBackup } from './seed';

export async function runResetProfile(): Promise<void> {
  const backup = readBackupFile();
  const { db, closeDatabase } = await import('./index');

  try {
    resetProfileFromBackup(db, LOCAL_PROFILE_ID, backup);
    console.info('Reset the shared learner profile from backup.json.');
  } finally {
    closeDatabase();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  runResetProfile().catch((error: unknown) => {
    console.error('Unable to reset the shared learner profile.', error);
    process.exitCode = 1;
  });
}