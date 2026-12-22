import { cookies } from 'next/headers';
import { type NextRequest, NextResponse } from 'next/server';
import { api } from '@/lib/api';
import { env } from '@/lib/env';
import {
  callbackUrl,
  codeChallenge,
  isOAuthProvider,
  newAttempt,
  OAUTH_COOKIE,
  OAUTH_COOKIE_MAX_AGE,
} from '@/lib/oauth';
import { safeRedirectPath } from '@/lib/redirect';

/** "Увійти через Google": sends the visitor to the provider's consent screen. */
export async function GET(
  request: NextRequest,
  ctx: RouteContext<'/auth/[provider]'>,
) {
  const { provider } = await ctx.params;
  if (!isOAuthProvider(provider)) {
    return new NextResponse(null, { status: 404 });
  }

  const url = request.nextUrl;
  const next = url.searchParams.get('next');
  const attempt = newAttempt(
    provider,
    next ? safeRedirectPath(next) : undefined,
    url.searchParams.get('role') === 'MASTER' ? 'MASTER' : 'CLIENT',
  );

  let authorizeUrl: string;
  try {
    const query = new URLSearchParams({
      redirectUri: callbackUrl(url.origin, provider),
      state: attempt.state,
      codeChallenge: codeChallenge(attempt.verifier),
    });
    ({ url: authorizeUrl } = await api<{ url: string }>(
      `/auth/oauth/${provider}/authorize-url?${query}`,
    ));
  } catch {
    return NextResponse.redirect(new URL('/login?error=oauth', url));
  }

  const cookieStore = await cookies();
  cookieStore.set(OAUTH_COOKIE, JSON.stringify(attempt), {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    // Lax still sends it on the top-level redirect back from the provider.
    sameSite: 'lax',
    path: '/auth',
    maxAge: OAUTH_COOKIE_MAX_AGE,
  });
  return NextResponse.redirect(authorizeUrl);
}
