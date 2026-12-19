export interface CatalogFilters {
  q?: string;
  specialty?: string;
  city?: string;
}

export interface CatalogQuery extends CatalogFilters {
  page: number;
}

type RawSearchParams = Record<string, string | string[] | undefined>;

export const CATALOG_PAGE_SIZE = 12;
const MAX_PAGE = 1000;

function readText(value: string | string[] | undefined, maxLength: number) {
  const text = (Array.isArray(value) ? value[0] : value)?.trim();
  return text ? text.slice(0, maxLength) : undefined;
}

/** Turns whatever is in the URL into a query the API accepts. */
export function parseCatalogQuery(params: RawSearchParams): CatalogQuery {
  const page = Number.parseInt(readText(params.page, 4) ?? '1', 10);
  return {
    q: readText(params.q, 100),
    specialty: readText(params.specialty, 60),
    city: readText(params.city, 80),
    page: Number.isFinite(page) ? Math.min(Math.max(page, 1), MAX_PAGE) : 1,
  };
}

/** URL search string without empty values, e.g. "q=barber&page=2". */
export function toSearchString(
  query: Record<string, string | number | undefined>,
): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (
      value !== undefined &&
      value !== '' &&
      !(key === 'page' && value === 1)
    ) {
      params.set(key, String(value));
    }
  }
  return params.toString();
}

export function hasFilters({ q, specialty, city }: CatalogFilters): boolean {
  return Boolean(q || specialty || city);
}

/** "/masters" or "/masters?q=barber&page=2", without a dangling "?". */
export function catalogHref(
  query: Record<string, string | number | undefined>,
): string {
  const search = toSearchString(query);
  return search ? `/masters?${search}` : '/masters';
}
