import { describe, expect, it } from 'vitest';
import {
  catalogHref,
  hasFilters,
  parseCatalogQuery,
  toSearchString,
} from './catalog-query';

describe('parseCatalogQuery', () => {
  it('reads and trims filters', () => {
    expect(
      parseCatalogQuery({ q: '  барбер ', city: 'Київ', page: '2' }),
    ).toEqual({ q: 'барбер', specialty: undefined, city: 'Київ', page: 2 });
  });

  it('drops empty values', () => {
    expect(parseCatalogQuery({ q: '   ', city: '' })).toMatchObject({
      q: undefined,
      city: undefined,
    });
  });

  it('takes the first value of a repeated parameter', () => {
    expect(parseCatalogQuery({ q: ['a', 'b'] }).q).toBe('a');
  });

  it.each([
    [undefined, 1],
    ['abc', 1],
    ['0', 1],
    ['-5', 1],
    ['3', 3],
    ['99999', 1000],
  ])('turns page=%j into %d', (page, expected) => {
    expect(parseCatalogQuery({ page }).page).toBe(expected);
  });

  it('cuts very long values to what the API accepts', () => {
    expect(parseCatalogQuery({ q: 'x'.repeat(500) }).q).toHaveLength(100);
  });
});

describe('toSearchString / catalogHref', () => {
  it('skips empty values and the first page', () => {
    expect(toSearchString({ q: 'nails', city: undefined, page: 1 })).toBe(
      'q=nails',
    );
  });

  it('keeps other pages', () => {
    expect(catalogHref({ q: 'nails', page: 3 })).toBe(
      '/masters?q=nails&page=3',
    );
  });

  it('has no dangling "?" without filters', () => {
    expect(catalogHref({ page: 1 })).toBe('/masters');
  });
});

describe('hasFilters', () => {
  it('is false for an empty query', () => {
    expect(hasFilters({})).toBe(false);
  });

  it('is true when any filter is set', () => {
    expect(hasFilters({ city: 'Львів' })).toBe(true);
  });
});
