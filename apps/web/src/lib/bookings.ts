import type { Booking } from './types';

/**
 * Same rule as the API: only a confirmed booking that hasn't started yet.
 * The button is hidden otherwise; the API still has the final say.
 */
export function canCancel(
  booking: Pick<Booking, 'status' | 'startsAt'>,
  now: Date,
): boolean {
  return (
    booking.status === 'CONFIRMED' &&
    Date.parse(booking.startsAt) > now.getTime()
  );
}
