import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ConfirmEmailForm } from './confirm-email-form';

export const metadata: Metadata = { title: 'Підтвердження пошти' };

export default function VerifyEmailPage({
  searchParams,
}: PageProps<'/verify-email'>) {
  return (
    <div className="mx-auto w-full max-w-md px-4 py-16">
      <div className="card p-8 text-center shadow-xl shadow-brand-900/5">
        <Suspense>
          <Confirm searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}

async function Confirm({
  searchParams,
}: Pick<PageProps<'/verify-email'>, 'searchParams'>) {
  const { token } = await searchParams;
  return <ConfirmEmailForm token={typeof token === 'string' ? token : ''} />;
}
