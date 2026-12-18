import { ForbiddenException } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard.js';
import { createHttpContext } from '../../../test/utils/execution-context.js';

describe('RolesGuard', () => {
  const reflector = { getAllAndOverride: vi.fn() };
  const guard = new RolesGuard(reflector as unknown as Reflector);

  it('allows routes without @Roles()', () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);

    expect(guard.canActivate(createHttpContext({}))).toBe(true);
  });

  it('allows a user with a required role', () => {
    reflector.getAllAndOverride.mockReturnValue(['MASTER']);

    expect(
      guard.canActivate(
        createHttpContext({ user: { id: 'u1', role: 'MASTER' } }),
      ),
    ).toBe(true);
  });

  it('forbids a user without a required role', () => {
    reflector.getAllAndOverride.mockReturnValue(['MASTER']);

    expect(() =>
      guard.canActivate(
        createHttpContext({ user: { id: 'u1', role: 'CLIENT' } }),
      ),
    ).toThrow(ForbiddenException);
  });

  it('forbids when there is no user on the request', () => {
    reflector.getAllAndOverride.mockReturnValue(['CLIENT']);

    expect(() => guard.canActivate(createHttpContext({}))).toThrow(
      ForbiddenException,
    );
  });
});
