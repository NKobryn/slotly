'use client';

import { useActionState, useState } from 'react';
import { type BookingActionState, cancelBooking } from '@/actions/bookings';
import { FormError } from '@/components/form/form-error';
import { SubmitButton } from '@/components/form/submit-button';

/** Asks once more before cancelling: a misclick shouldn't free someone's slot. */
export function CancelBookingButton({
  bookingId,
  back = '/bookings',
}: {
  bookingId: string;
  /** Where to come back after signing in again, if the session has expired. */
  back?: string;
}) {
  const [confirming, setConfirming] = useState(false);
  const [state, formAction] = useActionState<BookingActionState, FormData>(
    cancelBooking,
    {},
  );

  return (
    <div className="space-y-2">
      <FormError message={state.error} />
      {confirming ? (
        <form action={formAction} className="flex flex-wrap items-center gap-2">
          <input type="hidden" name="bookingId" value={bookingId} />
          <input type="hidden" name="back" value={back} />
          <span className="text-sm font-medium">Скасувати цей запис?</span>
          <SubmitButton pendingText="Скасовуємо..." className="btn-danger">
            Так, скасувати
          </SubmitButton>
          <button
            type="button"
            onClick={() => setConfirming(false)}
            className="btn-ghost"
          >
            Ні
          </button>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="btn-secondary"
        >
          Скасувати запис
        </button>
      )}
    </div>
  );
}
