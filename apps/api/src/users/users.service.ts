import { Injectable } from '@nestjs/common';
import type { Role, User } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** User without secrets: the only shape that may leave the API. */
export type PublicUser = Omit<User, 'passwordHash'>;

export interface CreateUserData {
  email: string;
  /** Null for an account that signs in only with Google or Facebook. */
  passwordHash: string | null;
  name: string;
  phone?: string;
  role: Role;
  emailVerifiedAt?: Date;
}

const publicUserSelect = {
  id: true,
  email: true,
  name: true,
  phone: true,
  role: true,
  emailVerifiedAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  /** Includes passwordHash: use only for credential checks. */
  findByEmailWithPassword(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({
      where: { email: normalizeEmail(email) },
    });
  }

  findById(id: string): Promise<PublicUser | null> {
    return this.prisma.user.findUnique({
      where: { id },
      select: publicUserSelect,
    });
  }

  findByEmail(email: string): Promise<PublicUser | null> {
    return this.prisma.user.findUnique({
      where: { email: normalizeEmail(email) },
      select: publicUserSelect,
    });
  }

  /** Keeps the first confirmation time if the address was already confirmed. */
  async markEmailVerified(id: string, at = new Date()): Promise<PublicUser> {
    await this.prisma.user.updateMany({
      where: { id, emailVerifiedAt: null },
      data: { emailVerifiedAt: at },
    });
    return this.prisma.user.findUniqueOrThrow({
      where: { id },
      select: publicUserSelect,
    });
  }

  create(data: CreateUserData): Promise<PublicUser> {
    return this.prisma.user.create({
      data: { ...data, email: normalizeEmail(data.email) },
      select: publicUserSelect,
    });
  }
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
