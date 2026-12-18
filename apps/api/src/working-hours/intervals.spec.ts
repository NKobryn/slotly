import { findOverlap, formatMinute, sortIntervals } from './intervals.js';

const at = (dayOfWeek: number, start: string, end: string) => {
  const toMinute = (time: string) => {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
  };
  return { dayOfWeek, startMinute: toMinute(start), endMinute: toMinute(end) };
};

describe('findOverlap', () => {
  it('returns null for an empty week', () => {
    expect(findOverlap([])).toBeNull();
  });

  it('allows a lunch break: two intervals on the same day', () => {
    expect(
      findOverlap([at(1, '09:00', '13:00'), at(1, '14:00', '18:00')]),
    ).toBeNull();
  });

  it('allows intervals that touch', () => {
    expect(
      findOverlap([at(1, '09:00', '13:00'), at(1, '13:00', '18:00')]),
    ).toBeNull();
  });

  it('allows the same hours on different days', () => {
    expect(
      findOverlap([at(1, '09:00', '18:00'), at(2, '09:00', '18:00')]),
    ).toBeNull();
  });

  it('finds an overlap and returns the original indexes', () => {
    const intervals = [
      at(2, '10:00', '12:00'),
      at(1, '14:00', '18:00'),
      at(1, '09:00', '14:30'),
    ];
    expect(findOverlap(intervals)).toEqual([2, 1]);
  });

  it('finds an interval inside another one', () => {
    expect(
      findOverlap([at(3, '09:00', '18:00'), at(3, '12:00', '13:00')]),
    ).toEqual([0, 1]);
  });
});

describe('sortIntervals', () => {
  it('sorts by day and then by start time without changing the input', () => {
    const input = [
      at(2, '09:00', '10:00'),
      at(1, '14:00', '15:00'),
      at(1, '09:00', '10:00'),
    ];
    const sorted = sortIntervals(input);

    expect(sorted).toEqual([input[2], input[1], input[0]]);
    expect(input[0].dayOfWeek).toBe(2);
  });
});

describe('formatMinute', () => {
  it.each([
    [0, '00:00'],
    [545, '09:05'],
    [1440, '24:00'],
  ])('%i -> %s', (minute, expected) => {
    expect(formatMinute(minute)).toBe(expected);
  });
});
