import { timingSafeEqual } from 'node:crypto';
import {
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Public } from '../auth/decorators/public.decorator.js';
import type { Env } from '../config/env.js';
import {
  NotificationsService,
  type ReminderRun,
} from './notifications.service.js';

/**
 * Called by a scheduler (a GitHub Actions cron, see .github/workflows),
 * not by users. A free Render service sleeps when idle, so a timer inside the
 * API would not fire; an outside request wakes it up instead.
 */
@Controller('reminders')
export class RemindersController {
  private readonly secret: string | undefined;

  constructor(
    private readonly notifications: NotificationsService,
    config: ConfigService<Env, true>,
  ) {
    this.secret = config.get('CRON_SECRET', { infer: true });
  }

  // No user JWT here: the scheduler proves itself with the shared secret.
  @Public()
  @Post('run')
  @HttpCode(HttpStatus.OK)
  run(@Headers('authorization') authorization?: string): Promise<ReminderRun> {
    if (!this.secret) {
      throw new NotFoundException();
    }
    if (!isSameSecret(authorization, `Bearer ${this.secret}`)) {
      throw new UnauthorizedException('Invalid cron secret');
    }
    return this.notifications.sendDueReminders();
  }
}

/**
 * Compares in constant time: with a plain `===` the response time would leak
 * how many first characters of a guess are right.
 */
export function isSameSecret(
  received: string | undefined,
  expected: string,
): boolean {
  const a = Buffer.from(received ?? '');
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
