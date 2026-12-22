import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { getOAuthProviders } from '@/lib/oauth';
import { safeRedirectPath } from '@/lib/redirect';
import { getCurrentUser } from '@/lib/session';
import { RegisterForm } from './register-form';

export const metadata: Metadata = { title: 'Реєстрація' };

export default function RegisterPage({ searchParams }: PageProps<'/register'>) {
  return (
    <>
      <h1 className="text-2xl font-bold">Реєстрація</h1>
      <p className="mt-1 mb-6 text-sm text-stone-600">
        Акаунт потрібен, щоб записуватися або приймати записи
      </p>
      <Suspense
        fallback={
          <div className="h-96 animate-pulse rounded-xl bg-stone-100" />
        }
      >
        <RegisterGate searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function RegisterGate({
  searchParams,
}: Pick<PageProps<'/register'>, 'searchParams'>) {
  const { next, role } = await searchParams;
  const nextPath =
    typeof next === 'string' ? safeRedirectPath(next) : undefined;

  if (await getCurrentUser()) {
    redirect(nextPath ?? '/');
  }

  return (
    <RegisterForm
      next={nextPath}
      initialRole={role === 'MASTER' ? 'MASTER' : 'CLIENT'}
      providers={await getOAuthProviders()}
    />
  );
}
