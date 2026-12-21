'use client';

import { useActionState } from 'react';
import { type FormState, saveProfile } from '@/actions/dashboard';
import { FormError } from '@/components/form/form-error';
import { SubmitButton } from '@/components/form/submit-button';
import { TextField } from '@/components/form/text-field';
import type { OwnMasterProfile } from '@/lib/types';

/** Time zones most masters on Slotly work in; a saved one is always listed. */
const TIMEZONES = [
  { value: 'Europe/Kyiv', label: 'Київ' },
  { value: 'Europe/Warsaw', label: 'Варшава' },
  { value: 'Europe/Berlin', label: 'Берлін' },
  { value: 'Europe/Prague', label: 'Прага' },
  { value: 'Europe/London', label: 'Лондон' },
  { value: 'Europe/Lisbon', label: 'Лісабон' },
  { value: 'America/New_York', label: 'Нью-Йорк' },
  { value: 'America/Toronto', label: 'Торонто' },
];

export function ProfileForm({
  profile,
  defaultName,
}: {
  profile: OwnMasterProfile | null;
  defaultName: string;
}) {
  const [state, formAction] = useActionState<FormState, FormData>(
    saveProfile,
    {},
  );
  const values = state.values;
  const errors = state.fieldErrors ?? {};
  const timezones = TIMEZONES.some((tz) => tz.value === profile?.timezone)
    ? TIMEZONES
    : [
        ...TIMEZONES,
        { value: profile?.timezone ?? '', label: profile?.timezone ?? '' },
      ].filter((tz) => tz.value);

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <input type="hidden" name="mode" value={profile ? 'update' : 'create'} />
      <FormError message={state.error} />

      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          name="displayName"
          label="Імʼя на сторінці"
          required
          maxLength={80}
          defaultValue={
            values?.displayName ?? profile?.displayName ?? defaultName
          }
          error={errors.displayName}
        />
        <TextField
          name="specialty"
          label="Спеціальність"
          placeholder="Барбер"
          required
          maxLength={60}
          defaultValue={values?.specialty ?? profile?.specialty}
          error={errors.specialty}
        />
        <TextField
          name="city"
          label="Місто (необовʼязково)"
          placeholder="Львів"
          maxLength={80}
          defaultValue={values?.city ?? profile?.city ?? ''}
          error={errors.city}
        />
        <div>
          <label htmlFor="timezone" className="label">
            Часовий пояс
          </label>
          <select
            id="timezone"
            name="timezone"
            className="input"
            defaultValue={
              values?.timezone ?? profile?.timezone ?? 'Europe/Kyiv'
            }
          >
            {timezones.map((tz) => (
              <option key={tz.value} value={tz.value}>
                {tz.label} ({tz.value})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="bio" className="label">
          Про вас (необовʼязково)
        </label>
        <textarea
          id="bio"
          name="bio"
          rows={4}
          maxLength={1000}
          className="input"
          placeholder="Досвід, підхід, що варто знати перед візитом"
          defaultValue={values?.bio ?? profile?.bio ?? ''}
          aria-invalid={errors.bio ? true : undefined}
        />
        {errors.bio && (
          <p className="mt-1.5 text-sm text-red-600">{errors.bio}</p>
        )}
      </div>

      <TextField
        name="slug"
        label="Адреса сторінки"
        placeholder={
          profile ? undefined : 'зробимо з імені, якщо залишите порожнім'
        }
        maxLength={50}
        autoCapitalize="none"
        spellCheck={false}
        defaultValue={values?.slug ?? profile?.slug ?? ''}
        error={errors.slug}
        hint="slotly/masters/ваша-адреса: латиниця, цифри й дефіси"
      />

      <div className="flex flex-wrap items-center gap-4 pt-2">
        <SubmitButton pendingText="Зберігаємо..." className="btn-primary">
          {profile ? 'Зберегти' : 'Створити сторінку'}
        </SubmitButton>
        {state.savedAt && (
          <p role="status" className="text-sm font-medium text-brand-700">
            Збережено
          </p>
        )}
      </div>
    </form>
  );
}
