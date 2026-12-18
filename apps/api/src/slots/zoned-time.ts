/**
 * Time zone helpers built on Intl, without a date library.
 *
 * Masters keep their schedule in local time ("Monday 09:00 in Europe/Kyiv"),
 * bookings are stored as UTC instants. These functions convert between the two,
 * including the days when clocks move for daylight saving time.
 */

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

/** A calendar date as written in the master's time zone: "2026-12-21". */
export type LocalDate = string;

export interface ZonedTime {
  date: LocalDate;
  /** Minutes since local midnight, 0-1439. */
  minuteOfDay: number;
  /** 0 = Sunday ... 6 = Saturday */
  dayOfWeek: number;
}

const LOCAL_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Strict check: "2026-02-30" is not a date. */
export function isValidLocalDate(date: string): boolean {
  const match = LOCAL_DATE_PATTERN.exec(date);
  if (!match) {
    return false;
  }
  const [year, month, day] = match.slice(1).map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day));
  return (
    utc.getUTCFullYear() === year &&
    utc.getUTCMonth() === month - 1 &&
    utc.getUTCDate() === day
  );
}

function localDateToUtcMidnight(date: LocalDate): number {
  const [year, month, day] = date.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

function formatUtcDate(utcMs: number): LocalDate {
  return new Date(utcMs).toISOString().slice(0, 10);
}

export function addDays(date: LocalDate, days: number): LocalDate {
  return formatUtcDate(localDateToUtcMidnight(date) + days * DAY_MS);
}

export function dayOfWeekOf(date: LocalDate): number {
  return new Date(localDateToUtcMidnight(date)).getUTCDay();
}

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timezone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timezone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
    formatters.set(timezone, formatter);
  }
  return formatter;
}

/** Where a UTC instant falls on the wall clock of the given time zone. */
export function utcToZoned(instant: Date, timezone: string): ZonedTime {
  const parts = Object.fromEntries(
    formatterFor(timezone)
      .formatToParts(instant)
      .map((part) => [part.type, part.value]),
  );
  const date = `${parts.year}-${parts.month}-${parts.day}`;
  return {
    date,
    minuteOfDay: Number(parts.hour) * 60 + Number(parts.minute),
    dayOfWeek: dayOfWeekOf(date),
  };
}

/** How far the time zone is ahead of UTC at this instant, in minutes (Kyiv: 120 or 180). */
function offsetMinutes(utcMs: number, timezone: string): number {
  const zoned = utcToZoned(new Date(utcMs), timezone);
  const wallClockAsUtc =
    localDateToUtcMidnight(zoned.date) + zoned.minuteOfDay * MINUTE_MS;
  const utcRoundedToMinute = Math.floor(utcMs / MINUTE_MS) * MINUTE_MS;
  return (wallClockAsUtc - utcRoundedToMinute) / MINUTE_MS;
}

/**
 * The UTC instant of a wall-clock time in the given time zone, or null when that
 * time doesn't exist (the hour skipped when clocks move forward in spring).
 * When clocks move back in autumn and a time happens twice, the first one is used.
 */
export function zonedToUtc(
  date: LocalDate,
  minuteOfDay: number,
  timezone: string,
): Date | null {
  const wallClockAsUtc = localDateToUtcMidnight(date) + minuteOfDay * MINUTE_MS;

  // The offset depends on the instant we are looking for, so try the offsets
  // around it and keep the earliest candidate that shows the right wall clock.
  const candidates = [-DAY_MS / 2, 0, DAY_MS / 2]
    .map(
      (shift) =>
        wallClockAsUtc -
        offsetMinutes(wallClockAsUtc + shift, timezone) * MINUTE_MS,
    )
    .sort((a, b) => a - b);

  for (const candidate of candidates) {
    const zoned = utcToZoned(new Date(candidate), timezone);
    if (zoned.date === date && zoned.minuteOfDay === minuteOfDay) {
      return new Date(candidate);
    }
  }
  return null;
}

/** "HH:MM" for a minute of the day: 545 -> "09:05". */
export function formatMinuteOfDay(minute: number): string {
  const hours = String(Math.floor(minute / 60)).padStart(2, '0');
  const minutes = String(minute % 60).padStart(2, '0');
  return `${hours}:${minutes}`;
}
