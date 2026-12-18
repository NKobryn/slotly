import { UnauthorizedException } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { AuthenticatedRequest } from '../auth.types.js';
import { extractBearerToken, JwtAuthGuard } from './jwt-auth.guard.js';
import { createHttpContext } from '../../../test/utils/execution-context.js';

describe('extractBearerToken', () => {
  it('reads the token from a Bearer header', () => {
    expect(extractBearerToken('Bearer abc.def.ghi')).toBe('abc.def.ghi');
  });

  it.each([undefined, '', 'Bearer', 'Basic abc', 'abc.def.ghi'])(
    'returns undefined for %j',
    (header) => {
      expect(extractBearerToken(header)).toBeUndefined();
    },
  );
});

describe('JwtAuthGuard', () => {
  const jwt = new JwtService({
    secret: 'test-secret-that-is-at-least-32-chars',
  });
  const reflector = { getAllAndOverride: vi.fn() };
  const guard = new JwtAuthGuard(jwt, reflector as unknown as Reflector);

  beforeEach(() => {
    reflector.getAllAndOverride.mockReturnValue(false);
  });

  it('lets @Public() routes through without a token', async () => {
    reflector.getAllAndOverride.mockReturnValue(true);

    await expect(
      guard.canActivate(createHttpContext({ headers: {} })),
    ).resolves.toBe(true);
  });

  it('rejects a request without a token', async () => {
    await expect(
      guard.canActivate(createHttpContext({ headers: {} })),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a token signed with another secret', async () => {
    const foreign = new JwtService({
      secret: 'another-secret-that-is-32-chars-long',
    });
    const token = await foreign.signAsync({ sub: 'user-1', role: 'CLIENT' });

    await expect(
      guard.canActivate(
        createHttpContext({ headers: { authorization: `Bearer ${token}` } }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects an expired token', async () => {
    const token = await jwt.signAsync(
      { sub: 'user-1', role: 'CLIENT' },
      { expiresIn: -10 },
    );

    await expect(
      guard.canActivate(
        createHttpContext({ headers: { authorization: `Bearer ${token}` } }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('attaches the user to the request for a valid token', async () => {
    const token = await jwt.signAsync({ sub: 'user-1', role: 'MASTER' });
    const request: Partial<AuthenticatedRequest> = {
      headers: { authorization: `Bearer ${token}` },
    };

    await expect(guard.canActivate(createHttpContext(request))).resolves.toBe(
      true,
    );
    expect(request.user).toEqual({ id: 'user-1', role: 'MASTER' });
  });
});
