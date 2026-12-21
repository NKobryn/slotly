'use server';

import { redirect } from 'next/navigation';
import { ApiError, api } from '@/lib/api';
import { type AuthField, toFieldErrors } from '@/lib/auth-errors';
import { safeRedirectPath } from '@/lib/redirect';
import { clearSession, setSession } from '@/lib/session';
import type { AuthResponse } from '@/lib/types';

export interface AuthFormState {
  /** A message for the whole form, e.g. wrong credentials. */
  error?: string;
  fieldErrors?: Partial<Record<AuthField, string>>;
  /** Typed values to put back into the form; never the password. */
  values?: Record<string, string>;
}

const text = (formData: FormData, key: string) =>
  String(formData.get(key) ?? '').trim();

export async function login(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = text(formData, 'email');
  const password = String(formData.get('password') ?? '');

  let role: AuthResponse['user']['role'];
  try {
    const { accessToken, user } = await api<AuthResponse>('/auth/login', {
      method: 'POST',
      json: { email, password },
    });
    await setSession(accessToken);
    role = user.role;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return { error: 'Невірний email або пароль', values: { email } };
    }
    if (error instanceof ApiError && error.status === 400) {
      return { fieldErrors: toFieldErrors(error.messages), values: { email } };
    }
    throw error;
  }

  // redirect() throws on purpose, so it stays outside try/catch.
  redirect(safeRedirectPath(formData.get('next'), homeFor(role)));
}

export async function register(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const values = {
    name: text(formData, 'name'),
    email: text(formData, 'email'),
    phone: text(formData, 'phone'),
    role: text(formData, 'role') || 'CLIENT',
  };

  try {
    const { accessToken } = await api<AuthResponse>('/auth/register', {
      method: 'POST',
      json: {
        ...values,
        password: String(formData.get('password') ?? ''),
        // The API treats a missing phone as "not provided", an empty string as invalid.
        phone: values.phone || undefined,
      },
    });
    await setSession(accessToken);
  } catch (error) {
    if (error instanceof ApiError && error.status === 409) {
      return {
        fieldErrors: {
          email: 'Цей email вже зареєстрований. Спробуйте увійти.',
        },
        values,
      };
    }
    if (error instanceof ApiError && error.status === 400) {
      return { fieldErrors: toFieldErrors(error.messages), values };
    }
    throw error;
  }

  // A new master starts by creating their page.
  redirect(safeRedirectPath(formData.get('next'), homeFor(values.role)));
}

/** Where to go after signing in when no page asked for it. */
function homeFor(role: string): string {
  return role === 'MASTER' ? '/dashboard' : '/';
}

export async function logout(): Promise<void> {
  await clearSession();
  redirect('/');
}
