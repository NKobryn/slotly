'use client';

import { useActionState } from 'react';
import { type BookingActionState, createBooking } from '@/actions/bookings';
import { FormError } from '@/components/form/form-error';
import { SubmitButton } from '@/components/form/submit-button';

const NOTE_MAX_LENGTH = 500;

export function BookingForm({
  slug,
  serviceId,
  date,
  startsAt,
}: {
  slug: string;
  serviceId: string;
  date: string;
  startsAt: string;
}) {
  const [state, formAction] = useActionState<BookingActionState, FormData>(
    createBooking,
    {},
  );

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="serviceId" value={serviceId} />
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="startsAt" value={startsAt} />
      <FormError message={state.error} />

      <div>
        <label htmlFor="note" className="label">
          Коментар для майстра{' '}
          <span className="font-normal text-stone-400">(необовʼязково)</span>
        </label>
        <textarea
          id="note"
          name="note"
          rows={3}
          maxLength={NOTE_MAX_LENGTH}
          placeholder="Наприклад: хочу коротше з боків"
          className="input resize-y"
        />
      </div>

      <SubmitButton pendingText="Записуємо...">Підтвердити запис</SubmitButton>
    </form>
  );
}
