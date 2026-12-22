import {
  BadRequestException,
  ConflictException,
  HttpException,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import type { MailService } from '../mail/mail.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { UsersService } from '../users/users.service.js';
import {
  EmailVerificationService,
  hashToken,
} from './email-verification.service.js';

const NOW = new Date('2026-12-22T10:00:00Z');
const user = { id: 'user-id', name: 'Олена', email: 'olena@example.com' };

describe('EmailVerificationService', () => {
  const emailVerificationToken = {
    deleteMany: vi.fn(),
    create: vi.fn(),
    findFirst: vi.fn(),
    findUnique: vi.fn(),
  };
  const prisma = {
    emailVerificationToken,
    $transaction: vi.fn(),
  };
  const users = { findById: vi.fn(), markEmailVerified: vi.fn() };
  const mail = { send: vi.fn() };
  const service = new EmailVerificationService(
    prisma as unknown as PrismaService,
    users as unknown as UsersService,
    mail as unknown as MailService,
    { get: () => 'https://slotly.example' } as unknown as ConfigService<
      Env,
      true
    >,
  );

  beforeEach(() => {
    vi.resetAllMocks();
  });

  describe('sendLink', () => {
    it('emails a link whose token is stored only as a hash', async () => {
      await service.sendLink(user, NOW);

      const { text, to } = mail.send.mock.calls[0][0];
      expect(to).toBe('olena@example.com');
      const link = new URL(/https:\/\/\S+/.exec(text)![0]);
      expect(link.origin + link.pathname).toBe(
        'https://slotly.example/verify-email',
      );

      const token = link.searchParams.get('token')!;
      const stored = emailVerificationToken.create.mock.calls[0][0].data;
      expect(stored.tokenHash).toBe(hashToken(token));
      expect(stored.tokenHash).not.toContain(token);
      expect(stored.expiresAt).toEqual(new Date('2026-12-23T10:00:00Z'));
    });

    it('replaces older links of the user', async () => {
      await service.sendLink(user, NOW);

      expect(emailVerificationToken.deleteMany).toHaveBeenCalledWith({
        where: { userId: 'user-id' },
      });
    });

    it('does not throw when the email cannot be sent', async () => {
      mail.send.mockRejectedValue(new Error('provider down'));

      await expect(service.sendLink(user, NOW)).resolves.toBeUndefined();
    });
  });

  describe('confirm', () => {
    it('confirms the email and spends the link', async () => {
      emailVerificationToken.findUnique.mockResolvedValue({
        userId: 'user-id',
        expiresAt: new Date('2026-12-22T12:00:00Z'),
      });

      await service.confirm('a-token-from-the-email', NOW);

      expect(emailVerificationToken.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tokenHash: hashToken('a-token-from-the-email') },
        }),
      );
      expect(users.markEmailVerified).toHaveBeenCalledWith('user-id', NOW);
      expect(emailVerificationToken.deleteMany).toHaveBeenCalledWith({
        where: { userId: 'user-id' },
      });
    });

    it.each([
      ['unknown', null],
      [
        'expired',
        { userId: 'user-id', expiresAt: new Date('2026-12-22T09:59:59Z') },
      ],
    ])('rejects an %s link', async (_case, found) => {
      emailVerificationToken.findUnique.mockResolvedValue(found);

      await expect(service.confirm('some-token', NOW)).rejects.toThrow(
        BadRequestException,
      );
      expect(users.markEmailVerified).not.toHaveBeenCalled();
    });
  });

  describe('resend', () => {
    it('refuses an already confirmed email', async () => {
      users.findById.mockResolvedValue({ ...user, emailVerifiedAt: NOW });

      await expect(service.resend('user-id', NOW)).rejects.toThrow(
        ConflictException,
      );
    });

    it('allows a new link at most once a minute', async () => {
      users.findById.mockResolvedValue({ ...user, emailVerifiedAt: null });
      emailVerificationToken.findFirst.mockResolvedValue({
        createdAt: new Date('2026-12-22T09:59:30Z'),
      });

      const error = await service.resend('user-id', NOW).catch((e) => e);

      expect(error).toBeInstanceOf(HttpException);
      expect((error as HttpException).getStatus()).toBe(429);
      expect(mail.send).not.toHaveBeenCalled();
    });

    it('sends a new link after the pause', async () => {
      users.findById.mockResolvedValue({ ...user, emailVerifiedAt: null });
      emailVerificationToken.findFirst.mockResolvedValue({
        createdAt: new Date('2026-12-22T09:58:00Z'),
      });

      await service.resend('user-id', NOW);

      expect(mail.send).toHaveBeenCalled();
    });
  });
});
