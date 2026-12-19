'use client';

import { useFormStatus } from 'react-dom';

/** Disabled while the form is being submitted, so it can't be sent twice. */
export function SubmitButton({
  children,
  pendingText,
}: {
  children: React.ReactNode;
  pendingText: string;
}) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className="btn-primary w-full"
    >
      {pending ? pendingText : children}
    </button>
  );
}
