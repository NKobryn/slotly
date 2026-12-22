import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import {
  type OAuthProvider,
  Prisma,
  type Role,
} from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  normalizeEmail,
  type PublicUser,
  UsersService,
} from '../users/users.service.js';

export const PROVIDERS = ['google', 'facebook'] as const;
export type ProviderName = (typeof PROVIDERS)[number];

/** What we need from a provider's profile, whatever the provider. */
export interface ProviderProfile {
  id: string;
  email?: string;
  emailVerified: boolean;
  name: string;
}

interface Credentials {
  clientId: string;
  clientSecret: string;
}

const FACEBOOK_API = 'https://graph.facebook.com/v22.0';
const PROVIDER_ENUM: Record<ProviderName, OAuthProvider> = {
  google: 'GOOGLE',
  facebook: 'FACEBOOK',
};
const PROVIDER_LABEL: Record<ProviderName, string> = {
  google: 'Google',
  facebook: 'Facebook',
};

const publicUserSelect = {
  id: true,
  email: true,
  name: true,
  phone: true,
  role: true,
  emailVerifiedAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

/**
 * Sign in with Google or Facebook, authorization code flow. The web app sends
 * the visitor to the provider and gets a one-time code back; the API trades
 * the code for the profile using the client secret, which never leaves the API.
 */
@Injectable()
export class OAuthService {
  private readonly appOrigin: string;
  private readonly credentials: Partial<Record<ProviderName, Credentials>>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
    config: ConfigService<Env, true>,
  ) {
    this.appOrigin = new URL(config.get('APP_URL', { infer: true })).origin;
    const pair = (id?: string, secret?: string) =>
      id && secret ? { clientId: id, clientSecret: secret } : undefined;
    this.credentials = {
      google: pair(
        config.get('GOOGLE_CLIENT_ID', { infer: true }),
        config.get('GOOGLE_CLIENT_SECRET', { infer: true }),
      ),
      facebook: pair(
        config.get('FACEBOOK_APP_ID', { infer: true }),
        config.get('FACEBOOK_APP_SECRET', { infer: true }),
      ),
    };
  }

  /** Which buttons the web app should show. */
  enabledProviders(): Record<ProviderName, boolean> {
    return {
      google: Boolean(this.credentials.google),
      facebook: Boolean(this.credentials.facebook),
    };
  }

  authorizeUrl(
    provider: ProviderName,
    params: { redirectUri: string; state: string; codeChallenge: string },
  ): string {
    const { clientId } = this.credentialsFor(provider);
    this.checkRedirectUri(provider, params.redirectUri);

    if (provider === 'google') {
      const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      url.search = new URLSearchParams({
        client_id: clientId,
        redirect_uri: params.redirectUri,
        response_type: 'code',
        scope: 'openid email profile',
        state: params.state,
        // PKCE: the code is useless to anyone who intercepts it without the verifier.
        code_challenge: params.codeChallenge,
        code_challenge_method: 'S256',
        prompt: 'select_account',
      }).toString();
      return url.toString();
    }

    const url = new URL('https://www.facebook.com/v22.0/dialog/oauth');
    url.search = new URLSearchParams({
      client_id: clientId,
      redirect_uri: params.redirectUri,
      response_type: 'code',
      scope: 'email,public_profile',
      state: params.state,
    }).toString();
    return url.toString();
  }

  async signIn(
    provider: ProviderName,
    params: {
      code: string;
      redirectUri: string;
      codeVerifier?: string;
      role: Role;
    },
    now = new Date(),
  ): Promise<PublicUser> {
    this.checkRedirectUri(provider, params.redirectUri);
    const profile =
      provider === 'google'
        ? await this.googleProfile(params)
        : await this.facebookProfile(params);
    return this.findOrCreateUser(provider, profile, params.role, now);
  }

  /**
   * 1. A linked account signs in as its user.
   * 2. A confirmed email of an existing user links the account to that user,
   *    so "Олена with a password" and "Олена with Google" are one person.
   * 3. Otherwise a new user is created, already confirmed.
   */
  async findOrCreateUser(
    provider: ProviderName,
    profile: ProviderProfile,
    role: Role,
    now = new Date(),
  ): Promise<PublicUser> {
    const providerKey = {
      provider: PROVIDER_ENUM[provider],
      providerUserId: profile.id,
    };
    const linked = await this.prisma.oAuthAccount.findUnique({
      where: { provider_providerUserId: providerKey },
      select: { user: { select: publicUserSelect } },
    });
    if (linked) {
      return linked.user;
    }

    const label = PROVIDER_LABEL[provider];
    if (!profile.email) {
      throw new BadRequestException(`${label} did not share an email address`);
    }
    // Linking by an unconfirmed address would let anyone take over an account.
    if (!profile.emailVerified) {
      throw new BadRequestException(`The ${label} email is not confirmed`);
    }

    const existing = await this.users.findByEmail(profile.email);
    if (existing) {
      await this.prisma.oAuthAccount.create({
        data: { ...providerKey, userId: existing.id },
      });
      return this.users.markEmailVerified(existing.id, now);
    }

    try {
      return await this.prisma.user.create({
        data: {
          email: normalizeEmail(profile.email),
          name: profile.name,
          role,
          passwordHash: null,
          emailVerifiedAt: now,
          oauthAccounts: { create: providerKey },
        },
        select: publicUserSelect,
      });
    } catch (error) {
      // Two sign ins of a new person at once: the second finds the first's user.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        return this.findOrCreateUser(provider, profile, role, now);
      }
      throw error;
    }
  }

  private async googleProfile(params: {
    code: string;
    redirectUri: string;
    codeVerifier?: string;
  }): Promise<ProviderProfile> {
    const { clientId, clientSecret } = this.credentialsFor('google');
    const tokens = await postForm<{ access_token?: string }>(
      'https://oauth2.googleapis.com/token',
      {
        client_id: clientId,
        client_secret: clientSecret,
        code: params.code,
        redirect_uri: params.redirectUri,
        grant_type: 'authorization_code',
        code_verifier: params.codeVerifier ?? '',
      },
    );
    const info = await getJson<{
      sub: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
    }>('https://openidconnect.googleapis.com/v1/userinfo', tokens.access_token);

    return {
      id: info.sub,
      email: info.email,
      emailVerified: info.email_verified === true,
      name: info.name || info.email?.split('@')[0] || 'Користувач Google',
    };
  }

  private async facebookProfile(params: {
    code: string;
    redirectUri: string;
  }): Promise<ProviderProfile> {
    const { clientId, clientSecret } = this.credentialsFor('facebook');
    const tokenUrl = new URL(`${FACEBOOK_API}/oauth/access_token`);
    tokenUrl.search = new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: params.redirectUri,
      code: params.code,
    }).toString();
    const tokens = await getJson<{ access_token?: string }>(
      tokenUrl.toString(),
    );
    const me = await getJson<{ id: string; name?: string; email?: string }>(
      `${FACEBOOK_API}/me?fields=id,name,email`,
      tokens.access_token,
    );

    return {
      id: me.id,
      email: me.email,
      // Facebook shares an email only once its owner has confirmed it.
      emailVerified: Boolean(me.email),
      name: me.name || 'Користувач Facebook',
    };
  }

  private credentialsFor(provider: ProviderName): Credentials {
    const credentials = this.credentials[provider];
    if (!credentials) {
      throw new NotFoundException(
        `Sign in with ${PROVIDER_LABEL[provider]} is not set up`,
      );
    }
    return credentials;
  }

  /**
   * The provider sends the code only to an address registered with it, but
   * the API checks too: codes may come back only to our own web app.
   */
  private checkRedirectUri(provider: ProviderName, redirectUri: string): void {
    let url: URL;
    try {
      url = new URL(redirectUri);
    } catch {
      throw new BadRequestException('Invalid redirect address');
    }
    if (
      url.origin !== this.appOrigin ||
      url.pathname !== `/auth/${provider}/callback`
    ) {
      throw new BadRequestException('Invalid redirect address');
    }
  }
}

const PROVIDER_TIMEOUT_MS = 10_000;

async function postForm<T>(url: string, body: Record<string, string>) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(body),
    signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
  });
  return readProviderResponse<T>(response);
}

async function getJson<T>(url: string, accessToken?: string) {
  const response = await fetch(url, {
    headers: accessToken ? { authorization: `Bearer ${accessToken}` } : {},
    signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
  });
  return readProviderResponse<T>(response);
}

/** An expired or reused code is the visitor's problem to retry, not a 500. */
async function readProviderResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    throw new UnauthorizedException('The sign in was not confirmed, try again');
  }
  return (await response.json()) as T;
}
