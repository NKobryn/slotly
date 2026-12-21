'use client';

import { useFormStatus } from 'react-dom';

/** Disabled while the form is being submitted, so it can't be sent twice. */
export function SubmitButton({
  children,
  pendingText,
  className = 'btn-primary w-full',
  disabled = false,
}: {
  children: React.ReactNode;
  pendingText: string;
  className?: string;
  /** Disabled even when not pending, e.g. while the form has errors. */
  disabled?: boolean;
}) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending || disabled}
      aria-busy={pending}
      className={className}
    >
      {pending ? pendingText : children}
    </button>
  );
}
