import { withJsonBody } from '@/src/server/http';
import { db } from '@/src/server/db';
import { resolveGuestId } from '@/src/server/db/guest';
import { parseStateAction } from '@/src/server/db/actions';
import { createLearningRepository } from '@/src/server/db/repository.server';

export const runtime = 'nodejs';

const repository = createLearningRepository(db);

export async function POST(request: Request): Promise<Response> {
  return withJsonBody<unknown>(request, async (body) => {
    const action = parseStateAction(body);
    if (!action) return Response.json({ error: 'Invalid state action.' }, { status: 400 });

    const guestId = await resolveGuestId();
    const result = repository.applyAction(guestId, action);
    return Response.json({ state: repository.getState(guestId), result });
  }, 200_000);
}