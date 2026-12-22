import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { NotificationsService } from '../notifications/notifications.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { SlotsService } from '../slots/slots.service.js';
import { BookingsService, isOverlapViolation } from './bookings.service.js';

const NOW = new Date('2026-12-18T10:00:00Z');
const BOOKING_ID = 'b7a8f0f2-3c4d-4e5f-8a9b-0c1d2e3f4a5b';
const client = { id: 'client-id', role: 'CLIENT' as const };
const master = { id: 'master-user-id', role: 'MASTER' as const };

describe('BookingsService', () => {
  const booking = {
    create: vi.fn(),
    findFirst: vi.fn(),
    updateMany: vi.fn(),
    findUniqueOrThrow: vi.fn(),
  };
  const user = { findUnique: vi.fn() };
  const prisma = { booking, user } as unknown as PrismaService;
  const slots = { findBookableService: vi.fn(), isValidStart: vi.fn() };
  const notifications = { bookingConfirmed: vi.fn() };
  const service = new BookingsService(
    prisma,
    slots as unknown as SlotsService,
    notifications as unknown as NotificationsService,
  );

  const bookable = {
    id: 'service-id',
    durationMinutes: 45,
    master: { id: 'master-id', timezone: 'Europe/Kyiv', workingHours: [] },
  };
  const dto = {
    serviceId: 'service-id',
    startsAt: new Date('2026-12-21T07:00:00Z'),
  };

  beforeEach(() => {
    vi.resetAllMocks();
    slots.findBookableService.mockResolvedValue(bookable);
    slots.isValidStart.mockReturnValue(true);
    booking.updateMany.mockResolvedValue({ count: 1 });
    booking.create.mockResolvedValue({ id: BOOKING_ID });
    user.findUnique.mockResolvedValue({ emailVerifiedAt: NOW });
  });

  describe('create', () => {
    it('ends the booking after the service duration', async () => {
      await service.create('client-id', dto, NOW);

      expect(booking.create.mock.calls[0][0].data).toMatchObject({
        masterId: 'master-id',
        endsAt: new Date('2026-12-21T07:45:00Z'),
      });
    });

    it('sends the confirmation after the booking is saved', async () => {
      await service.create('client-id', dto, NOW);

      expect(notifications.bookingConfirmed).toHaveBeenCalledWith(BOOKING_ID);
      expect(booking.create.mock.invocationCallOrder[0]).toBeLessThan(
        notifications.bookingConfirmed.mock.invocationCallOrder[0],
      );
    });

    it('owes a reminder for a visit more than a day ahead', async () => {
      await service.create('client-id', dto, NOW);

      expect(booking.create.mock.calls[0][0].data.reminderSentAt).toBeNull();
    });

    it('counts the confirmation as the reminder for a visit within a day', async () => {
      const soon = { ...dto, startsAt: new Date('2026-12-19T09:00:00Z') };

      await service.create('client-id', soon, NOW);

      expect(booking.create.mock.calls[0][0].data.reminderSentAt).toEqual(NOW);
    });

    it('refuses a client who has not confirmed their email', async () => {
      user.findUnique.mockResolvedValue({ emailVerifiedAt: null });

      await expect(service.create('client-id', dto, NOW)).rejects.toThrow(
        ForbiddenException,
      );
      expect(booking.create).not.toHaveBeenCalled();
    });

    it('returns 400 for a time that is not a slot', async () => {
      slots.isValidStart.mockReturnValue(false);

      await expect(service.create('client-id', dto, NOW)).rejects.toThrow(
        BadRequestException,
      );
      expect(booking.create).not.toHaveBeenCalled();
    });

    it('turns the database overlap error into 409', async () => {
      booking.create.mockRejectedValue(
        new Error(
          'conflicting key value violates exclusion constraint "bookings_no_overlap"',
        ),
      );

      await expect(service.create('client-id', dto, NOW)).rejects.toThrow(
        ConflictException,
      );
      expect(notifications.bookingConfirmed).not.toHaveBeenCalled();
    });
  });

  describe('cancel', () => {
    it("looks only at the client's own bookings", async () => {
      booking.findFirst.mockResolvedValue(null);

      await expect(service.cancel(client, BOOKING_ID, NOW)).rejects.toThrow(
        NotFoundException,
      );
      expect(booking.findFirst.mock.calls[0][0].where).toEqual({
        id: BOOKING_ID,
        clientId: 'client-id',
      });
    });

    it("looks at the master's bookings through the profile", async () => {
      booking.findFirst.mockResolvedValue(null);

      await expect(service.cancel(master, BOOKING_ID, NOW)).rejects.toThrow(
        NotFoundException,
      );
      expect(booking.findFirst.mock.calls[0][0].where).toEqual({
        id: BOOKING_ID,
        master: { userId: 'master-user-id' },
      });
    });

    it('returns 409 for a booking that has already started', async () => {
      booking.findFirst.mockResolvedValue({
        startsAt: new Date('2026-12-18T09:30:00Z'),
        endsAt: new Date('2026-12-18T10:30:00Z'),
      });

      await expect(service.cancel(client, BOOKING_ID, NOW)).rejects.toThrow(
        ConflictException,
      );
    });

    it('changes only a confirmed booking, atomically', async () => {
      booking.findFirst.mockResolvedValue({
        startsAt: new Date('2026-12-19T09:00:00Z'),
        endsAt: new Date('2026-12-19T10:00:00Z'),
      });
      booking.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.cancel(client, BOOKING_ID, NOW)).rejects.toThrow(
        'Only a confirmed booking can be changed',
      );
      expect(booking.updateMany.mock.calls[0][0].where).toEqual({
        id: BOOKING_ID,
        status: 'CONFIRMED',
      });
    });
  });

  describe('complete', () => {
    it('returns 409 before the booking ends', async () => {
      booking.findFirst.mockResolvedValue({
        startsAt: new Date('2026-12-18T09:30:00Z'),
        endsAt: new Date('2026-12-18T10:30:00Z'),
      });

      await expect(service.complete(master, BOOKING_ID, NOW)).rejects.toThrow(
        ConflictException,
      );
    });

    it('marks a finished booking as completed', async () => {
      booking.findFirst.mockResolvedValue({
        startsAt: new Date('2026-12-18T08:00:00Z'),
        endsAt: new Date('2026-12-18T09:00:00Z'),
      });

      await service.complete(master, BOOKING_ID, NOW);

      expect(booking.updateMany.mock.calls[0][0].data).toEqual({
        status: 'COMPLETED',
      });
    });
  });
});

describe('isOverlapViolation', () => {
  it('recognises the Postgres exclusion error code', () => {
    expect(isOverlapViolation(new Error('error code 23P01'))).toBe(true);
  });

  it('ignores other errors', () => {
    expect(isOverlapViolation(new Error('connection refused'))).toBe(false);
    expect(isOverlapViolation('23P01')).toBe(false);
  });
});
