import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import {
  NotificationsService,
  REMINDER_LEAD_MS,
} from '../notifications/notifications.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SlotsService } from '../slots/slots.service.js';
import type { AuthUser } from '../auth/auth.types.js';
import type {
  CreateBookingDto,
  ListBookingsQuery,
} from './bookings.schemas.js';

const MINUTE_MS = 60_000;
const LIST_LIMIT = 100;

/** One shape for both sides: the client sees the master, the master sees the client. */
const bookingSelect = {
  id: true,
  startsAt: true,
  endsAt: true,
  status: true,
  note: true,
  cancelledAt: true,
  createdAt: true,
  service: {
    select: {
      id: true,
      name: true,
      durationMinutes: true,
      priceCents: true,
      currency: true,
    },
  },
  master: {
    select: { slug: true, displayName: true, timezone: true },
  },
  client: { select: { name: true, phone: true } },
} satisfies Prisma.BookingSelect;

export type BookingView = Prisma.BookingGetPayload<{
  select: typeof bookingSelect;
}>;

@Injectable()
export class BookingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly slots: SlotsService,
    private readonly notifications: NotificationsService,
  ) {}

  async create(
    clientId: string,
    dto: CreateBookingDto,
    now = new Date(),
  ): Promise<BookingView> {
    // A confirmed address: the master can reach the client, and nobody can
    // fill a master's day with bookings from made-up emails.
    const client = await this.prisma.user.findUnique({
      where: { id: clientId },
      select: { emailVerifiedAt: true },
    });
    if (!client?.emailVerifiedAt) {
      throw new ForbiddenException('Confirm your email before booking');
    }

    const service = await this.slots.findBookableService(dto.serviceId);

    // Working hours, the 15-minute grid, the notice period and the 60-day limit.
    if (!this.slots.isValidStart(service, dto.startsAt, now)) {
      throw new BadRequestException('This time is not available for booking');
    }

    let booking: BookingView;
    try {
      booking = await this.prisma.booking.create({
        data: {
          clientId,
          masterId: service.master.id,
          serviceId: service.id,
          startsAt: dto.startsAt,
          endsAt: new Date(
            dto.startsAt.getTime() + service.durationMinutes * MINUTE_MS,
          ),
          note: dto.note,
          // Booked less than a day ahead: the confirmation sent right now
          // already does the job of the reminder.
          reminderSentAt:
            dto.startsAt.getTime() - now.getTime() < REMINDER_LEAD_MS
              ? now
              : null,
        },
        select: bookingSelect,
      });
    } catch (error) {
      // The exclusion constraint in the database is the real guard against double
      // booking: two clients can pick the same free slot at the same moment.
      if (isOverlapViolation(error)) {
        throw new ConflictException('This time has just been booked');
      }
      throw error;
    }

    // After the booking is saved, never instead of it: the email can't fail it.
    await this.notifications.bookingConfirmed(booking.id);
    return booking;
  }

  /** Upcoming ones soonest first, past ones latest first. */
  listMine(user: AuthUser, query: ListBookingsQuery, now = new Date()) {
    const upcoming = query.when === 'upcoming';
    return this.prisma.booking.findMany({
      where: {
        ...ownerFilter(user),
        endsAt: upcoming ? { gt: now } : { lte: now },
      },
      orderBy: { startsAt: upcoming ? 'asc' : 'desc' },
      take: LIST_LIMIT,
      select: bookingSelect,
    });
  }

  /** Either side can cancel a confirmed booking that hasn't started yet. */
  async cancel(
    user: AuthUser,
    bookingId: string,
    now = new Date(),
  ): Promise<BookingView> {
    const booking = await this.findOwned(user, bookingId);
    if (booking.startsAt <= now) {
      throw new ConflictException(
        'A booking that has started cannot be cancelled',
      );
    }
    return this.changeStatus(bookingId, {
      status: 'CANCELLED',
      cancelledAt: now,
    });
  }

  /** The master marks a visit as done once it is over. */
  async complete(
    user: AuthUser,
    bookingId: string,
    now = new Date(),
  ): Promise<BookingView> {
    const booking = await this.findOwned(user, bookingId);
    if (booking.endsAt > now) {
      throw new ConflictException('A booking can be completed after it ends');
    }
    return this.changeStatus(bookingId, { status: 'COMPLETED' });
  }

  /**
   * Updates only a still confirmed booking, in one statement: if two requests
   * cancel and complete at the same time, exactly one of them wins.
   */
  private async changeStatus(
    bookingId: string,
    data: Prisma.BookingUpdateManyMutationInput,
  ): Promise<BookingView> {
    const { count } = await this.prisma.booking.updateMany({
      where: { id: bookingId, status: 'CONFIRMED' },
      data,
    });
    if (count === 0) {
      throw new ConflictException('Only a confirmed booking can be changed');
    }
    return this.prisma.booking.findUniqueOrThrow({
      where: { id: bookingId },
      select: bookingSelect,
    });
  }

  /** Someone else's booking gets the same 404 as a missing one. */
  private async findOwned(user: AuthUser, bookingId: string) {
    const booking = await this.prisma.booking.findFirst({
      where: { id: bookingId, ...ownerFilter(user) },
      select: { startsAt: true, endsAt: true },
    });
    if (!booking) {
      throw new NotFoundException('Booking not found');
    }
    return booking;
  }
}

function ownerFilter(user: AuthUser): Prisma.BookingWhereInput {
  return user.role === 'MASTER'
    ? { master: { userId: user.id } }
    : { clientId: user.id };
}

/** Postgres error 23P01 (exclusion_violation) from the bookings_no_overlap constraint. */
export function isOverlapViolation(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  const details = `${error.message} ${JSON.stringify(error)}`;
  return details.includes('23P01') || details.includes('bookings_no_overlap');
}
