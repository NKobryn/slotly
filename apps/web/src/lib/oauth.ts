import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import { api } from './api';
import type { OAuthProviderName, OAuthProviders } from './types';

export const OAUTH_COOKIE = 'slotly_oauth';
/** Long enough to pick an account at Google, short enough to be useless later. */
export const OAUTH_COOKIE_MAX_AGE = 10 * 60;

export function isOAuthProvider(value: string): value is OAuthProviderName {
  return value === 'google' || value === 'facebook';
}

/** Kept in an httpOnly cookie between leaving for the provider and coming back. */
export interface OAuthAttempt {
  provider: OAuthProviderName;
  /** Must come back unchanged: proves the callback answers our own request (CSRF). */
  state: string;
  /** PKCE: only its hash goes to the provider. */
  verifier: string;
  next?: string;
  role: 'CLIENT' | 'MASTER';
}

export function newAttempt(
  provider: OAuthProviderName,
  next: string | undefined,
  role: OAuthAttempt['role'],
): OAuthAttempt {
  return {
    provider,
    state: randomBytes(24).toString('base64url'),
    verifier: randomBytes(48).toString('base64url'),
    next,
    role,
  };
}

export function codeChallenge(verifier: string): string {
  return createHash('sha256').update(verifier).digest('base64url');
}

export function readAttempt(raw: string | undefined): OAuthAttempt | undefined {
  if (!raw) {
    return undefined;
  }
  try {
    const value = JSON.parse(raw) as Partial<OAuthAttempt>;
    return value.provider && value.state && value.verifier
      ? (value as OAuthAttempt)
      : undefined;
  } catch {
    return undefined;
  }
}

/** The callback address must be the same when leaving and when coming back. */
export function callbackUrl(origin: string, provider: OAuthProviderName) {
  return `${origin}/auth/${provider}/callback`;
}

/** Which buttons to show. If the API can't say, show none: the form still works. */
export async function getOAuthProviders(): Promise<OAuthProviders> {
  try {
    return await api<OAuthProviders>('/auth/oauth/providers');
  } catch {
    return { google: false, facebook: false };
  }
}
