import type { Request } from 'express';
import type { Role } from '../generated/prisma/client.js';
import type { PublicUser } from '../users/users.service.js';

/** What we put inside the JWT. Keep it small: it travels with every request. */
export interface JwtPayload {
  sub: string;
  role: Role;
}

/** Attached to `request.user` by the auth guard. */
export interface AuthUser {
  id: string;
  role: Role;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

export interface AuthResponse {
  accessToken: string;
  user: PublicUser;
}
