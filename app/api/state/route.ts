import { db } from '@/src/server/db';
import { resolveGuestId } from '@/src/server/db/guest';
import { createLearningRepository } from '@/src/server/db/repository.server';

export const runtime = 'nodejs';

const repository = createLearningRepository(db);

export async function GET() {
  const guestId = await resolveGuestId();
  return Response.json(repository.getState(guestId));
}