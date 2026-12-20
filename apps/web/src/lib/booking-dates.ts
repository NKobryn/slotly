/** A calendar day in the master's time zone, e.g. "2026-12-21". */
export type LocalDate = string;

/** How many days the date picker shows at once. */
export const DAYS_IN_STRIP = 7;

/** The API takes bookings up to this many days ahead (see apps/api/src/slots/free-slots.ts). */
export const MAX_DAYS_AHEAD = 60;

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

/** "2026-12-21" is valid, "2026-02-30" and "21.12.2026" are not. */
export function isLocalDate(value: unknown): value is LocalDate {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/**
 * The calendar day of an instant in a time zone. At 23:30 in Kyiv it is
 * already the next day in UTC, so "today" depends on where the master works.
 */
export function localDateIn(timezone: string, instant: Date): LocalDate {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant);
  const part = (type: string) => parts.find((p) => p.type === type)?.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

// Calendar arithmetic is done at UTC midnight, where every day is 24 hours
// long; daylight saving time can't shift the result.
const utcMidnight = (date: LocalDate) => Date.parse(`${date}T00:00:00Z`);

export function addDays(date: LocalDate, days: number): LocalDate {
  return new Date(utcMidnight(date) + days * DAY_MS).toISOString().slice(0, 10);
}

export function daysBetween(from: LocalDate, to: LocalDate): number {
  return Math.round((utcMidnight(to) - utcMidnight(from)) / DAY_MS);
}

/** 0 is Sunday, as in the API's working hours. */
export function dayOfWeekOf(date: LocalDate): number {
  return new Date(utcMidnight(date)).getUTCDay();
}

/** Keeps a date between `min` and `max` (ISO dates compare as strings). */
export function clampDate(
  date: LocalDate,
  min: LocalDate,
  max: LocalDate,
): LocalDate {
  return date < min ? min : date > max ? max : date;
}

export interface DateStrip {
  days: LocalDate[];
  /** First day of the previous strip, if there is one. */
  previous?: LocalDate;
  /** First day of the next strip, if there is one. */
  next?: LocalDate;
}

/**
 * The strip of days that contains `selected`. Strips are counted from today,
 * so paging back and forth always shows the same groups of days.
 */
export function dateStrip(
  selected: LocalDate,
  today: LocalDate,
  size = DAYS_IN_STRIP,
  maxDaysAhead = MAX_DAYS_AHEAD,
): DateStrip {
  const last = addDays(today, maxDaysAhead);
  const offset =
    Math.floor(daysBetween(today, clampDate(selected, today, last)) / size) *
    size;
  const start = addDays(today, offset);

  const days = Array.from({ length: size }, (_, i) => addDays(start, i)).filter(
    (day) => day <= last,
  );

  return {
    days,
    previous: offset > 0 ? addDays(start, -size) : undefined,
    next: days[days.length - 1] < last ? addDays(start, size) : undefined,
  };
}

// The dates below are calendar days, not instants, so they are formatted in
// UTC: the same day everywhere, whatever the server's time zone is.
const chipFormat = {
  weekday: new Intl.DateTimeFormat('uk-UA', {
    weekday: 'short',
    timeZone: 'UTC',
  }),
  month: new Intl.DateTimeFormat('uk-UA', { month: 'short', timeZone: 'UTC' }),
};

/** "2026-12-21" -> { weekday: "пн", day: "21", month: "груд." } */
export function formatDayChip(date: LocalDate) {
  const instant = new Date(utcMidnight(date));
  return {
    weekday: chipFormat.weekday.format(instant),
    day: String(instant.getUTCDate()),
    month: chipFormat.month.format(instant),
  };
}

const longDateFormat = new Intl.DateTimeFormat('uk-UA', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

/** "2026-12-21" -> "понеділок, 21 грудня" */
export function formatLongDate(date: LocalDate): string {
  return longDateFormat.format(new Date(utcMidnight(date)));
}

/** An instant as wall-clock time in a time zone: "10:00". */
export function formatTimeIn(timezone: string, instant: Date | string): string {
  return new Intl.DateTimeFormat('uk-UA', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(instant));
}

/** "понеділок, 21 грудня, 10:00" in the given time zone. */
export function formatDateTimeIn(
  timezone: string,
  instant: Date | string,
): string {
  const date = new Date(instant);
  return `${formatLongDate(localDateIn(timezone, date))}, ${formatTimeIn(timezone, date)}`;
}

/**
 * The first day from `from` on which the master works, looking at most
 * `withinDays` ahead; `from` itself if none is found.
 */
export function firstWorkingDay(
  from: LocalDate,
  workingDays: ReadonlySet<number>,
  withinDays = DAYS_IN_STRIP,
): LocalDate {
  for (let i = 0; i < withinDays; i++) {
    const day = addDays(from, i);
    if (workingDays.has(dayOfWeekOf(day))) {
      return day;
    }
  }
  return from;
}
