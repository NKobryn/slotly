import type { Interval } from '../working-hours/intervals.js';
import {
  dayOfWeekOf,
  formatMinuteOfDay,
  type LocalDate,
  zonedToUtc,
} from './zoned-time.js';

/** Slots start every 15 minutes from the beginning of each working interval. */
export const SLOT_STEP_MINUTES = 15;
/** Clients can't book something that starts in less than an hour. */
export const MIN_NOTICE_MINUTES = 60;
/** How far ahead the calendar is open. */
export const MAX_DAYS_AHEAD = 60;

const MINUTE_MS = 60_000;

export interface BusyRange {
  startsAt: Date;
  endsAt: Date;
}

export interface FreeSlot {
  startsAt: Date;
  endsAt: Date;
  /** Local start time for the UI, e.g. "10:45". */
  time: string;
}

export interface FreeSlotsInput {
  date: LocalDate;
  timezone: string;
  /** The master's whole week; only the intervals of `date`'s weekday are used. */
  workingHours: readonly Interval[];
  /** Confirmed bookings that may touch this day. */
  busy: readonly BusyRange[];
  durationMinutes: number;
  now: Date;
}

/**
 * Pure function: everything it needs comes in as arguments, so it is easy to test
 * and the same rules are used to show slots and to check a new booking.
 */
export function computeFreeSlots(input: FreeSlotsInput): FreeSlot[] {
  const { date, timezone, busy, durationMinutes, now } = input;
  const weekday = dayOfWeekOf(date);
  const earliestStart = now.getTime() + MIN_NOTICE_MINUTES * MINUTE_MS;
  const slots: FreeSlot[] = [];

  const intervals = input.workingHours
    .filter((interval) => interval.dayOfWeek === weekday)
    .sort((a, b) => a.startMinute - b.startMinute);

  for (const interval of intervals) {
    for (
      let minute = interval.startMinute;
      minute + durationMinutes <= interval.endMinute;
      minute += SLOT_STEP_MINUTES
    ) {
      const startsAt = zonedToUtc(date, minute, timezone);
      if (!startsAt || startsAt.getTime() < earliestStart) {
        continue; // a skipped DST hour, or too soon
      }
      const endsAt = new Date(startsAt.getTime() + durationMinutes * MINUTE_MS);
      if (busy.some((range) => overlaps(range, startsAt, endsAt))) {
        continue;
      }
      slots.push({ startsAt, endsAt, time: formatMinuteOfDay(minute) });
    }
  }
  return slots;
}

/** Half-open ranges: a booking that ends at 10:00 doesn't block a slot at 10:00. */
function overlaps(range: BusyRange, startsAt: Date, endsAt: Date): boolean {
  return range.startsAt < endsAt && startsAt < range.endsAt;
}
