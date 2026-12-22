import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ResetPasswordForm } from './reset-password-form';

export const metadata: Metadata = { title: 'Новий пароль' };

export default function ResetPasswordPage({
  searchParams,
}: PageProps<'/reset-password'>) {
  return (
    <>
      <h1 className="text-2xl font-bold">Новий пароль</h1>
      <p className="mt-1 mb-6 text-sm text-stone-600">
        Придумайте пароль від 8 символів. Після збереження ви одразу увійдете.
      </p>
      <Suspense>
        <WithToken searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function WithToken({
  searchParams,
}: Pick<PageProps<'/reset-password'>, 'searchParams'>) {
  const { token } = await searchParams;
  return <ResetPasswordForm token={typeof token === 'string' ? token : ''} />;
}
