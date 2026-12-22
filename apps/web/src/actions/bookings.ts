'use server';

import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';
import { ApiError, api } from '@/lib/api';
import { bookingHref } from '@/lib/booking-query';
import { safeRedirectPath } from '@/lib/redirect';
import { clearSession, getSessionToken } from '@/lib/session';
import type { Booking } from '@/lib/types';

export interface BookingActionState {
  error?: string;
}

const text = (formData: FormData, key: string) =>
  String(formData.get(key) ?? '').trim();

/** Sends the user to sign in and back to `next` afterwards. */
function redirectToLogin(next: string): never {
  redirect(`/login?next=${encodeURIComponent(next)}`);
}

export async function createBooking(
  _previous: BookingActionState,
  formData: FormData,
): Promise<BookingActionState> {
  const slug = text(formData, 'slug');
  const serviceId = text(formData, 'serviceId');
  const date = text(formData, 'date');
  const startsAt = text(formData, 'startsAt');
  const note = text(formData, 'note');
  const backHref = bookingHref(slug, { serviceId, date, start: startsAt });

  const token = await getSessionToken();
  if (!token) {
    redirectToLogin(backHref);
  }

  let booking: Booking;
  try {
    booking = await api<Booking>('/bookings', {
      method: 'POST',
      token,
      // The API rejects an empty note, "no note" is sent as no field at all.
      json: { serviceId, startsAt, note: note || undefined },
    });
  } catch (error) {
    if (!(error instanceof ApiError)) {
      throw error;
    }
    switch (error.status) {
      case 401:
        await clearSession();
        return redirectToLogin(backHref);
      case 403:
        return {
          error: error.messages.some((m) => m.includes('email'))
            ? 'Спершу підтвердіть пошту: ми надіслали вам лист.'
            : 'Записуватися можуть лише клієнти.',
        };
      case 409:
        // Someone took this slot a moment ago (the database refused a
        // double booking). Re-render the page, so the slot list is fresh.
        refresh();
        return { error: 'Цей час щойно зайняли. Оберіть, будь ласка, інший.' };
      case 400:
      case 404:
        refresh();
        return { error: 'Цей час уже недоступний для запису. Оберіть інший.' };
      default:
        throw error;
    }
  }

  redirect(`/bookings?booked=${encodeURIComponent(booking.id)}`);
}

export async function cancelBooking(
  _previous: BookingActionState,
  formData: FormData,
): Promise<BookingActionState> {
  const bookingId = text(formData, 'bookingId');
  const back = safeRedirectPath(formData.get('back'), '/bookings');

  const token = await getSessionToken();
  if (!token) {
    redirectToLogin(back);
  }

  try {
    await api<Booking>(`/bookings/${encodeURIComponent(bookingId)}/cancel`, {
      method: 'POST',
      token,
    });
  } catch (error) {
    if (!(error instanceof ApiError)) {
      throw error;
    }
    switch (error.status) {
      case 401:
        await clearSession();
        return redirectToLogin(back);
      case 404:
      case 409:
        refresh();
        return {
          error: 'Цей запис уже не можна скасувати: він почався або змінився.',
        };
      default:
        throw error;
    }
  }

  // Re-render the list with the new status.
  refresh();
  return {};
}
