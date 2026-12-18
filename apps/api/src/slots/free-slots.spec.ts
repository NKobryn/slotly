import { computeFreeSlots, type FreeSlotsInput } from './free-slots.js';

const KYIV = 'Europe/Kyiv';
// Monday 21 December 2026, Kyiv is UTC+2 in winter
const MONDAY = '2026-12-21';
const SUNDAY_BEFORE = new Date('2026-12-20T10:00:00Z');

const at = (time: string) => {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
};
/** A UTC instant from a Kyiv wall-clock time on MONDAY (winter, UTC+2). */
const kyiv = (time: string) => new Date(`${MONDAY}T${time}:00+02:00`);

const base: FreeSlotsInput = {
  date: MONDAY,
  timezone: KYIV,
  workingHours: [
    { dayOfWeek: 1, startMinute: at('09:00'), endMinute: at('11:00') },
  ],
  busy: [],
  durationMinutes: 45,
  now: SUNDAY_BEFORE,
};
const times = (input: Partial<FreeSlotsInput>) =>
  computeFreeSlots({ ...base, ...input }).map((slot) => slot.time);

describe('computeFreeSlots', () => {
  it('starts a slot every 15 minutes while the service still fits', () => {
    // 10:15 + 45 min = 11:00, the end of the interval: still fits
    expect(times({})).toEqual([
      '09:00',
      '09:15',
      '09:30',
      '09:45',
      '10:00',
      '10:15',
    ]);
  });

  it('returns UTC instants and the end of each slot', () => {
    const [first] = computeFreeSlots(base);

    expect(first.startsAt.toISOString()).toBe('2026-12-21T07:00:00.000Z');
    expect(first.endsAt.toISOString()).toBe('2026-12-21T07:45:00.000Z');
  });

  it('uses only the intervals of that weekday, with breaks', () => {
    const workingHours = [
      { dayOfWeek: 1, startMinute: at('14:00'), endMinute: at('15:00') },
      { dayOfWeek: 2, startMinute: at('09:00'), endMinute: at('18:00') },
      { dayOfWeek: 1, startMinute: at('09:00'), endMinute: at('10:00') },
    ];

    expect(times({ workingHours, durationMinutes: 60 })).toEqual([
      '09:00',
      '14:00',
    ]);
  });

  it('returns nothing on a day off', () => {
    expect(times({ workingHours: [] })).toEqual([]);
  });

  it('hides slots that overlap a booking, but not ones that only touch it', () => {
    const busy = [{ startsAt: kyiv('09:30'), endsAt: kyiv('10:00') }];

    // 09:00 would end at 09:45 (overlap); 10:00 starts right when the booking ends
    expect(times({ busy })).toEqual(['10:00', '10:15']);
  });

  it('hides slots in the past and in the next hour', () => {
    // It is 08:20 in Kyiv: 09:00 is too soon (less than an hour), 09:30 is fine
    expect(times({ now: kyiv('08:20') })).toEqual([
      '09:30',
      '09:45',
      '10:00',
      '10:15',
    ]);
  });

  it('skips the hour that does not exist when clocks move forward', () => {
    // Sunday 29 March 2026: 03:00 jumps to 04:00 in Kyiv
    const slots = computeFreeSlots({
      ...base,
      date: '2026-03-29',
      workingHours: [
        { dayOfWeek: 0, startMinute: at('02:30'), endMinute: at('04:30') },
      ],
      durationMinutes: 30,
      now: new Date('2026-03-27T00:00:00Z'),
    });

    // 02:45 is real: 30 minutes later the clock shows 04:15. 03:00-03:45 never happen.
    expect(slots.map((slot) => slot.time)).toEqual(['02:30', '02:45', '04:00']);
    expect(slots[2].startsAt.toISOString()).toBe('2026-03-29T01:00:00.000Z');
  });
});
