import { addDays, type LocalDate, localDateIn } from './booking-dates';
import type { Booking } from './types';

/** Same limit as the API (MAX_PRICE_CENTS): 100 000 in the main currency unit. */
export const MAX_PRICE_CENTS = 10_000_000;

/**
 * "400", "400,50", "1 200.5" -> cents. Undefined for anything that is not a
 * price: the form shows an error instead of sending a guess to the API.
 */
export function parsePrice(text: string): number | undefined {
  const normalized = text.replace(/[\s\u00a0]/g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return undefined;
  }
  // Whole units and kopecks are read separately: 0.29 * 100 is 28.999... in JS.
  const [units, fraction = ''] = normalized.split('.');
  const cents = Number(units) * 100 + Number(fraction.padEnd(2, '0'));
  return cents <= MAX_PRICE_CENTS ? cents : undefined;
}

/** 40000 -> "400", 40050 -> "400,50": what a person would type. */
export function priceInputValue(cents: number): string {
  const units = Math.floor(cents / 100);
  const rest = cents % 100;
  return rest === 0
    ? String(units)
    : `${units},${String(rest).padStart(2, '0')}`;
}

const STANDARD_DURATIONS = [15, 20, 30, 45, 60, 75, 90, 120, 150, 180, 240];

/** Durations for the select; a custom one already saved stays selectable. */
export function durationOptions(current?: number): number[] {
  if (current === undefined || STANDARD_DURATIONS.includes(current)) {
    return STANDARD_DURATIONS;
  }
  return [...STANDARD_DURATIONS, current].sort((a, b) => a - b);
}

export interface DayGroup {
  date: LocalDate;
  bookings: Booking[];
}

/** Bookings in time order, split by calendar day in the master's time zone. */
export function groupByDay(bookings: Booking[], timezone: string): DayGroup[] {
  const groups: DayGroup[] = [];
  for (const booking of bookings) {
    const date = localDateIn(timezone, new Date(booking.startsAt));
    const last = groups.at(-1);
    if (last?.date === date) {
      last.bookings.push(booking);
    } else {
      groups.push({ date, bookings: [booking] });
    }
  }
  return groups;
}

export interface WeekSummary {
  today: number;
  week: number;
  /** Expected income for the next 7 days, per currency (cents). */
  income: Record<string, number>;
}

/** Counts only confirmed visits: cancelled ones bring neither people nor money. */
export function summarizeWeek(
  bookings: Booking[],
  timezone: string,
  now: Date,
): WeekSummary {
  const today = localDateIn(timezone, now);
  const weekEnd = addDays(today, 7);
  const summary: WeekSummary = { today: 0, week: 0, income: {} };

  for (const booking of bookings) {
    if (booking.status !== 'CONFIRMED') {
      continue;
    }
    const date = localDateIn(timezone, new Date(booking.startsAt));
    if (date === today) {
      summary.today += 1;
    }
    if (date >= today && date < weekEnd) {
      summary.week += 1;
      const { currency, priceCents } = booking.service;
      summary.income[currency] = (summary.income[currency] ?? 0) + priceCents;
    }
  }
  return summary;
}

/** Same rule as the API: a confirmed visit can be marked done once it is over. */
export function canComplete(
  booking: Pick<Booking, 'status' | 'endsAt'>,
  now: Date,
): boolean {
  return (
    booking.status === 'CONFIRMED' &&
    Date.parse(booking.endsAt) <= now.getTime()
  );
}
