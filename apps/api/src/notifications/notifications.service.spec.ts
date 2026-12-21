import type { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import type { MailService } from '../mail/mail.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import {
  NotificationsService,
  REMINDER_LEAD_MS,
} from './notifications.service.js';

const NOW = new Date('2026-12-21T08:00:00Z');

function emailData(id: string) {
  return {
    id,
    startsAt: new Date('2026-12-22T08:00:00Z'),
    endsAt: new Date('2026-12-22T09:00:00Z'),
    note: null,
    client: { name: 'Марта', email: `${id}@example.com` },
    master: { slug: 'oleh', displayName: 'Олег', timezone: 'Europe/Kyiv' },
    service: { name: 'Стрижка', priceCents: 40000, currency: 'UAH' },
  };
}

describe('NotificationsService', () => {
  const booking = {
    findMany: vi.fn(),
    findUniqueOrThrow: vi.fn(),
    updateMany: vi.fn(),
    update: vi.fn(),
  };
  const mail = { send: vi.fn() };
  const config = { get: () => 'https://slotly.example' };
  const service = new NotificationsService(
    { booking } as unknown as PrismaService,
    mail as unknown as MailService,
    config as unknown as ConfigService<Env, true>,
  );

  beforeEach(() => {
    vi.resetAllMocks();
    booking.updateMany.mockResolvedValue({ count: 1 });
    mail.send.mockResolvedValue(undefined);
  });

  describe('sendDueReminders', () => {
    it('looks for confirmed visits without a reminder in the next day', async () => {
      booking.findMany.mockResolvedValue([]);

      await service.sendDueReminders(NOW);

      expect(booking.findMany.mock.calls[0][0].where).toEqual({
        status: 'CONFIRMED',
        reminderSentAt: null,
        startsAt: {
          gt: NOW,
          lte: new Date(NOW.getTime() + REMINDER_LEAD_MS),
        },
      });
    });

    it('claims each booking before sending its email', async () => {
      booking.findMany.mockResolvedValue([emailData('a')]);

      const run = await service.sendDueReminders(NOW);

      expect(run).toEqual({ sent: 1, failed: 0 });
      expect(booking.updateMany).toHaveBeenCalledWith({
        where: { id: 'a', status: 'CONFIRMED', reminderSentAt: null },
        data: { reminderSentAt: NOW },
      });
      expect(booking.updateMany.mock.invocationCallOrder[0]).toBeLessThan(
        mail.send.mock.invocationCallOrder[0],
      );
      expect(mail.send.mock.calls[0][0].to).toBe('a@example.com');
    });

    it('skips a booking another run has already claimed', async () => {
      booking.findMany.mockResolvedValue([emailData('a')]);
      booking.updateMany.mockResolvedValue({ count: 0 });

      const run = await service.sendDueReminders(NOW);

      expect(run).toEqual({ sent: 0, failed: 0 });
      expect(mail.send).not.toHaveBeenCalled();
    });

    it('releases the claim when sending fails, so the next run retries', async () => {
      booking.findMany.mockResolvedValue([emailData('a'), emailData('b')]);
      mail.send.mockRejectedValueOnce(new Error('provider down'));

      const run = await service.sendDueReminders(NOW);

      expect(run).toEqual({ sent: 1, failed: 1 });
      expect(booking.update).toHaveBeenCalledWith({
        where: { id: 'a' },
        data: { reminderSentAt: null },
      });
    });
  });

  describe('bookingConfirmed', () => {
    it('does not throw when the mail provider fails', async () => {
      booking.findUniqueOrThrow.mockResolvedValue(emailData('a'));
      mail.send.mockRejectedValue(new Error('provider down'));

      await expect(service.bookingConfirmed('a')).resolves.toBeUndefined();
    });
  });
});
