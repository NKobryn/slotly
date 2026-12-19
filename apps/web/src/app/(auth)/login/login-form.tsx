'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { type AuthFormState, login } from '@/actions/auth';
import { FormError } from '@/components/form/form-error';
import { SubmitButton } from '@/components/form/submit-button';
import { TextField } from '@/components/form/text-field';

export function LoginForm({ next }: { next?: string }) {
  const [state, formAction] = useActionState<AuthFormState, FormData>(
    login,
    {},
  );

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {next && <input type="hidden" name="next" value={next} />}
      <FormError message={state.error} />

      <TextField
        name="email"
        type="email"
        label="Email"
        autoComplete="email"
        required
        defaultValue={state.values?.email}
        error={state.fieldErrors?.email}
      />
      <TextField
        name="password"
        type="password"
        label="Пароль"
        autoComplete="current-password"
        required
        error={state.fieldErrors?.password}
      />

      <SubmitButton pendingText="Входимо...">Увійти</SubmitButton>

      <p className="text-center text-sm text-stone-600">
        Ще немає акаунта?{' '}
        <Link
          href={{
            pathname: '/register',
            query: next ? { next } : undefined,
          }}
          className="font-medium text-brand-700 hover:underline"
        >
          Зареєструватися
        </Link>
      </p>
    </form>
  );
}
