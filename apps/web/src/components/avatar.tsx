import { initials } from '@/lib/format';

const SIZES = {
  sm: 'size-9 text-sm',
  md: 'size-14 text-lg',
  lg: 'size-24 text-3xl',
} as const;

/** Initials in a circle; avatar uploads come later. */
export function Avatar({
  name,
  size = 'md',
}: {
  name: string;
  size?: keyof typeof SIZES;
}) {
  return (
    <span
      aria-hidden
      className={`${SIZES[size]} inline-flex shrink-0 items-center justify-center rounded-full bg-brand-100 font-semibold text-brand-700`}
    >
      {initials(name)}
    </span>
  );
}
