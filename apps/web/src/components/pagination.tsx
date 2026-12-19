import Link from 'next/link';

interface PaginationProps {
  page: number;
  totalPages: number;
  /** Builds the link to a page, keeping the current filters. */
  hrefFor: (page: number) => string;
}

/** Pages to show: first, last and two around the current one; null is a gap. */
export function visiblePages(
  page: number,
  totalPages: number,
): (number | null)[] {
  const pages = new Set([1, totalPages, page - 1, page, page + 1]);
  const sorted = [...pages]
    .filter((p) => p >= 1 && p <= totalPages)
    .sort((a, b) => a - b);

  const result: (number | null)[] = [];
  for (const p of sorted) {
    const previous = result.at(-1);
    if (typeof previous === 'number' && p - previous > 1) {
      result.push(null);
    }
    result.push(p);
  }
  return result;
}

export function Pagination({ page, totalPages, hrefFor }: PaginationProps) {
  if (totalPages <= 1) {
    return null;
  }

  const linkClass =
    'flex h-10 min-w-10 items-center justify-center rounded-xl px-3 text-sm font-medium';

  return (
    <nav
      aria-label="Сторінки"
      className="flex items-center justify-center gap-1"
    >
      {page > 1 && (
        <Link
          href={hrefFor(page - 1)}
          className={`${linkClass} hover:bg-stone-100`}
        >
          ← Назад
        </Link>
      )}
      {visiblePages(page, totalPages).map((p, index) =>
        p === null ? (
          <span key={`gap-${index}`} className="px-2 text-stone-400">
            ...
          </span>
        ) : (
          <Link
            key={p}
            href={hrefFor(p)}
            aria-current={p === page ? 'page' : undefined}
            className={`${linkClass} ${
              p === page ? 'bg-brand-600 text-white' : 'hover:bg-stone-100'
            }`}
          >
            {p}
          </Link>
        ),
      )}
      {page < totalPages && (
        <Link
          href={hrefFor(page + 1)}
          className={`${linkClass} hover:bg-stone-100`}
        >
          Далі →
        </Link>
      )}
    </nav>
  );
}
