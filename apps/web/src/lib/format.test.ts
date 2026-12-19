import { describe, expect, it } from 'vitest';
import { formatDuration, formatMinutes, formatPrice, initials } from './format';

// Intl puts non-breaking spaces into numbers; normalize them for readable asserts.
const plain = (text: string) => text.replace(/\s/g, ' ');

describe('formatPrice', () => {
  it('formats whole amounts without kopecks', () => {
    expect(plain(formatPrice({ priceCents: 60000, currency: 'UAH' }))).toBe(
      '600 ₴',
    );
  });

  it('keeps kopecks when there are any', () => {
    expect(plain(formatPrice({ priceCents: 12350, currency: 'UAH' }))).toBe(
      '123,50 ₴',
    );
  });

  it('says "free" for zero', () => {
    expect(formatPrice({ priceCents: 0, currency: 'UAH' })).toBe('Безкоштовно');
  });
});

describe('formatDuration', () => {
  it.each([
    [30, '30 хв'],
    [60, '1 год'],
    [90, '1 год 30 хв'],
    [480, '8 год'],
  ])('%d minutes -> %s', (minutes, expected) => {
    expect(formatDuration(minutes)).toBe(expected);
  });
});

describe('formatMinutes', () => {
  it.each([
    [0, '00:00'],
    [540, '09:00'],
    [785, '13:05'],
    [1440, '24:00'],
  ])('%d -> %s', (minutes, expected) => {
    expect(formatMinutes(minutes)).toBe(expected);
  });
});

describe('initials', () => {
  it('takes the first letters of two words', () => {
    expect(initials('Олег Коваль')).toBe('ОК');
  });

  it('handles one word and extra spaces', () => {
    expect(initials('  ірина  ')).toBe('І');
  });
});
