import { describe, expect, it } from 'vitest';
import {
  addDays,
  dateStrip,
  dayOfWeekOf,
  daysBetween,
  formatDateTimeIn,
  formatDayChip,
  formatLongDate,
  firstWorkingDay,
  formatTimeIn,
  isLocalDate,
  localDateIn,
} from './booking-dates';

const KYIV = 'Europe/Kyiv';

describe('isLocalDate', () => {
  it('accepts real calendar days', () => {
    expect(isLocalDate('2026-12-21')).toBe(true);
    expect(isLocalDate('2028-02-29')).toBe(true);
  });

  it('rejects days that do not exist and other formats', () => {
    expect(isLocalDate('2026-02-30')).toBe(false);
    expect(isLocalDate('2026-13-01')).toBe(false);
    expect(isLocalDate('21.12.2026')).toBe(false);
    expect(isLocalDate('2026-12-21T10:00')).toBe(false);
    expect(isLocalDate(undefined)).toBe(false);
  });
});

describe('localDateIn', () => {
  it('uses the calendar of the given time zone', () => {
    // 22:30 UTC is already 00:30 the next day in Kyiv (UTC+2 in winter).
    const instant = new Date('2026-12-20T22:30:00Z');
    expect(localDateIn('UTC', instant)).toBe('2026-12-20');
    expect(localDateIn(KYIV, instant)).toBe('2026-12-21');
  });
});

describe('calendar arithmetic', () => {
  it('crosses months and years', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
  });

  it('is not shifted by daylight saving time', () => {
    // Kyiv moves clocks forward on 29 March 2026; the day is still one day.
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2);
  });

  it('numbers weekdays like the API, Sunday is 0', () => {
    expect(dayOfWeekOf('2026-12-20')).toBe(0);
    expect(dayOfWeekOf('2026-12-21')).toBe(1);
  });
});

describe('firstWorkingDay', () => {
  // 2026-12-20 is a Sunday.
  it('skips days off', () => {
    expect(firstWorkingDay('2026-12-20', new Set([1, 2, 3, 4, 5]))).toBe(
      '2026-12-21',
    );
  });

  it('keeps the day if the master works then', () => {
    expect(firstWorkingDay('2026-12-20', new Set([0]))).toBe('2026-12-20');
  });

  it('falls back to the start when there are no working days', () => {
    expect(firstWorkingDay('2026-12-20', new Set())).toBe('2026-12-20');
  });
});

describe('dateStrip', () => {
  const today = '2026-12-20';

  it('starts at today, with no way back', () => {
    const strip = dateStrip(today, today);
    expect(strip.days).toEqual([
      '2026-12-20',
      '2026-12-21',
      '2026-12-22',
      '2026-12-23',
      '2026-12-24',
      '2026-12-25',
      '2026-12-26',
    ]);
    expect(strip.previous).toBeUndefined();
    expect(strip.next).toBe('2026-12-27');
  });

  it('shows the strip that contains the selected day', () => {
    const strip = dateStrip('2026-12-29', today);
    expect(strip.days[0]).toBe('2026-12-27');
    expect(strip.days).toContain('2026-12-29');
    expect(strip.previous).toBe('2026-12-20');
  });

  it('ends at the last bookable day', () => {
    const last = addDays(today, 60);
    const strip = dateStrip(last, today);
    expect(strip.days[strip.days.length - 1]).toBe(last);
    expect(strip.days.length).toBeLessThanOrEqual(7);
    expect(strip.next).toBeUndefined();
  });

  it('treats days out of range as the nearest allowed one', () => {
    expect(dateStrip('2020-01-01', today).days[0]).toBe(today);
    expect(dateStrip('2030-01-01', today).next).toBeUndefined();
  });
});

describe('formatting', () => {
  it('formats a day chip in Ukrainian', () => {
    expect(formatDayChip('2026-12-21')).toEqual({
      weekday: 'пн',
      day: '21',
      month: 'груд.',
    });
  });

  it('formats a long date', () => {
    expect(formatLongDate('2026-12-21')).toBe('понеділок, 21 грудня');
  });

  it('shows time in the master time zone, not the server one', () => {
    expect(formatTimeIn(KYIV, '2026-12-21T08:00:00.000Z')).toBe('10:00');
    expect(formatTimeIn(KYIV, '2026-07-21T08:00:00.000Z')).toBe('11:00');
    expect(formatDateTimeIn(KYIV, '2026-12-21T22:30:00.000Z')).toBe(
      'вівторок, 22 грудня, 00:30',
    );
  });
});
