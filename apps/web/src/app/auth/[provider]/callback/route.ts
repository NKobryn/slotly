import { cookies } from 'next/headers';
import { type NextRequest, NextResponse } from 'next/server';
import { api } from '@/lib/api';
import {
  callbackUrl,
  isOAuthProvider,
  OAUTH_COOKIE,
  readAttempt,
} from '@/lib/oauth';
import { homeFor } from '@/lib/redirect';
import { setSession } from '@/lib/session';
import type { AuthResponse } from '@/lib/types';

/** The provider sends the visitor back here with a one-time code. */
export async function GET(
  request: NextRequest,
  ctx: RouteContext<'/auth/[provider]/callback'>,
) {
  const { provider } = await ctx.params;
  const url = request.nextUrl;
  const fail = (reason: 'oauth' | 'oauth_cancelled') =>
    NextResponse.redirect(new URL(`/login?error=${reason}`, url));

  const cookieStore = await cookies();
  const attempt = readAttempt(cookieStore.get(OAUTH_COOKIE)?.value);
  // One attempt, one use.
  cookieStore.delete({ name: OAUTH_COOKIE, path: '/auth' });

  if (url.searchParams.get('error')) {
    return fail('oauth_cancelled');
  }
  const code = url.searchParams.get('code');
  if (
    !isOAuthProvider(provider) ||
    !attempt ||
    !code ||
    attempt.provider !== provider ||
    attempt.state !== url.searchParams.get('state')
  ) {
    return fail('oauth');
  }

  let session: AuthResponse;
  try {
    session = await api<AuthResponse>(`/auth/oauth/${provider}`, {
      method: 'POST',
      json: {
        code,
        redirectUri: callbackUrl(url.origin, provider),
        codeVerifier: provider === 'google' ? attempt.verifier : undefined,
        role: attempt.role,
      },
    });
  } catch {
    return fail('oauth');
  }

  await setSession(session.accessToken);
  return NextResponse.redirect(
    new URL(attempt.next ?? homeFor(session.user.role), url),
  );
}
