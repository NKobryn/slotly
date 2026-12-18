/**
 * Ukrainian-to-Latin transliteration (simplified national standard, 2010),
 * so "Олег Барбер" becomes "oleh-barber" instead of an empty slug.
 */
const UK_TO_LATIN: Record<string, string> = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'h',
  ґ: 'g',
  д: 'd',
  е: 'e',
  є: 'ie',
  ж: 'zh',
  з: 'z',
  и: 'y',
  і: 'i',
  ї: 'i',
  й: 'i',
  к: 'k',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ф: 'f',
  х: 'kh',
  ц: 'ts',
  ч: 'ch',
  ш: 'sh',
  щ: 'shch',
  ь: '',
  ю: 'iu',
  я: 'ia',
  ы: 'y',
  э: 'e',
  ё: 'io',
  ъ: '',
  "'": '',
  '’': '',
  ʼ: '',
};

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const SLUG_MIN_LENGTH = 3;
export const SLUG_MAX_LENGTH = 50;

/** Words that are API routes under /masters and can't be used as a slug. */
export const RESERVED_SLUGS = new Set(['me']);

/** Turns any display name into a URL-safe slug, e.g. "Nails by Iryna" -> "nails-by-iryna". */
export function slugify(text: string): string {
  const latin = text
    .toLowerCase()
    .replace(/[а-яіїєґʼ’'ыэёъ]/g, (char) => UK_TO_LATIN[char] ?? char)
    // Drop accents: "José" -> "jose"
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '');

  return latin
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SLUG_MAX_LENGTH)
    .replace(/-+$/, '');
}

/**
 * Picks the first free slug: "oleh-barber", then "oleh-barber-2", "oleh-barber-3"...
 * `taken` holds the slugs that already start with the base.
 */
export function nextFreeSlug(base: string, taken: Iterable<string>): string {
  const takenSet = new Set(taken);
  const isFree = (slug: string) =>
    !takenSet.has(slug) && !RESERVED_SLUGS.has(slug);

  if (isFree(base)) {
    return base;
  }
  for (let n = 2; ; n++) {
    const suffix = `-${n}`;
    const candidate = base.slice(0, SLUG_MAX_LENGTH - suffix.length) + suffix;
    if (isFree(candidate)) {
      return candidate;
    }
  }
}
