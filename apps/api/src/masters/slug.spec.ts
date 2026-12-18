import { nextFreeSlug, slugify } from './slug.js';

describe('slugify', () => {
  it.each([
    ['Nails by Iryna', 'nails-by-iryna'],
    ['Олег Барбер', 'oleh-barber'],
    ['Щасливий Юрій', 'shchaslyvyi-iurii'],
    ['Ґрунт і Їжа', 'grunt-i-izha'],
    ["Ім'я  —  Майстер!", 'imia-maister'],
    ['José Café', 'jose-cafe'],
    ['  --Hello__World--  ', 'hello-world'],
  ])('%s -> %s', (input, expected) => {
    expect(slugify(input)).toBe(expected);
  });

  it('returns an empty string when there is nothing to keep', () => {
    expect(slugify('💅✨')).toBe('');
  });

  it('never ends with a dash after cutting to the max length', () => {
    const slug = slugify(`${'a'.repeat(49)} b`);
    expect(slug.length).toBeLessThanOrEqual(50);
    expect(slug.endsWith('-')).toBe(false);
  });
});

describe('nextFreeSlug', () => {
  it('keeps the base when it is free', () => {
    expect(nextFreeSlug('oleh-barber', [])).toBe('oleh-barber');
  });

  it('adds the first free number', () => {
    expect(nextFreeSlug('oleh-barber', ['oleh-barber', 'oleh-barber-2'])).toBe(
      'oleh-barber-3',
    );
  });

  it('skips reserved words', () => {
    expect(nextFreeSlug('me', [])).toBe('me-2');
  });

  it('stays within the max length with a suffix', () => {
    const base = 'a'.repeat(50);
    const slug = nextFreeSlug(base, [base]);
    expect(slug).toHaveLength(50);
    expect(slug.endsWith('-2')).toBe(true);
  });
});
