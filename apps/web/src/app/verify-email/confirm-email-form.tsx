'use client';

import { CircleCheck, MailCheck } from 'lucide-react';
import Link from 'next/link';
import { useActionState } from 'react';
import { confirmEmail, type EmailActionState } from '@/actions/email';
import { FormError } from '@/components/form/form-error';
import { SubmitButton } from '@/components/form/submit-button';

export function ConfirmEmailForm({ token }: { token: string }) {
  const [state, formAction] = useActionState<EmailActionState, FormData>(
    confirmEmail,
    {},
  );

  if (state.done) {
    return (
      <>
        <CircleCheck className="mx-auto size-12 text-brand-600" aria-hidden />
        <h1 className="mt-4 font-display text-3xl font-semibold">
          Пошту підтверджено
        </h1>
        <p className="mt-2 text-stone-600">
          Тепер можна записуватися до майстрів.
        </p>
        <Link href="/masters" className="btn-primary mt-6">
          Знайти майстра
        </Link>
      </>
    );
  }

  return (
    <form action={formAction}>
      <MailCheck className="mx-auto size-12 text-brand-600" aria-hidden />
      <h1 className="mt-4 font-display text-3xl font-semibold">
        Підтвердження пошти
      </h1>
      <p className="mt-2 mb-6 text-stone-600">
        Натисніть кнопку, щоб підтвердити, що це ваша адреса.
      </p>
      <input type="hidden" name="token" value={token} />
      <div className="space-y-4 text-left">
        <FormError
          message={
            state.error ??
            (token ? undefined : 'У посиланні немає коду підтвердження.')
          }
        />
      </div>
      {token && (
        <SubmitButton pendingText="Підтверджуємо...">
          Підтвердити пошту
        </SubmitButton>
      )}
    </form>
  );
}
