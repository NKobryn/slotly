import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { MasterCard } from '@/components/masters/master-card';
import { SearchFilters } from '@/components/masters/search-filters';
import { Pagination } from '@/components/pagination';
import { api } from '@/lib/api';
import {
  CATALOG_PAGE_SIZE,
  catalogHref,
  hasFilters,
  parseCatalogQuery,
  toSearchString,
} from '@/lib/catalog-query';
import type { MasterCard as MasterCardData, Page } from '@/lib/types';

export const metadata: Metadata = { title: 'Майстри' };

export default function MastersPage({ searchParams }: PageProps<'/masters'>) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-bold">Майстри</h1>
      <p className="mt-1 text-stone-600">
        Оберіть майстра і запишіться на зручний час
      </p>

      {/* The heading is prerendered; results depend on the URL and stream in. */}
      <Suspense fallback={<CatalogSkeleton />}>
        <Catalog searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Catalog({
  searchParams,
}: Pick<PageProps<'/masters'>, 'searchParams'>) {
  const query = parseCatalogQuery(await searchParams);
  const result = await api<Page<MasterCardData>>(
    `/masters?${toSearchString({ ...query, limit: CATALOG_PAGE_SIZE })}`,
  );

  return (
    <div className="mt-6 space-y-6">
      <SearchFilters filters={query} />

      {result.items.length === 0 && result.total > 0 ? (
        <PageOutOfRange firstPageHref={catalogHref({ ...query, page: 1 })} />
      ) : result.items.length === 0 ? (
        <EmptyState filtered={hasFilters(query)} />
      ) : (
        <>
          <p className="text-sm text-stone-500" aria-live="polite">
            Знайдено майстрів: {result.total}
          </p>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {result.items.map((master) => (
              <li key={master.id} className="contents">
                <MasterCard master={master} />
              </li>
            ))}
          </ul>
          <Pagination
            page={result.page}
            totalPages={result.totalPages}
            hrefFor={(page) => catalogHref({ ...query, page })}
          />
        </>
      )}
    </div>
  );
}

/** E.g. an old link to page 5 after masters left and only 2 pages remain. */
function PageOutOfRange({ firstPageHref }: { firstPageHref: string }) {
  return (
    <div className="card px-6 py-16 text-center">
      <h2 className="text-lg font-semibold">Такої сторінки немає</h2>
      <p className="mt-1 text-stone-600">Результатів менше, ніж було раніше.</p>
      <Link href={firstPageHref} className="btn-secondary mt-6">
        На першу сторінку
      </Link>
    </div>
  );
}

function EmptyState({ filtered }: { filtered: boolean }) {
  return (
    <div className="card px-6 py-16 text-center">
      <h2 className="text-lg font-semibold">Нікого не знайшли</h2>
      <p className="mt-1 text-stone-600">
        {filtered
          ? 'Спробуйте змінити запит або прибрати фільтри.'
          : 'Майстрів поки немає. Станьте першим!'}
      </p>
      {filtered && (
        <Link href="/masters" className="btn-secondary mt-6">
          Показати всіх
        </Link>
      )}
    </div>
  );
}

function CatalogSkeleton() {
  return (
    <div className="mt-6 space-y-6" aria-hidden>
      <div className="card h-24 animate-pulse bg-stone-100" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="card h-36 animate-pulse bg-stone-100" />
        ))}
      </div>
    </div>
  );
}
