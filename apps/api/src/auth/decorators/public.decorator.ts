import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Every route requires a valid JWT by default (secure by default).
 * Mark a controller or a handler with @Public() to opt out.
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
