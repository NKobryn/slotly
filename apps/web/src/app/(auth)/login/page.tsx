import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { safeRedirectPath } from '@/lib/redirect';
import { getCurrentUser } from '@/lib/session';
import { LoginForm } from './login-form';

export const metadata: Metadata = { title: 'Вхід' };

export default function LoginPage({ searchParams }: PageProps<'/login'>) {
  return (
    <>
      <h1 className="text-2xl font-bold">Вхід</h1>
      <p className="mt-1 mb-6 text-sm text-stone-600">Раді бачити вас знову</p>
      <Suspense fallback={<FormSkeleton />}>
        <LoginGate searchParams={searchParams} />
      </Suspense>
    </>
  );
}

/** Reads the cookie and the URL, so it runs per request inside Suspense. */
async function LoginGate({
  searchParams,
}: Pick<PageProps<'/login'>, 'searchParams'>) {
  const { next } = await searchParams;
  const nextPath =
    typeof next === 'string' ? safeRedirectPath(next) : undefined;

  if (await getCurrentUser()) {
    redirect(nextPath ?? '/');
  }

  return <LoginForm next={nextPath} />;
}

function FormSkeleton() {
  return (
    <div className="space-y-4" aria-hidden>
      <div className="h-16 animate-pulse rounded-xl bg-stone-100" />
      <div className="h-16 animate-pulse rounded-xl bg-stone-100" />
      <div className="h-10 animate-pulse rounded-xl bg-stone-100" />
    </div>
  );
}
