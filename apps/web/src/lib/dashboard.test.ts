import { describe, expect, it } from 'vitest';
import {
  canComplete,
  durationOptions,
  groupByDay,
  parsePrice,
  priceInputValue,
  summarizeWeek,
} from './dashboard';
import type { Booking, BookingStatus } from './types';

const KYIV = 'Europe/Kyiv';

function booking(
  startsAt: string,
  status: BookingStatus = 'CONFIRMED',
  priceCents = 40000,
): Booking {
  return {
    id: startsAt,
    startsAt,
    endsAt: new Date(Date.parse(startsAt) + 3_600_000).toISOString(),
    status,
    note: null,
    cancelledAt: null,
    createdAt: '2026-12-01T10:00:00.000Z',
    service: {
      id: 's1',
      name: 'Стрижка',
      durationMinutes: 60,
      priceCents,
      currency: 'UAH',
    },
    master: { slug: 'oleh', displayName: 'Олег', timezone: KYIV },
    client: { name: 'Марта', phone: null },
  };
}

describe('parsePrice', () => {
  it.each([
    ['400', 40000],
    ['400,50', 40050],
    ['400.5', 40050],
    ['1 200', 120000],
    ['0', 0],
    ['0.29', 29],
  ])('reads %s as %i cents', (text, cents) => {
    expect(parsePrice(text)).toBe(cents);
  });

  it.each(['', 'abc', '-100', '10.999', '1e3', '100001'])(
    'rejects %s',
    (text) => {
      expect(parsePrice(text)).toBeUndefined();
    },
  );
});

describe('priceInputValue', () => {
  it('drops zero kopecks and keeps the rest with a comma', () => {
    expect(priceInputValue(40000)).toBe('400');
    expect(priceInputValue(40005)).toBe('400,05');
  });
});

describe('durationOptions', () => {
  it('keeps a custom saved duration in the list, in order', () => {
    const options = durationOptions(50);
    expect(options).toContain(50);
    expect(options).toEqual([...options].sort((a, b) => a - b));
  });

  it('does not duplicate a standard duration', () => {
    expect(durationOptions(60).filter((d) => d === 60)).toHaveLength(1);
  });
});

describe('groupByDay', () => {
  it('splits by calendar day in the master time zone', () => {
    // 22:30 UTC on the 21st is already 00:30 on the 22nd in Kyiv.
    const groups = groupByDay(
      [
        booking('2026-12-21T08:00:00.000Z'),
        booking('2026-12-21T22:30:00.000Z'),
      ],
      KYIV,
    );
    expect(groups.map((g) => [g.date, g.bookings.length])).toEqual([
      ['2026-12-21', 1],
      ['2026-12-22', 1],
    ]);
  });
});

describe('summarizeWeek', () => {
  const now = new Date('2026-12-21T06:00:00.000Z'); // 08:00 in Kyiv

  it('counts today, the next 7 days and their income', () => {
    const summary = summarizeWeek(
      [
        booking('2026-12-21T09:00:00.000Z'),
        booking('2026-12-23T09:00:00.000Z', 'CONFIRMED', 25000),
        booking('2026-12-28T09:00:00.000Z'), // day 8: next week
      ],
      KYIV,
      now,
    );
    expect(summary).toEqual({ today: 1, week: 2, income: { UAH: 65000 } });
  });

  it('skips cancelled visits', () => {
    const summary = summarizeWeek(
      [booking('2026-12-21T09:00:00.000Z', 'CANCELLED')],
      KYIV,
      now,
    );
    expect(summary).toEqual({ today: 0, week: 0, income: {} });
  });
});

describe('canComplete', () => {
  const visit = booking('2026-12-21T09:00:00.000Z'); // ends at 10:00 UTC

  it('allows a confirmed visit that is over', () => {
    expect(canComplete(visit, new Date('2026-12-21T10:00:00.000Z'))).toBe(true);
  });

  it('does not allow one still going or not confirmed', () => {
    expect(canComplete(visit, new Date('2026-12-21T09:30:00.000Z'))).toBe(
      false,
    );
    expect(
      canComplete(
        { ...visit, status: 'CANCELLED' },
        new Date('2026-12-22T00:00:00.000Z'),
      ),
    ).toBe(false);
  });
});
