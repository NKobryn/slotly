import { describe, expect, it } from 'vitest';
import { safeRedirectPath } from './redirect';

describe('safeRedirectPath', () => {
  it.each(['/', '/masters', '/masters/oleh-barber?tab=services'])(
    'allows the same-site path %s',
    (path) => {
      expect(safeRedirectPath(path)).toBe(path);
    },
  );

  it.each([
    'https://evil.example',
    '//evil.example',
    '/\\evil.example',
    'javascript:alert(1)',
    'masters',
    '',
  ])('falls back for %s', (value) => {
    expect(safeRedirectPath(value)).toBe('/');
  });

  it('falls back when the value is missing or not a string', () => {
    expect(safeRedirectPath(null)).toBe('/');
    expect(safeRedirectPath(undefined)).toBe('/');
    expect(safeRedirectPath(new File([], 'x'))).toBe('/');
  });

  it('uses a custom fallback', () => {
    expect(safeRedirectPath('//evil.example', '/masters')).toBe('/masters');
  });
});
