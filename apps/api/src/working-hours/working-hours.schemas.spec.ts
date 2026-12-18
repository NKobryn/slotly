import { replaceWorkingHoursSchema } from './working-hours.schemas.js';

const parse = (intervals: unknown[]) =>
  replaceWorkingHoursSchema.safeParse({ intervals });

describe('replaceWorkingHoursSchema', () => {
  it('accepts a normal week with a lunch break', () => {
    const result = parse([
      { dayOfWeek: 1, startMinute: 540, endMinute: 780 },
      { dayOfWeek: 1, startMinute: 840, endMinute: 1080 },
      { dayOfWeek: 6, startMinute: 600, endMinute: 900 },
    ]);
    expect(result.success).toBe(true);
  });

  it('accepts an empty week (a day off for everything)', () => {
    expect(parse([]).success).toBe(true);
  });

  it('accepts work until midnight', () => {
    expect(
      parse([{ dayOfWeek: 5, startMinute: 1200, endMinute: 1440 }]).success,
    ).toBe(true);
  });

  it.each([
    [
      'an end before the start',
      { dayOfWeek: 1, startMinute: 600, endMinute: 540 },
    ],
    ['an empty interval', { dayOfWeek: 1, startMinute: 600, endMinute: 600 }],
    ['a day out of range', { dayOfWeek: 7, startMinute: 540, endMinute: 600 }],
    [
      'time off the 5-minute grid',
      { dayOfWeek: 1, startMinute: 541, endMinute: 600 },
    ],
    [
      'time after midnight',
      { dayOfWeek: 1, startMinute: 1380, endMinute: 1500 },
    ],
  ])('rejects %s', (_case, interval) => {
    expect(parse([interval]).success).toBe(false);
  });

  it('rejects overlapping intervals and points at the second one', () => {
    const result = parse([
      { dayOfWeek: 1, startMinute: 540, endMinute: 780 },
      { dayOfWeek: 1, startMinute: 720, endMinute: 1080 },
    ]);

    expect(result.success).toBe(false);
    const issue = result.error?.issues[0];
    expect(issue?.path).toEqual(['intervals', 1]);
    expect(issue?.message).toContain('09:00-13:00');
  });

  it('rejects more than 50 intervals', () => {
    const intervals = Array.from({ length: 51 }, (_, i) => ({
      dayOfWeek: i % 7,
      startMinute: Math.floor(i / 7) * 60,
      endMinute: Math.floor(i / 7) * 60 + 30,
    }));
    expect(parse(intervals).success).toBe(false);
  });
});
