import { Injectable } from '@nestjs/common';
import type { Role, User } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** User without secrets: the only shape that may leave the API. */
export type PublicUser = Omit<User, 'passwordHash'>;

export interface CreateUserData {
  email: string;
  passwordHash: string;
  name: string;
  phone?: string;
  role: Role;
}

const publicUserSelect = {
  id: true,
  email: true,
  name: true,
  phone: true,
  role: true,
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
