import { MailCheck } from 'lucide-react';
import { getCurrentUser } from '@/lib/session';
import { ResendConfirmation } from './resend-confirmation';

/** Shown under the header until the signed-in user confirms their email. */
export async function ConfirmEmailBanner() {
  const user = await getCurrentUser();
  if (!user || user.emailVerifiedAt) {
    return null;
  }

  return (
    <div className="border-b border-gold-400/40 bg-gold-100/70">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3 text-sm text-brand-950 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-start gap-2.5">
          <MailCheck
            className="mt-0.5 size-5 shrink-0 text-brand-700"
            aria-hidden
          />
          <span>
            Підтвердіть пошту <strong>{user.email}</strong>: ми надіслали лист
            із посиланням.{' '}
            {user.role === 'CLIENT'
              ? 'Без цього не вийде записатися.'
              : 'Так клієнти зможуть з вами звʼязатися.'}
          </span>
        </p>
        <ResendConfirmation className="btn shrink-0 border border-brand-200 bg-white py-1.5 text-brand-800 hover:bg-brand-50" />
      </div>
    </div>
  );
}
