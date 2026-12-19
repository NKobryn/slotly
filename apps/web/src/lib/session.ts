import 'server-only';
import { cookies } from 'next/headers';
import { cache } from 'react';
import { ApiError, api } from './api';
import { env } from './env';
import type { PublicUser } from './types';

const SESSION_COOKIE = 'slotly_session';

/**
 * The JWT lives in an httpOnly cookie: page scripts can't read it,
 * so an XSS bug can't steal it (unlike localStorage).
 */
export async function setSession(token: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires: readTokenExpiry(token),
  });
}

export async function clearSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}

export async function getSessionToken(): Promise<string | undefined> {
  const cookieStore = await cookies();
  return cookieStore.get(SESSION_COOKIE)?.value;
}

/**
 * The signed-in user, or null. Wrapped in React `cache`, so the header and
 * the page share one API call per request.
 */
export const getCurrentUser = cache(async (): Promise<PublicUser | null> => {
  const token = await getSessionToken();
  if (!token) {
    return null;
  }

  try {
    return await api<PublicUser>('/auth/me', { token });
  } catch (error) {
    // Expired or revoked token: treat as signed out.
    if (error instanceof ApiError && error.status === 401) {
      return null;
    }
    throw error;
  }
});

/**
 * Reads `exp` so the cookie expires together with the token.
 * The signature is not checked here: the API verifies the token on every call.
 */
function readTokenExpiry(token: string): Date | undefined {
  try {
    const payload = JSON.parse(
      Buffer.from(token.split('.')[1], 'base64url').toString('utf8'),
    ) as {
      exp?: unknown;
    };
    return typeof payload.exp === 'number'
      ? new Date(payload.exp * 1000)
      : undefined;
  } catch {
    return undefined;
  }
}
