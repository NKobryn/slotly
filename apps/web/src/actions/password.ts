'use server';

import { redirect } from 'next/navigation';
import { ApiError, api } from '@/lib/api';
import { toFieldErrors } from '@/lib/auth-errors';
import { homeFor } from '@/lib/redirect';
import { setSession } from '@/lib/session';
import type { AuthResponse } from '@/lib/types';

export interface ForgotPasswordState {
  error?: string;
  /** Shown back in the "check your inbox" message. */
  sentTo?: string;
}

export async function requestPasswordReset(
  _previous: ForgotPasswordState,
  formData: FormData,
): Promise<ForgotPasswordState> {
  const email = String(formData.get('email') ?? '').trim();
  try {
    await api('/auth/password/forgot', { method: 'POST', json: { email } });
  } catch (error) {
    if (error instanceof ApiError && error.status === 400) {
      return { error: 'Введіть коректний email' };
    }
    throw error;
  }
  // The API answers the same for any address, so does the page.
  return { sentTo: email };
}

export interface ResetPasswordState {
  error?: string;
  fieldErrors?: { password?: string; confirm?: string };
}

export async function resetPassword(
  _previous: ResetPasswordState,
  formData: FormData,
): Promise<ResetPasswordState> {
  const token = String(formData.get('token') ?? '');
  const password = String(formData.get('password') ?? '');
  if (password !== String(formData.get('confirm') ?? '')) {
    return { fieldErrors: { confirm: 'Паролі не збігаються' } };
  }

  let role: AuthResponse['user']['role'];
  try {
    const { accessToken, user } = await api<AuthResponse>(
      '/auth/password/reset',
      { method: 'POST', json: { token, password } },
    );
    await setSession(accessToken);
    role = user.role;
  } catch (error) {
    if (error instanceof ApiError && error.status === 400) {
      const { password: passwordError } = toFieldErrors(error.messages);
      return passwordError
        ? { fieldErrors: { password: passwordError } }
        : {
            error:
              'Посилання недійсне або застаріло. Попросіть новий лист нижче.',
          };
    }
    throw error;
  }

  // Signed in with the new password straight away.
  redirect(homeFor(role));
}
