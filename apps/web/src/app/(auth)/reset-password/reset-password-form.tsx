'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { type ResetPasswordState, resetPassword } from '@/actions/password';
import { FormError } from '@/components/form/form-error';
import { SubmitButton } from '@/components/form/submit-button';
import { TextField } from '@/components/form/text-field';

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, formAction] = useActionState<ResetPasswordState, FormData>(
    resetPassword,
    {},
  );

  if (!token) {
    return (
      <div className="space-y-4">
        <FormError message="У посиланні немає коду. Відкрийте посилання з листа ще раз або попросіть новий лист." />
        <Link href="/forgot-password" className="btn-secondary w-full">
          Надіслати новий лист
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <input type="hidden" name="token" value={token} />
      <FormError message={state.error} />
      <TextField
        name="password"
        type="password"
        label="Новий пароль"
        autoComplete="new-password"
        required
        minLength={8}
        maxLength={72}
        hint="Від 8 до 72 символів"
        error={state.fieldErrors?.password}
      />
      <TextField
        name="confirm"
        type="password"
        label="Повторіть пароль"
        autoComplete="new-password"
        required
        error={state.fieldErrors?.confirm}
      />
      <SubmitButton pendingText="Зберігаємо...">Зберегти пароль</SubmitButton>
      {state.error && (
        <Link href="/forgot-password" className="btn-secondary w-full">
          Надіслати новий лист
        </Link>
      )}
    </form>
  );
}
