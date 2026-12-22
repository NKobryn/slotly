'use client';

import { useActionState } from 'react';
import { type EmailActionState, resendConfirmation } from '@/actions/email';
import { SubmitButton } from '@/components/form/submit-button';

export function ResendConfirmation({
  className = 'btn-secondary',
}: {
  className?: string;
}) {
  const [state, formAction] = useActionState<EmailActionState, FormData>(
    resendConfirmation,
    {},
  );

  if (state.done) {
    return (
      <p role="status" className="text-sm font-medium">
        Надіслали новий лист.
      </p>
    );
  }
  return (
    <form action={formAction} className="flex flex-wrap items-center gap-3">
      <SubmitButton pendingText="Надсилаємо..." className={className}>
        Надіслати лист ще раз
      </SubmitButton>
      {state.error && (
        <p role="alert" className="text-sm">
          {state.error}
        </p>
      )}
    </form>
  );
}
