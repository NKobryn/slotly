import { createHash } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('./api', () => ({ api: vi.fn() }));

const { callbackUrl, codeChallenge, isOAuthProvider, newAttempt, readAttempt } =
  await import('./oauth');

describe('newAttempt', () => {
  it('makes a fresh random state and PKCE verifier every time', () => {
    const a = newAttempt('google', '/bookings', 'CLIENT');
    const b = newAttempt('google', '/bookings', 'CLIENT');
    expect(a.state).not.toBe(b.state);
    expect(a.verifier).not.toBe(b.verifier);
    // RFC 7636: the verifier is 43 to 128 characters.
    expect(a.verifier.length).toBeGreaterThanOrEqual(43);
    expect(a.verifier.length).toBeLessThanOrEqual(128);
  });
});

describe('codeChallenge', () => {
  it('is the base64url SHA-256 of the verifier (S256)', () => {
    const verifier = 'v'.repeat(64);
    expect(codeChallenge(verifier)).toBe(
      createHash('sha256').update(verifier).digest('base64url'),
    );
  });
});

describe('readAttempt', () => {
  it('reads back what was stored', () => {
    const attempt = newAttempt('facebook', undefined, 'MASTER');
    expect(readAttempt(JSON.stringify(attempt))).toEqual(attempt);
  });

  it.each([undefined, '', 'not json', '{"provider":"google"}'])(
    'ignores %j',
    (raw) => {
      expect(readAttempt(raw)).toBeUndefined();
    },
  );
});

describe('helpers', () => {
  it('knows only Google and Facebook', () => {
    expect(isOAuthProvider('google')).toBe(true);
    expect(isOAuthProvider('twitter')).toBe(false);
  });

  it('builds the callback address on our own origin', () => {
    expect(callbackUrl('https://slotly.example', 'google')).toBe(
      'https://slotly.example/auth/google/callback',
    );
  });
});
