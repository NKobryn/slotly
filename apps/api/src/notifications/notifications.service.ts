import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import type { Prisma } from '../generated/prisma/client.js';
import { MailService } from '../mail/mail.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  bookingConfirmedEmail,
  bookingReminderEmail,
} from './booking-emails.js';

/** Reminders go out about a day before the visit. */
export const REMINDER_LEAD_MS = 24 * 60 * 60 * 1000;
/** One run sends at most this many; the next run picks up the rest. */
export const REMINDER_BATCH = 50;

const emailSelect = {
  id: true,
  startsAt: true,
  endsAt: true,
  note: true,
  client: { select: { name: true, email: true } },
  master: { select: { slug: true, displayName: true, timezone: true } },
  service: { select: { name: true, priceCents: true, currency: true } },
} satisfies Prisma.BookingSelect;

export interface ReminderRun {
  sent: number;
  failed: number;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private readonly appUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    config: ConfigService<Env, true>,
  ) {
    this.appUrl = config.get('APP_URL', { infer: true });
  }

  /**
   * Never throws: the booking is already saved, and a mail provider being down
   * must not turn a successful booking into an error for the client.
   */
  async bookingConfirmed(bookingId: string): Promise<void> {
    try {
      const booking = await this.prisma.booking.findUniqueOrThrow({
        where: { id: bookingId },
        select: emailSelect,
      });
      await this.mail.send(bookingConfirmedEmail(booking, this.appUrl));
    } catch (error) {
      this.logger.error(
        `Confirmation for booking ${bookingId} was not sent: ${String(error)}`,
      );
    }
  }

  /**
   * Sends reminders for confirmed visits that start within the next day.
   *
   * Safe to run often and even twice at the same moment: each booking is
   * claimed with one conditional UPDATE before its email goes out, so only one
   * run sends it. If sending fails, the claim is released and the next run
   * tries again.
   */
  async sendDueReminders(now = new Date()): Promise<ReminderRun> {
    const due = await this.prisma.booking.findMany({
      where: {
        status: 'CONFIRMED',
        reminderSentAt: null,
        startsAt: { gt: now, lte: new Date(now.getTime() + REMINDER_LEAD_MS) },
      },
      orderBy: { startsAt: 'asc' },
      take: REMINDER_BATCH,
      select: emailSelect,
    });

    const run: ReminderRun = { sent: 0, failed: 0 };
    for (const booking of due) {
      const { count } = await this.prisma.booking.updateMany({
        where: { id: booking.id, status: 'CONFIRMED', reminderSentAt: null },
        data: { reminderSentAt: now },
      });
      if (count === 0) {
        continue; // Another run took it, or the visit was cancelled meanwhile.
      }

      try {
        await this.mail.send(bookingReminderEmail(booking, this.appUrl));
        run.sent += 1;
      } catch (error) {
        run.failed += 1;
        this.logger.error(
          `Reminder for booking ${booking.id} was not sent: ${String(error)}`,
        );
        await this.prisma.booking.update({
          where: { id: booking.id },
          data: { reminderSentAt: null },
        });
      }
    }

    if (due.length > 0) {
      this.logger.log(`Reminders: ${run.sent} sent, ${run.failed} failed`);
    }
    return run;
  }
}
