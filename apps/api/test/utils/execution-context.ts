import type { ExecutionContext } from '@nestjs/common';
import type { AuthenticatedRequest } from '../../src/auth/auth.types.js';

/** Minimal ExecutionContext for testing guards without spinning up an app. */
export function createHttpContext(
  request: Partial<AuthenticatedRequest>,
): ExecutionContext {
  return {
    getHandler: () => function handler() {},
    getClass: () => class TestController {},
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => ({}),
      getNext: () => () => {},
    }),
  } as unknown as ExecutionContext;
}
