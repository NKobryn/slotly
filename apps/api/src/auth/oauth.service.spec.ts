import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { UsersService } from '../users/users.service.js';
import { OAuthService, type ProviderProfile } from './oauth.service.js';

const NOW = new Date('2026-12-22T10:00:00Z');
const REDIRECT = 'https://slotly.example/auth/google/callback';
const user = { id: 'user-id', email: 'olena@gmail.com', role: 'CLIENT' };

function oauthService(settings: Partial<Env> = {}) {
  const values: Partial<Env> = {
    APP_URL: 'https://slotly.example',
    GOOGLE_CLIENT_ID: 'google-id',
    GOOGLE_CLIENT_SECRET: 'google-secret',
    ...settings,
  };
  const config = { get: (key: keyof Env) => values[key] };
  return new OAuthService(
    prisma as unknown as PrismaService,
    users as unknown as UsersService,
    config as unknown as ConfigService<Env, true>,
  );
}

const oAuthAccount = { findUnique: vi.fn(), create: vi.fn() };
const prisma = { oAuthAccount, user: { create: vi.fn() } };
const users = { findByEmail: vi.fn(), markEmailVerified: vi.fn() };

const google: ProviderProfile = {
  id: 'google-sub-1',
  email: 'Olena@Gmail.com',
  emailVerified: true,
  name: 'Олена',
};

describe('OAuthService', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  describe('setup', () => {
    it('shows only the providers that have keys', () => {
      expect(oauthService().enabledProviders()).toEqual({
        google: true,
        facebook: false,
      });
    });

    it('answers 404 for a provider without keys', () => {
      expect(() =>
        oauthService().authorizeUrl('facebook', {
          redirectUri: 'https://slotly.example/auth/facebook/callback',
          state: 's'.repeat(16),
          codeChallenge: 'c'.repeat(43),
        }),
      ).toThrow(NotFoundException);
    });
  });

  describe('authorizeUrl', () => {
    it('asks Google for the profile and email with PKCE and state', () => {
      const url = new URL(
        oauthService().authorizeUrl('google', {
          redirectUri: REDIRECT,
          state: 'state-of-this-visit',
          codeChallenge: 'c'.repeat(43),
        }),
      );

      expect(url.origin).toBe('https://accounts.google.com');
      expect(Object.fromEntries(url.searchParams)).toMatchObject({
        client_id: 'google-id',
        redirect_uri: REDIRECT,
        scope: 'openid email profile',
        state: 'state-of-this-visit',
        code_challenge_method: 'S256',
      });
      expect(url.toString()).not.toContain('google-secret');
    });

    it.each([
      'https://evil.example/auth/google/callback',
      'https://slotly.example/somewhere-else',
      'not a url',
    ])('refuses to send the code to %s', (redirectUri) => {
      expect(() =>
        oauthService().authorizeUrl('google', {
          redirectUri,
          state: 's'.repeat(16),
          codeChallenge: 'c'.repeat(43),
        }),
      ).toThrow(BadRequestException);
    });
  });

  describe('findOrCreateUser', () => {
    it('signs in the user of an already linked account', async () => {
      oAuthAccount.findUnique.mockResolvedValue({ user });

      await expect(
        oauthService().findOrCreateUser('google', google, 'CLIENT', NOW),
      ).resolves.toBe(user);
      expect(prisma.user.create).not.toHaveBeenCalled();
    });

    it('links the account to a user with the same confirmed email', async () => {
      oAuthAccount.findUnique.mockResolvedValue(null);
      users.findByEmail.mockResolvedValue(user);
      users.markEmailVerified.mockResolvedValue(user);

      await oauthService().findOrCreateUser('google', google, 'CLIENT', NOW);

      expect(oAuthAccount.create).toHaveBeenCalledWith({
        data: {
          provider: 'GOOGLE',
          providerUserId: 'google-sub-1',
          userId: 'user-id',
        },
      });
      expect(users.markEmailVerified).toHaveBeenCalledWith('user-id', NOW);
    });

    it('creates a confirmed user without a password', async () => {
      oAuthAccount.findUnique.mockResolvedValue(null);
      users.findByEmail.mockResolvedValue(null);

      await oauthService().findOrCreateUser('google', google, 'MASTER', NOW);

      expect(prisma.user.create.mock.calls[0][0].data).toEqual({
        email: 'olena@gmail.com',
        name: 'Олена',
        role: 'MASTER',
        passwordHash: null,
        emailVerifiedAt: NOW,
        oauthAccounts: {
          create: { provider: 'GOOGLE', providerUserId: 'google-sub-1' },
        },
      });
    });

    it('never links by an email the provider has not confirmed', async () => {
      oAuthAccount.findUnique.mockResolvedValue(null);

      await expect(
        oauthService().findOrCreateUser(
          'google',
          { ...google, emailVerified: false },
          'CLIENT',
          NOW,
        ),
      ).rejects.toThrow(BadRequestException);
      expect(users.findByEmail).not.toHaveBeenCalled();
    });

    it('needs an email to create an account', async () => {
      oAuthAccount.findUnique.mockResolvedValue(null);

      await expect(
        oauthService().findOrCreateUser(
          'facebook',
          { id: 'fb-1', emailVerified: false, name: 'Олена' },
          'CLIENT',
          NOW,
        ),
      ).rejects.toThrow('Facebook did not share an email address');
    });
  });

  describe('signIn with Google', () => {
    const fetchMock = vi.fn();

    beforeEach(() => {
      vi.stubGlobal('fetch', fetchMock);
    });

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it('trades the code with the secret and the PKCE verifier', async () => {
      fetchMock
        .mockResolvedValueOnce(Response.json({ access_token: 'at' }))
        .mockResolvedValueOnce(
          Response.json({
            sub: 'google-sub-1',
            email: 'olena@gmail.com',
            email_verified: true,
            name: 'Олена',
          }),
        );
      oAuthAccount.findUnique.mockResolvedValue({ user });

      await oauthService().signIn(
        'google',
        {
          code: 'one-time-code',
          redirectUri: REDIRECT,
          codeVerifier: 'v'.repeat(43),
          role: 'CLIENT',
        },
        NOW,
      );

      const body = new URLSearchParams(fetchMock.mock.calls[0][1].body);
      expect(Object.fromEntries(body)).toMatchObject({
        code: 'one-time-code',
        client_secret: 'google-secret',
        code_verifier: 'v'.repeat(43),
        grant_type: 'authorization_code',
      });
      expect(fetchMock.mock.calls[1][1].headers.authorization).toBe(
        'Bearer at',
      );
    });

    it('answers 401 when Google refuses the code', async () => {
      fetchMock.mockResolvedValueOnce(
        Response.json({ error: 'invalid_grant' }, { status: 400 }),
      );

      await expect(
        oauthService().signIn(
          'google',
          { code: 'reused', redirectUri: REDIRECT, role: 'CLIENT' },
          NOW,
        ),
      ).rejects.toThrow('The sign in was not confirmed');
    });
  });
});
