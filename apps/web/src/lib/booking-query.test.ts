import { describe, expect, it } from 'vitest';
import { bookingHref, parseBookingQuery } from './booking-query';

const today = '2026-12-20';
const serviceIds = ['service-a', 'service-b'];

describe('parseBookingQuery', () => {
  it('reads a full selection', () => {
    expect(
      parseBookingQuery(
        {
          service: 'service-b',
          date: '2026-12-22',
          start: '2026-12-22T08:00:00.000Z',
        },
        { serviceIds, today },
      ),
    ).toEqual({
      serviceId: 'service-b',
      date: '2026-12-22',
      start: '2026-12-22T08:00:00.000Z',
    });
  });

  it('falls back to the first service and today', () => {
    expect(parseBookingQuery({}, { serviceIds, today })).toEqual({
      serviceId: 'service-a',
      date: today,
      start: undefined,
    });
  });

  it('uses the default date when the URL has none', () => {
    expect(
      parseBookingQuery({}, { serviceIds, today, defaultDate: '2026-12-21' })
        ?.date,
    ).toBe('2026-12-21');
  });

  it('ignores a service of another master', () => {
    expect(
      parseBookingQuery({ service: 'foreign' }, { serviceIds, today })
        ?.serviceId,
    ).toBe('service-a');
  });

  it('moves past and too distant dates into the bookable range', () => {
    expect(
      parseBookingQuery({ date: '2026-01-01' }, { serviceIds, today })?.date,
    ).toBe(today);
    expect(
      parseBookingQuery({ date: '2027-06-01' }, { serviceIds, today })?.date,
    ).toBe('2027-02-18');
  });

  it('normalizes the slot start and drops garbage', () => {
    expect(
      parseBookingQuery(
        { start: '2026-12-22T10:00:00+02:00' },
        { serviceIds, today },
      )?.start,
    ).toBe('2026-12-22T08:00:00.000Z');
    expect(
      parseBookingQuery({ start: 'tomorrow' }, { serviceIds, today })?.start,
    ).toBeUndefined();
  });

  it('takes the first value when a parameter repeats', () => {
    expect(
      parseBookingQuery(
        { service: ['service-b', 'service-a'] },
        { serviceIds, today },
      )?.serviceId,
    ).toBe('service-b');
  });

  it('returns nothing for a master without services', () => {
    expect(parseBookingQuery({}, { serviceIds: [], today })).toBeUndefined();
  });
});

describe('bookingHref', () => {
  it('builds a link with only the given parts', () => {
    expect(bookingHref('oleh-barber', { serviceId: 'service-a' })).toBe(
      '/masters/oleh-barber/book?service=service-a',
    );
    expect(
      bookingHref('oleh-barber', {
        serviceId: 'service-a',
        date: '2026-12-22',
        start: '2026-12-22T08:00:00.000Z',
      }),
    ).toBe(
      '/masters/oleh-barber/book?service=service-a&date=2026-12-22&start=2026-12-22T08%3A00%3A00.000Z',
    );
  });
});
