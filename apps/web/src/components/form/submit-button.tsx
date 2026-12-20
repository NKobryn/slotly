'use client';

import { useFormStatus } from 'react-dom';

/** Disabled while the form is being submitted, so it can't be sent twice. */
export function SubmitButton({
  children,
  pendingText,
  className = 'btn-primary w-full',
}: {
  children: React.ReactNode;
  pendingText: string;
  className?: string;
}) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className={className}
    >
      {pending ? pendingText : children}
    </button>
  );
}
