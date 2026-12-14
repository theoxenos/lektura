import { withJsonBody } from '@/src/server/http';
import { db } from '@/src/server/db';
import { LOCAL_PROFILE_ID } from '@/src/server/db/guest';
import { parseStateAction } from '@/src/server/db/actions';
import { createLearningRepository } from '@/src/server/db/repository.server';

export const runtime = 'nodejs';

const repository = createLearningRepository(db);

export async function POST(request: Request): Promise<Response> {
  return withJsonBody<unknown>(request, async (body) => {
    const action = parseStateAction(body);
    if (!action) return Response.json({ error: 'Invalid state action.' }, { status: 400 });

    const result = repository.applyAction(LOCAL_PROFILE_ID, action);
    return Response.json({ state: repository.getState(LOCAL_PROFILE_ID), result });
  }, 200_000);
}