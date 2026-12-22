'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
import { type AuthFormState, register } from '@/actions/auth';
import { FormError } from '@/components/form/form-error';
import { SubmitButton } from '@/components/form/submit-button';
import { OAuthButtons } from '@/components/auth/oauth-buttons';
import { TextField } from '@/components/form/text-field';
import type { OAuthProviders, Role } from '@/lib/types';

const ROLES: { value: Role; title: string; text: string }[] = [
  { value: 'CLIENT', title: 'Я клієнт', text: 'Хочу записуватися до майстрів' },
  { value: 'MASTER', title: 'Я майстер', text: 'Хочу приймати записи' },
];

export function RegisterForm({
  next,
  initialRole,
  providers,
}: {
  next?: string;
  initialRole: Role;
  providers: OAuthProviders;
}) {
  const [state, formAction] = useActionState<AuthFormState, FormData>(
    register,
    {},
  );
  // Controlled: "Google" and "Facebook" create the account with this role too.
  const [role, setRole] = useState<Role>(initialRole);

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {next && <input type="hidden" name="next" value={next} />}
      <FormError message={state.error} />

      <fieldset>
        <legend className="label">Хто ви?</legend>
        <div className="grid grid-cols-2 gap-3">
          {ROLES.map((option) => (
            <label
              key={option.value}
              className="cursor-pointer rounded-xl border border-stone-300 bg-white p-3 has-checked:border-brand-600 has-checked:bg-brand-50 has-checked:ring-2 has-checked:ring-brand-100"
            >
              <input
                type="radio"
                name="role"
                value={option.value}
                checked={role === option.value}
                onChange={() => setRole(option.value)}
                className="sr-only"
              />
              <span className="block text-sm font-semibold">
                {option.title}
              </span>
              <span className="mt-0.5 block text-xs text-stone-500">
                {option.text}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <OAuthButtons providers={providers} next={next} role={role} />

      <TextField
        name="name"
        label="Ім'я"
        autoComplete="name"
        required
        defaultValue={state.values?.name}
        error={state.fieldErrors?.name}
      />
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
        name="phone"
        type="tel"
        label="Телефон (необов'язково)"
        autoComplete="tel"
        placeholder="+380 67 123 45 67"
        defaultValue={state.values?.phone}
        error={state.fieldErrors?.phone}
      />
      <TextField
        name="password"
        type="password"
        label="Пароль"
        autoComplete="new-password"
        required
        minLength={8}
        maxLength={72}
        hint="Від 8 символів"
        error={state.fieldErrors?.password}
      />

      <SubmitButton pendingText="Створюємо акаунт...">
        Створити акаунт
      </SubmitButton>

      <p className="text-center text-xs text-stone-500">
        Реєструючись, ви погоджуєтеся з{' '}
        <Link href="/privacy" className="underline hover:text-brand-700">
          політикою конфіденційності
        </Link>
        .
      </p>

      <p className="text-center text-sm text-stone-600">
        Вже є акаунт?{' '}
        <Link
          href={{ pathname: '/login', query: next ? { next } : undefined }}
          className="font-medium text-brand-700 hover:underline"
        >
          Увійти
        </Link>
      </p>
    </form>
  );
}
