import { describe, expect, it } from 'vitest';
import { toFieldErrors } from './auth-errors';

describe('toFieldErrors', () => {
  it('maps API messages to Ukrainian messages per field', () => {
    expect(
      toFieldErrors([
        'email: Invalid email address',
        'password: Password must be at least 8 characters long',
      ]),
    ).toEqual({
      email: 'Введіть коректний email',
      password: 'Пароль має містити від 8 до 72 символів',
    });
  });

  it('ignores messages about unknown fields', () => {
    expect(toFieldErrors(['Nothing to update', 'foo: bar'])).toEqual({});
  });
});
