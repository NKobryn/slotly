import {
  addDays,
  dayOfWeekOf,
  isValidLocalDate,
  utcToZoned,
  zonedToUtc,
} from './zoned-time.js';

const KYIV = 'Europe/Kyiv';

describe('isValidLocalDate', () => {
  it.each([
    ['2026-12-21', true],
    ['2028-02-29', true],
    ['2026-02-29', false],
    ['2026-13-01', false],
    ['21.12.2026', false],
    ['2026-12-1', false],
  ])('%s -> %s', (date, expected) => {
    expect(isValidLocalDate(date)).toBe(expected);
  });
});

describe('addDays and dayOfWeekOf', () => {
  it('moves across months and years', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
  });

  it('knows the weekday', () => {
    // 21 December 2026 is a Monday
    expect(dayOfWeekOf('2026-12-21')).toBe(1);
  });
});

describe('zonedToUtc', () => {
  it('converts winter time in Kyiv (UTC+2)', () => {
    expect(zonedToUtc('2026-12-21', 9 * 60, KYIV)?.toISOString()).toBe(
      '2026-12-21T07:00:00.000Z',
    );
  });

  it('converts summer time in Kyiv (UTC+3)', () => {
    expect(zonedToUtc('2026-07-15', 9 * 60, KYIV)?.toISOString()).toBe(
      '2026-07-15T06:00:00.000Z',
    );
  });

  it('handles the day clocks move forward: 03:00-04:00 does not exist', () => {
    // 29 March 2026, 03:00 local time jumps to 04:00
    expect(zonedToUtc('2026-03-29', 2 * 60, KYIV)?.toISOString()).toBe(
      '2026-03-29T00:00:00.000Z',
    );
    expect(zonedToUtc('2026-03-29', 3 * 60 + 30, KYIV)).toBeNull();
    expect(zonedToUtc('2026-03-29', 4 * 60, KYIV)?.toISOString()).toBe(
      '2026-03-29T01:00:00.000Z',
    );
  });

  it('uses the first of two equal times on the day clocks move back', () => {
    // 25 October 2026, 04:00 local time goes back to 03:00, so 03:30 happens twice
    expect(zonedToUtc('2026-10-25', 3 * 60 + 30, KYIV)?.toISOString()).toBe(
      '2026-10-25T00:30:00.000Z',
    );
  });

  it('works for time zones behind UTC', () => {
    expect(
      zonedToUtc('2026-12-21', 23 * 60, 'America/New_York')?.toISOString(),
    ).toBe('2026-12-22T04:00:00.000Z');
  });
});

describe('utcToZoned', () => {
  it('shows the local date, minute and weekday', () => {
    expect(utcToZoned(new Date('2026-12-20T22:30:00Z'), KYIV)).toEqual({
      date: '2026-12-21',
      minuteOfDay: 30,
      dayOfWeek: 1,
    });
  });

  it('round-trips with zonedToUtc', () => {
    const instant = zonedToUtc('2026-06-01', 17 * 60 + 45, KYIV)!;
    expect(utcToZoned(instant, KYIV)).toMatchObject({
      date: '2026-06-01',
      minuteOfDay: 17 * 60 + 45,
    });
  });
});
