import 'server-only';
import { randomUUID } from 'node:crypto';
import { cookies } from 'next/headers';
import { isValidGuestId } from './guest-id';

export const GUEST_COOKIE_NAME = 'lektura_guest_id';

export { isValidGuestId } from './guest-id';

export async function resolveGuestId(): Promise<string> {
  const cookieStore = await cookies();
  const existingId = cookieStore.get(GUEST_COOKIE_NAME)?.value;
  if (isValidGuestId(existingId)) return existingId;

  const guestId = randomUUID();
  cookieStore.set(GUEST_COOKIE_NAME, guestId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
  });
  return guestId;
}