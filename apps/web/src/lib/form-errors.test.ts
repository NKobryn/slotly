import { describe, expect, it } from 'vitest';
import { pickFieldErrors } from './form-errors';

const FIELDS = { name: 'Вкажіть назву', intervals: 'Перевірте розклад' };

describe('pickFieldErrors', () => {
  it('maps each failing field to its message', () => {
    expect(pickFieldErrors(['name: Too small'], FIELDS)).toEqual({
      name: 'Вкажіть назву',
    });
  });

  it('reads the top-level field of a nested path', () => {
    expect(
      pickFieldErrors(['intervals.3: Overlaps with 09:00'], FIELDS),
    ).toEqual({ intervals: 'Перевірте розклад' });
  });

  it('ignores general messages and unknown fields', () => {
    expect(
      pickFieldErrors(['Nothing to update', 'toString: x', 'price: y'], FIELDS),
    ).toEqual({});
  });
});
