import { describe, expect, it } from 'vitest';
import { visiblePages } from './pagination';

describe('visiblePages', () => {
  it('shows every page when there are few', () => {
    expect(visiblePages(2, 3)).toEqual([1, 2, 3]);
  });

  it('adds gaps around the current page', () => {
    expect(visiblePages(5, 10)).toEqual([1, null, 4, 5, 6, null, 10]);
  });

  it('has no gap next to the first page', () => {
    expect(visiblePages(2, 10)).toEqual([1, 2, 3, null, 10]);
  });

  it('handles the last page', () => {
    expect(visiblePages(10, 10)).toEqual([1, null, 9, 10]);
  });

  it('handles a single page', () => {
    expect(visiblePages(1, 1)).toEqual([1]);
  });
});
