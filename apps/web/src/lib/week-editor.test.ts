import { describe, expect, it } from 'vitest';
import {
  copyToWeekdays,
  type DayDraft,
  fromWeekDraft,
  parseTime,
  toWeekDraft,
} from './week-editor';

const day = (
  dayOfWeek: number,
  ranges: [string, string][],
  working = true,
): DayDraft => ({
  dayOfWeek,
  label: String(dayOfWeek),
  working,
  ranges: ranges.map(([start, end]) => ({ start, end })),
});

describe('toWeekDraft', () => {
  it('starts on Monday and turns off days without hours', () => {
    const week = toWeekDraft([
      { dayOfWeek: 1, startMinute: 840, endMinute: 1080 },
      { dayOfWeek: 1, startMinute: 540, endMinute: 780 },
    ]);
    expect(week).toHaveLength(7);
    expect(week[0]).toMatchObject({
      dayOfWeek: 1,
      working: true,
      ranges: [
        { start: '09:00', end: '13:00' },
        { start: '14:00', end: '18:00' },
      ],
    });
    expect(week[6]).toMatchObject({ dayOfWeek: 0, working: false });
  });

  it('shows the end of the day as 00:00', () => {
    const [monday] = toWeekDraft([
      { dayOfWeek: 1, startMinute: 1200, endMinute: 1440 },
    ]);
    expect(monday.ranges).toEqual([{ start: '20:00', end: '00:00' }]);
  });
});

describe('parseTime', () => {
  it('reads HH:MM', () => {
    expect(parseTime('09:30')).toBe(570);
  });

  it.each(['', '9:30', '24:00', '12:60'])('rejects %s', (value) => {
    expect(parseTime(value)).toBeUndefined();
  });
});

describe('fromWeekDraft', () => {
  it('turns the editor rows into the API list, skipping days off', () => {
    const { intervals, errors } = fromWeekDraft([
      day(1, [
        ['14:00', '18:00'],
        ['09:00', '13:00'],
      ]),
      day(2, [['09:00', '18:00']], false),
    ]);
    expect(errors).toEqual({});
    expect(intervals).toEqual([
      { dayOfWeek: 1, startMinute: 540, endMinute: 780 },
      { dayOfWeek: 1, startMinute: 840, endMinute: 1080 },
    ]);
  });

  it('reads "until 00:00" as the end of the day', () => {
    const { intervals } = fromWeekDraft([day(5, [['20:00', '00:00']])]);
    expect(intervals).toEqual([
      { dayOfWeek: 5, startMinute: 1200, endMinute: 1440 },
    ]);
  });

  it('allows ranges that only touch', () => {
    const { errors } = fromWeekDraft([
      day(1, [
        ['09:00', '13:00'],
        ['13:00', '18:00'],
      ]),
    ]);
    expect(errors).toEqual({});
  });

  it('reports overlapping ranges for their day only', () => {
    const { intervals, errors } = fromWeekDraft([
      day(1, [
        ['09:00', '13:00'],
        ['12:00', '18:00'],
      ]),
      day(2, [['10:00', '16:00']]),
    ]);
    expect(errors[1]).toBe('Проміжки 09:00-13:00 і 12:00-18:00 перетинаються');
    expect(intervals.map((i) => i.dayOfWeek)).toEqual([2]);
  });

  it.each([
    [['18:00', '09:00'], 'початок має бути раніше'],
    [['09:00', ''], 'Вкажіть час'],
    [['09:03', '18:00'], 'кратний 5'],
  ] as [[string, string], string][])('rejects %j', (range, message) => {
    expect(fromWeekDraft([day(3, [range])]).errors[3]).toContain(message);
  });
});

describe('copyToWeekdays', () => {
  it('copies Monday to Tuesday-Friday and leaves the weekend alone', () => {
    const week = toWeekDraft([
      { dayOfWeek: 1, startMinute: 600, endMinute: 1140 },
      { dayOfWeek: 6, startMinute: 600, endMinute: 900 },
    ]);
    const copied = copyToWeekdays(week, 1);
    const byDay = Object.fromEntries(copied.map((d) => [d.dayOfWeek, d]));

    for (const weekday of [2, 3, 4, 5]) {
      expect(byDay[weekday]).toMatchObject({
        working: true,
        ranges: [{ start: '10:00', end: '19:00' }],
      });
    }
    expect(byDay[6].ranges).toEqual([{ start: '10:00', end: '15:00' }]);
    expect(byDay[0].working).toBe(false);
    // A copy, not the same objects: editing Tuesday must not change Monday.
    expect(byDay[2].ranges[0]).not.toBe(byDay[1].ranges[0]);
  });
});
