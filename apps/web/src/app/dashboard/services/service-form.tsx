'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { type FormState, saveService } from '@/actions/dashboard';
import { FormError } from '@/components/form/form-error';
import { SubmitButton } from '@/components/form/submit-button';
import { TextField } from '@/components/form/text-field';
import { durationOptions, priceInputValue } from '@/lib/dashboard';
import { formatDuration } from '@/lib/format';
import type { OwnService } from '@/lib/types';

/** Adds a new service, or edits `service` when it is given. */
export function ServiceForm({ service }: { service?: OwnService }) {
  const [state, formAction] = useActionState<FormState, FormData>(
    saveService,
    {},
  );
  const values = state.values;
  const errors = state.fieldErrors ?? {};
  const id = service?.id ?? 'new';

  return (
    // React resets the fields after a successful submit; after an error they
    // get back what the master typed through `defaultValue`.
    <form action={formAction} className="space-y-4" noValidate>
      {service && <input type="hidden" name="id" value={service.id} />}
      <FormError message={state.error} />

      <TextField
        id={`${id}-name`}
        name="name"
        label="Назва"
        placeholder="Чоловіча стрижка"
        required
        maxLength={80}
        defaultValue={values?.name ?? service?.name}
        error={errors.name}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-duration`} className="label">
            Тривалість
          </label>
          <select
            id={`${id}-duration`}
            name="durationMinutes"
            className="input"
            defaultValue={
              values?.durationMinutes ?? String(service?.durationMinutes ?? 60)
            }
          >
            {durationOptions(service?.durationMinutes).map((minutes) => (
              <option key={minutes} value={minutes}>
                {formatDuration(minutes)}
              </option>
            ))}
          </select>
        </div>
        <TextField
          id={`${id}-price`}
          name="price"
          label="Ціна, ₴"
          inputMode="decimal"
          placeholder="400"
          required
          defaultValue={
            values?.price ??
            (service ? priceInputValue(service.priceCents) : undefined)
          }
          error={errors.priceCents}
          hint="0, якщо безкоштовно"
        />
      </div>

      <div>
        <label htmlFor={`${id}-description`} className="label">
          Опис (необовʼязково)
        </label>
        <textarea
          id={`${id}-description`}
          name="description"
          rows={2}
          maxLength={500}
          className="input"
          placeholder="Що входить у послугу"
          defaultValue={values?.description ?? service?.description ?? ''}
          aria-invalid={errors.description ? true : undefined}
        />
        {errors.description && (
          <p className="mt-1.5 text-sm text-red-600">{errors.description}</p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton pendingText="Зберігаємо..." className="btn-primary">
          {service ? 'Зберегти зміни' : 'Додати послугу'}
        </SubmitButton>
        {service && (
          <Link href="/dashboard/services" className="btn-ghost" scroll={false}>
            Скасувати
          </Link>
        )}
        {!service && state.savedAt && (
          <p role="status" className="text-sm font-medium text-brand-700">
            Послугу додано
          </p>
        )}
      </div>
    </form>
  );
}
