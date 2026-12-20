import { describe, expect, it } from 'vitest';
import { canCancel } from './bookings';

const now = new Date('2026-12-21T10:00:00Z');

describe('canCancel', () => {
  it('allows a confirmed booking in the future', () => {
    expect(
      canCancel({ status: 'CONFIRMED', startsAt: '2026-12-21T12:00:00Z' }, now),
    ).toBe(true);
  });

  it('forbids a booking that has started', () => {
    expect(
      canCancel({ status: 'CONFIRMED', startsAt: '2026-12-21T10:00:00Z' }, now),
    ).toBe(false);
  });

  it('forbids cancelled and completed bookings', () => {
    const startsAt = '2026-12-22T10:00:00Z';
    expect(canCancel({ status: 'CANCELLED', startsAt }, now)).toBe(false);
    expect(canCancel({ status: 'COMPLETED', startsAt }, now)).toBe(false);
  });
});
