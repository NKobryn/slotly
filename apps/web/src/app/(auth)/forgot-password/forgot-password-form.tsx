'use client';

import { MailCheck } from 'lucide-react';
import Link from 'next/link';
import { useActionState } from 'react';
import {
  type ForgotPasswordState,
  requestPasswordReset,
} from '@/actions/password';
import { SubmitButton } from '@/components/form/submit-button';
import { TextField } from '@/components/form/text-field';

export function ForgotPasswordForm() {
  const [state, formAction] = useActionState<ForgotPasswordState, FormData>(
    requestPasswordReset,
    {},
  );

  if (state.sentTo) {
    return (
      <div role="status" className="space-y-4">
        <div className="flex gap-3 rounded-xl border border-gold-400/50 bg-gold-100/60 p-4 text-sm text-brand-950">
          <MailCheck
            className="mt-0.5 size-5 shrink-0 text-brand-700"
            aria-hidden
          />
          <p>
            Якщо <strong>{state.sentTo}</strong> зареєстрована в Slotly, на неї
            вже йде лист із посиланням. Воно діє 1 годину. Не бачите листа?
            Перевірте «Спам».
          </p>
        </div>
        <Link href="/login" className="btn-secondary w-full">
          Повернутися до входу
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <TextField
        name="email"
        type="email"
        label="Email"
        autoComplete="email"
        required
        error={state.error}
      />
      <SubmitButton pendingText="Надсилаємо...">
        Надіслати посилання
      </SubmitButton>
      <p className="text-center text-sm text-stone-600">
        Згадали пароль?{' '}
        <Link
          href="/login"
          className="font-medium text-brand-700 hover:underline"
        >
          Увійти
        </Link>
      </p>
    </form>
  );
}
