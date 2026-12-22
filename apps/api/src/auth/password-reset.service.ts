import { randomBytes } from 'node:crypto';
import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import bcrypt from 'bcryptjs';
import type { Env } from '../config/env.js';
import { MailService } from '../mail/mail.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { type PublicUser, UsersService } from '../users/users.service.js';
import { resetPasswordEmail } from './auth-emails.js';
import { BCRYPT_ROUNDS } from './auth.service.js';
import { hashToken, RESEND_COOLDOWN_MS } from './email-verification.service.js';

/** Short: whoever gets into the inbox later should not find a working link. */
export const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;

@Injectable()
export class PasswordResetService {
  private readonly logger = new Logger(PasswordResetService.name);
  private readonly appUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
    private readonly mail: MailService,
    config: ConfigService<Env, true>,
  ) {
    this.appUrl = config.get('APP_URL', { infer: true });
  }

  /**
   * Always ends the same way, whether the email is registered or not, and
   * never says why nothing was sent: the form must not reveal who uses Slotly.
   */
  async requestReset(email: string, now = new Date()): Promise<void> {
    const user = await this.users.findByEmail(email);
    if (!user) {
      return;
    }

    // At most one email a minute, so the form can't be used to flood an inbox.
    const last = await this.prisma.passwordResetToken.findFirst({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true },
    });
    if (last && now.getTime() - last.createdAt.getTime() < RESEND_COOLDOWN_MS) {
      return;
    }

    try {
      const token = randomBytes(32).toString('base64url');
      await this.prisma.$transaction([
        // A new link cancels the older ones.
        this.prisma.passwordResetToken.deleteMany({
          where: { userId: user.id },
        }),
        this.prisma.passwordResetToken.create({
          data: {
            userId: user.id,
            tokenHash: hashToken(token),
            expiresAt: new Date(now.getTime() + RESET_TOKEN_TTL_MS),
            createdAt: now,
          },
        }),
      ]);

      const link = new URL('/reset-password', this.appUrl);
      link.searchParams.set('token', token);
      await this.mail.send(resetPasswordEmail(user, link.toString()));
    } catch (error) {
      this.logger.error(
        `Reset link for user ${user.id} was not sent: ${String(error)}`,
      );
    }
  }

  /**
   * Sets the new password and uses up the link. Opening the email also proves
   * the address belongs to the user, so it counts as confirmed. Works for an
   * account made with Google too: it gets a password as well.
   */
  async reset(
    token: string,
    password: string,
    now = new Date(),
  ): Promise<PublicUser> {
    const found = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash: hashToken(token) },
      select: { userId: true, expiresAt: true },
    });
    if (!found || found.expiresAt <= now) {
      throw new BadRequestException('This link is invalid or has expired');
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    // Delete first and check the count: of two requests with the same link,
    // only the one that actually deleted it may change the password.
    const used = await this.prisma.passwordResetToken.deleteMany({
      where: { tokenHash: hashToken(token) },
    });
    if (used.count === 0) {
      throw new BadRequestException('This link is invalid or has expired');
    }

    await this.prisma.$transaction([
      this.prisma.passwordResetToken.deleteMany({
        where: { userId: found.userId },
      }),
      this.prisma.user.update({
        where: { id: found.userId },
        data: { passwordHash },
      }),
      this.prisma.user.updateMany({
        where: { id: found.userId, emailVerifiedAt: null },
        data: { emailVerifiedAt: now },
      }),
    ]);
    const user = await this.users.findById(found.userId);
    if (!user) {
      throw new BadRequestException('This link is invalid or has expired');
    }
    return user;
  }
}
