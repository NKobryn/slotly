'use server';

import { refresh } from 'next/cache';
import { ApiError, api } from '@/lib/api';
import { getSessionToken } from '@/lib/session';

export interface EmailActionState {
  error?: string;
  done?: boolean;
}

/**
 * Confirms by a button press, not by opening the link: mail scanners open
 * every link in an email, and a GET that changes data would fire for them.
 */
export async function confirmEmail(
  _previous: EmailActionState,
  formData: FormData,
): Promise<EmailActionState> {
  const token = String(formData.get('token') ?? '');
  try {
    await api('/auth/verify-email', { method: 'POST', json: { token } });
  } catch (error) {
    if (error instanceof ApiError && error.status === 400) {
      return {
        error:
          'Посилання недійсне або застаріло. Увійдіть і попросіть новий лист.',
      };
    }
    throw error;
  }
  // The banner in the header disappears on the next render.
  refresh();
  return { done: true };
}

/** Called through useActionState; needs neither the previous state nor the form. */
export async function resendConfirmation(): Promise<EmailActionState> {
  const token = await getSessionToken();
  if (!token) {
    return { error: 'Увійдіть, щоб отримати новий лист.' };
  }
  try {
    await api('/auth/verify-email/resend', { method: 'POST', token });
  } catch (error) {
    if (error instanceof ApiError && error.status === 429) {
      return { error: 'Лист щойно надіслано. Спробуйте за хвилину.' };
    }
    if (error instanceof ApiError && error.status === 409) {
      refresh();
      return { done: true };
    }
    throw error;
  }
  return { done: true };
}
