import { formatMinutes, WEEK } from './format';
import type { WorkingInterval } from './types';

/** "HH:MM", as an <input type="time"> gives it. */
export interface TimeRange {
  start: string;
  end: string;
}

export interface DayDraft {
  dayOfWeek: number;
  label: string;
  working: boolean;
  ranges: TimeRange[];
}

export const DEFAULT_RANGE: TimeRange = { start: '09:00', end: '18:00' };

const MINUTES_IN_DAY = 24 * 60;
/** Same grid as the API: working hours and service durations line up. */
const MINUTE_STEP = 5;

/** A time input can't show 24:00, so midnight at the end of a day is "00:00". */
const toInputTime = (minute: number) =>
  minute === MINUTES_IN_DAY ? '00:00' : formatMinutes(minute);

/** The API's flat list -> one row per weekday, Monday first. */
export function toWeekDraft(intervals: WorkingInterval[]): DayDraft[] {
  return WEEK.map(({ dayOfWeek, label }) => {
    const ranges = intervals
      .filter((interval) => interval.dayOfWeek === dayOfWeek)
      .sort((a, b) => a.startMinute - b.startMinute)
      .map((interval) => ({
        start: toInputTime(interval.startMinute),
        end: toInputTime(interval.endMinute),
      }));
    return {
      dayOfWeek,
      label,
      working: ranges.length > 0,
      ranges: ranges.length > 0 ? ranges : [{ ...DEFAULT_RANGE }],
    };
  });
}

/** "09:30" -> 570; undefined for anything else. */
export function parseTime(value: string): number | undefined {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) {
    return undefined;
  }
  const [hours, minutes] = [Number(match[1]), Number(match[2])];
  return hours < 24 && minutes < 60 ? hours * 60 + minutes : undefined;
}

export interface WeekResult {
  intervals: WorkingInterval[];
  /** A message per weekday that needs fixing, keyed by dayOfWeek. */
  errors: Record<number, string>;
}

/**
 * The editor rows -> the API's flat list, with the same checks as the API,
 * so a mistake is shown next to its day before anything is sent.
 */
export function fromWeekDraft(days: DayDraft[]): WeekResult {
  const result: WeekResult = { intervals: [], errors: {} };

  for (const day of days) {
    if (!day.working) {
      continue;
    }
    const parsed: WorkingInterval[] = [];
    for (const range of day.ranges) {
      const startMinute = parseTime(range.start);
      let endMinute = parseTime(range.end);
      // "until 00:00" means until the end of the day.
      if (endMinute === 0) {
        endMinute = MINUTES_IN_DAY;
      }
      if (startMinute === undefined || endMinute === undefined) {
        result.errors[day.dayOfWeek] = 'Вкажіть час початку і кінця';
        break;
      }
      if (startMinute % MINUTE_STEP || endMinute % MINUTE_STEP) {
        result.errors[day.dayOfWeek] = 'Час має бути кратний 5 хвилинам';
        break;
      }
      if (startMinute >= endMinute) {
        result.errors[day.dayOfWeek] =
          `${range.start}-${range.end}: початок має бути раніше за кінець`;
        break;
      }
      parsed.push({ dayOfWeek: day.dayOfWeek, startMinute, endMinute });
    }
    if (result.errors[day.dayOfWeek]) {
      continue;
    }

    // Sorted, then only neighbours can overlap: O(n log n), as in the API.
    parsed.sort((a, b) => a.startMinute - b.startMinute);
    const overlap = parsed.findIndex(
      (interval, i) => i > 0 && interval.startMinute < parsed[i - 1].endMinute,
    );
    if (overlap > 0) {
      const [a, b] = [parsed[overlap - 1], parsed[overlap]];
      result.errors[day.dayOfWeek] =
        `Проміжки ${toInputTime(a.startMinute)}-${toInputTime(a.endMinute)} і ${toInputTime(b.startMinute)}-${toInputTime(b.endMinute)} перетинаються`;
      continue;
    }
    result.intervals.push(...parsed);
  }
  return result;
}

/** "Copy Monday to all weekdays": the most common schedule in one click. */
export function copyToWeekdays(days: DayDraft[], from: number): DayDraft[] {
  const source = days.find((day) => day.dayOfWeek === from);
  if (!source) {
    return days;
  }
  return days.map((day) =>
    day.dayOfWeek >= 1 && day.dayOfWeek <= 5 && day.dayOfWeek !== from
      ? {
          ...day,
          working: source.working,
          ranges: source.ranges.map((range) => ({ ...range })),
        }
      : day,
  );
}
