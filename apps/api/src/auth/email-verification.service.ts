import { createHash, randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { MailService } from '../mail/mail.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { type PublicUser, UsersService } from '../users/users.service.js';
import { verifyEmailEmail } from './auth-emails.js';

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
/** A new link at most once a minute: the endpoint can't be used to spam an inbox. */
export const RESEND_COOLDOWN_MS = 60 * 1000;

/** Only this goes to the database; the token itself is only in the email. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

@Injectable()
export class EmailVerificationService {
  private readonly logger = new Logger(EmailVerificationService.name);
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
   * A fresh link replaces older ones. Never throws: a mail provider being down
   * must not fail the sign up; the user can ask for a new link later.
   */
  async sendLink(
    user: Pick<PublicUser, 'id' | 'name' | 'email'>,
    now = new Date(),
  ): Promise<void> {
    try {
      // 32 random bytes: impossible to guess, unlike an id or a 6-digit code.
      const token = randomBytes(32).toString('base64url');
      await this.prisma.$transaction([
        this.prisma.emailVerificationToken.deleteMany({
          where: { userId: user.id },
        }),
        this.prisma.emailVerificationToken.create({
          data: {
            userId: user.id,
            tokenHash: hashToken(token),
            expiresAt: new Date(now.getTime() + TOKEN_TTL_MS),
            createdAt: now,
          },
        }),
      ]);

      const link = new URL('/verify-email', this.appUrl);
      link.searchParams.set('token', token);
      await this.mail.send(verifyEmailEmail(user, link.toString()));
    } catch (error) {
      this.logger.error(
        `Confirmation link for user ${user.id} was not sent: ${String(error)}`,
      );
    }
  }

  async resend(userId: string, now = new Date()): Promise<void> {
    const user = await this.users.findById(userId);
    if (!user) {
      throw new BadRequestException('User not found');
    }
    if (user.emailVerifiedAt) {
      throw new ConflictException('Email is already confirmed');
    }

    const last = await this.prisma.emailVerificationToken.findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true },
    });
    if (last && now.getTime() - last.createdAt.getTime() < RESEND_COOLDOWN_MS) {
      throw new HttpException(
        'Wait a minute before asking for a new link',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    await this.sendLink(user, now);
  }

  /** One use only: the link stops working once the email is confirmed. */
  async confirm(token: string, now = new Date()): Promise<PublicUser> {
    const found = await this.prisma.emailVerificationToken.findUnique({
      where: { tokenHash: hashToken(token) },
      select: { userId: true, expiresAt: true },
    });
    if (!found || found.expiresAt <= now) {
      throw new BadRequestException('This link is invalid or has expired');
    }

    await this.prisma.emailVerificationToken.deleteMany({
      where: { userId: found.userId },
    });
    return this.users.markEmailVerified(found.userId, now);
  }
}
