import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Interval } from '../working-hours/intervals.js';
import {
  computeFreeSlots,
  type FreeSlot,
  MAX_DAYS_AHEAD,
} from './free-slots.js';
import { addDays, type LocalDate, utcToZoned } from './zoned-time.js';

const HOUR_MS = 60 * 60_000;

export interface BookableService {
  id: string;
  durationMinutes: number;
  master: { id: string; timezone: string; workingHours: Interval[] };
}

export interface DaySlots {
  date: LocalDate;
  timezone: string;
  serviceId: string;
  durationMinutes: number;
  slots: { startsAt: string; endsAt: string; time: string }[];
}

@Injectable()
export class SlotsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Free slots of one day for the public page: GET /masters/:slug/slots. */
  async getDaySlots(
    slug: string,
    serviceId: string,
    date: LocalDate,
    now = new Date(),
  ): Promise<DaySlots> {
    const service = await this.findBookableService(serviceId, {
      slug: slug.toLowerCase(),
    });
    const { timezone } = service.master;

    const today = utcToZoned(now, timezone).date;
    if (date < today || date > addDays(today, MAX_DAYS_AHEAD)) {
      throw new BadRequestException(
        `Choose a date from today to ${MAX_DAYS_AHEAD} days ahead`,
      );
    }

    const slots = await this.computeForDay(service, date, now);
    return {
      date,
      timezone,
      serviceId: service.id,
      durationMinutes: service.durationMinutes,
      slots: slots.map((slot) => ({
        startsAt: slot.startsAt.toISOString(),
        endsAt: slot.endsAt.toISOString(),
        time: slot.time,
      })),
    };
  }

  /**
   * An active service with everything needed to build slots.
   * `masterWhere` narrows it to one master (e.g. by slug); 404 otherwise.
   */
  async findBookableService(
    serviceId: string,
    masterWhere: { slug?: string } = {},
  ): Promise<BookableService> {
    const service = await this.prisma.service.findFirst({
      where: { id: serviceId, isActive: true, master: masterWhere },
      select: {
        id: true,
        durationMinutes: true,
        master: {
          select: {
            id: true,
            timezone: true,
            workingHours: {
              select: { dayOfWeek: true, startMinute: true, endMinute: true },
            },
          },
        },
      },
    });
    if (!service) {
      throw new NotFoundException('Service not found');
    }
    return service;
  }

  /**
   * Is `startsAt` one of the slots of its day, ignoring other bookings?
   * Busy time is checked by the database itself when the booking is saved.
   */
  isValidStart(service: BookableService, startsAt: Date, now: Date): boolean {
    const { date } = utcToZoned(startsAt, service.master.timezone);
    const today = utcToZoned(now, service.master.timezone).date;
    if (date > addDays(today, MAX_DAYS_AHEAD)) {
      return false;
    }
    return computeFreeSlots({
      date,
      timezone: service.master.timezone,
      workingHours: service.master.workingHours,
      busy: [],
      durationMinutes: service.durationMinutes,
      now,
    }).some((slot) => slot.startsAt.getTime() === startsAt.getTime());
  }

  private async computeForDay(
    service: BookableService,
    date: LocalDate,
    now: Date,
  ): Promise<FreeSlot[]> {
    const { timezone } = service.master;
    // Every time zone is within UTC-12..UTC+14, so this window surely covers
    // the whole local day without converting midnight (which DST can skip).
    const windowStart = Date.parse(`${date}T00:00:00Z`) - 14 * HOUR_MS;
    const windowEnd =
      Date.parse(`${addDays(date, 1)}T00:00:00Z`) + 14 * HOUR_MS;

    const busy = await this.prisma.booking.findMany({
      where: {
        masterId: service.master.id,
        status: 'CONFIRMED',
        startsAt: { lt: new Date(windowEnd) },
        endsAt: { gt: new Date(windowStart) },
      },
      select: { startsAt: true, endsAt: true },
    });

    return computeFreeSlots({
      date,
      timezone,
      workingHours: service.master.workingHours,
      busy,
      durationMinutes: service.durationMinutes,
      now,
    });
  }
}
