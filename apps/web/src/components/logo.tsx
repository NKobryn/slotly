import Link from 'next/link';

/** A calendar page with a tick: "your time is booked". */
export function LogoMark({ className = 'size-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={className}>
      <rect width="32" height="32" rx="9" className="fill-brand-600" />
      <rect
        x="7.5"
        y="9.5"
        width="17"
        height="15"
        rx="3"
        fill="none"
        stroke="white"
        strokeWidth="2"
      />
      <path d="M7.5 14h17" stroke="white" strokeWidth="2" />
      <path
        d="M12 7v4M20 7v4"
        stroke="white"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="m12.5 19 2.5 2.2 4.5-4.4"
        fill="none"
        className="stroke-gold-400"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Logo() {
  return (
    <Link
      href="/"
      aria-label="Slotly, на головну"
      className="flex items-center gap-2.5"
    >
      <LogoMark />
      <span className="font-display text-2xl font-semibold tracking-tight text-brand-900">
        Slotly
      </span>
    </Link>
  );
}
