import { db } from '@/src/server/db';
import { LOCAL_PROFILE_ID } from '@/src/server/db/guest';
import { createLearningRepository } from '@/src/server/db/repository.server';

export const runtime = 'nodejs';

const repository = createLearningRepository(db);

export async function GET() {
  return Response.json(repository.getProfile(LOCAL_PROFILE_ID));
}