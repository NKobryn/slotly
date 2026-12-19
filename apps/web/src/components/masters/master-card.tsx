import Link from 'next/link';
import { formatPrice } from '@/lib/format';
import type { MasterCard as MasterCardData } from '@/lib/types';
import { Avatar } from '../avatar';

export function MasterCard({ master }: { master: MasterCardData }) {
  return (
    <Link
      href={`/masters/${master.slug}`}
      className="card group flex flex-col gap-4 p-5 transition hover:border-brand-500 hover:shadow-md"
    >
      <div className="flex items-center gap-4">
        <Avatar name={master.displayName} />
        <div className="min-w-0">
          <h2 className="truncate font-semibold group-hover:text-brand-700">
            {master.displayName}
          </h2>
          <p className="truncate text-sm text-stone-600">{master.specialty}</p>
        </div>
      </div>
      <div className="mt-auto flex items-center justify-between text-sm">
        <span className="text-stone-500">{master.city ?? 'Онлайн'}</span>
        <span className="font-medium">
          {master.priceFrom.priceCents === 0
            ? 'Є безкоштовні послуги'
            : `від ${formatPrice(master.priceFrom)}`}
        </span>
      </div>
    </Link>
  );
}
