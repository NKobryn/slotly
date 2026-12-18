import { SetMetadata } from '@nestjs/common';
import type { Role } from '../../generated/prisma/client.js';

export const ROLES_KEY = 'roles';

/** Allows the route only for users with one of the given roles, e.g. @Roles('MASTER'). */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
