import { BadRequestException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import bcrypt from 'bcryptjs';
import type { Env } from '../config/env.js';
import type { MailService } from '../mail/mail.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { UsersService } from '../users/users.service.js';
import { hashToken } from './email-verification.service.js';
import {
  PasswordResetService,
  RESET_TOKEN_TTL_MS,
} from './password-reset.service.js';

const NOW = new Date('2026-12-22T10:00:00Z');
const user = { id: 'user-id', name: 'Олена', email: 'olena@example.com' };

describe('PasswordResetService', () => {
  const passwordResetToken = {
    deleteMany: vi.fn(),
    create: vi.fn(),
    findFirst: vi.fn(),
    findUnique: vi.fn(),
  };
  const prisma = {
    passwordResetToken,
    user: { update: vi.fn(), updateMany: vi.fn() },
    $transaction: vi.fn(),
  };
  const users = { findByEmail: vi.fn(), findById: vi.fn() };
  const mail = { send: vi.fn() };
  const service = new PasswordResetService(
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

  describe('requestReset', () => {
    it('emails a one-hour link whose token is stored only as a hash', async () => {
      users.findByEmail.mockResolvedValue(user);

      await service.requestReset('olena@example.com', NOW);

      const { text, to, subject } = mail.send.mock.calls[0][0];
      expect(to).toBe('olena@example.com');
      expect(subject).toBe('Новий пароль для Slotly');
      const link = new URL(/https:\/\/\S+/.exec(text)![0]);
      expect(link.origin + link.pathname).toBe(
        'https://slotly.example/reset-password',
      );
      const token = link.searchParams.get('token')!;
      const stored = passwordResetToken.create.mock.calls[0][0].data;
      expect(stored.tokenHash).toBe(hashToken(token));
      expect(stored.expiresAt).toEqual(
        new Date(NOW.getTime() + RESET_TOKEN_TTL_MS),
      );
      // Older links stop working.
      expect(passwordResetToken.deleteMany).toHaveBeenCalledWith({
        where: { userId: 'user-id' },
      });
    });

    it('does nothing for an unknown email, without an error', async () => {
      users.findByEmail.mockResolvedValue(null);

      await expect(
        service.requestReset('nobody@example.com', NOW),
      ).resolves.toBeUndefined();
      expect(mail.send).not.toHaveBeenCalled();
    });

    it('sends at most one email a minute, without an error', async () => {
      users.findByEmail.mockResolvedValue(user);
      passwordResetToken.findFirst.mockResolvedValue({
        createdAt: new Date(NOW.getTime() - 30_000),
      });

      await expect(
        service.requestReset('olena@example.com', NOW),
      ).resolves.toBeUndefined();
      expect(mail.send).not.toHaveBeenCalled();
    });

    it('does not fail when the email can not be sent', async () => {
      users.findByEmail.mockResolvedValue(user);
      mail.send.mockRejectedValue(new Error('provider down'));

      await expect(
        service.requestReset('olena@example.com', NOW),
      ).resolves.toBeUndefined();
    });
  });

  describe('reset', () => {
    const valid = {
      userId: 'user-id',
      expiresAt: new Date(NOW.getTime() + 60_000),
    };

    it('stores a bcrypt hash of the new password and uses up the link', async () => {
      passwordResetToken.findUnique.mockResolvedValue(valid);
      passwordResetToken.deleteMany.mockResolvedValue({ count: 1 });
      users.findById.mockResolvedValue(user);

      await expect(
        service.reset('a-token-from-the-email', 'new-password-1', NOW),
      ).resolves.toBe(user);

      const { passwordHash } = prisma.user.update.mock.calls[0][0].data;
      expect(passwordHash).not.toContain('new-password-1');
      expect(await bcrypt.compare('new-password-1', passwordHash)).toBe(true);
      expect(passwordResetToken.deleteMany).toHaveBeenCalledWith({
        where: { tokenHash: hashToken('a-token-from-the-email') },
      });
      // Opening the email proves the address, so it counts as confirmed.
      expect(prisma.user.updateMany).toHaveBeenCalledWith({
        where: { id: 'user-id', emailVerifiedAt: null },
        data: { emailVerifiedAt: NOW },
      });
    });

    it('rejects an unknown token', async () => {
      passwordResetToken.findUnique.mockResolvedValue(null);

      await expect(
        service.reset('made-up-token-123456', 'new-password-1', NOW),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('rejects an expired link', async () => {
      passwordResetToken.findUnique.mockResolvedValue({
        ...valid,
        expiresAt: new Date(NOW.getTime() - 1),
      });

      await expect(
        service.reset('a-token-from-the-email', 'new-password-1', NOW),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('lets only one of two requests with the same link through', async () => {
      passwordResetToken.findUnique.mockResolvedValue(valid);
      // The other request deleted the token first.
      passwordResetToken.deleteMany.mockResolvedValue({ count: 0 });

      await expect(
        service.reset('a-token-from-the-email', 'new-password-1', NOW),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.user.update).not.toHaveBeenCalled();
    });
  });
});
