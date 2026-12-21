'use client';

import { useActionState } from 'react';
import { completeBooking, type FormState } from '@/actions/dashboard';
import { FormError } from '@/components/form/form-error';
import { SubmitButton } from '@/components/form/submit-button';

/** Marks a visit that is over as done. */
export function CompleteBookingButton({ bookingId }: { bookingId: string }) {
  const [state, formAction] = useActionState<FormState, FormData>(
    completeBooking,
    {},
  );

  return (
    <form action={formAction} className="space-y-2">
      <FormError message={state.error} />
      <input type="hidden" name="bookingId" value={bookingId} />
      <SubmitButton pendingText="Зберігаємо..." className="btn-secondary">
        Візит відбувся
      </SubmitButton>
    </form>
  );
}
