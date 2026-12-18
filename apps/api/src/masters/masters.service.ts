import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  CreateMasterProfileDto,
  UpdateMasterProfileDto,
} from './masters.schemas.js';
import { nextFreeSlug, SLUG_MIN_LENGTH, slugify } from './slug.js';

/** What the master sees about their own profile. userId is never sent: it is in the token. */
const ownProfileSelect = {
  id: true,
  slug: true,
  displayName: true,
  specialty: true,
  bio: true,
  city: true,
  avatarUrl: true,
  timezone: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.MasterProfileSelect;

/** The public page: profile, active services and the weekly schedule. */
const publicProfileSelect = {
  id: true,
  slug: true,
  displayName: true,
  specialty: true,
  bio: true,
  city: true,
  avatarUrl: true,
  timezone: true,
  services: {
    where: { isActive: true },
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      name: true,
      description: true,
      durationMinutes: true,
      priceCents: true,
      currency: true,
    },
  },
  workingHours: {
    orderBy: [{ dayOfWeek: 'asc' }, { startMinute: 'asc' }],
    select: { dayOfWeek: true, startMinute: true, endMinute: true },
  },
} satisfies Prisma.MasterProfileSelect;

export type OwnMasterProfile = Prisma.MasterProfileGetPayload<{
  select: typeof ownProfileSelect;
}>;
export type PublicMasterProfile = Prisma.MasterProfileGetPayload<{
  select: typeof publicProfileSelect;
}>;

/** A generated slug can lose a race with another master of the same name; then we pick again. */
const SLUG_ATTEMPTS = 3;

@Injectable()
export class MastersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    userId: string,
    dto: CreateMasterProfileDto,
  ): Promise<OwnMasterProfile> {
    if (await this.hasProfile(userId)) {
      throw new ConflictException('You already have a master profile');
    }

    const { slug: customSlug, ...data } = dto;

    for (let attempt = 1; ; attempt++) {
      const slug = customSlug ?? (await this.generateSlug(dto.displayName));
      try {
        return await this.prisma.masterProfile.create({
          data: { ...data, slug, userId },
          select: ownProfileSelect,
        });
      } catch (error) {
        if (!isUniqueViolation(error)) {
          throw error;
        }
        // Either the same user sent two requests at once, or the slug is taken.
        if (await this.hasProfile(userId)) {
          throw new ConflictException('You already have a master profile');
        }
        if (customSlug || attempt >= SLUG_ATTEMPTS) {
          throw new ConflictException('This slug is already taken');
        }
      }
    }
  }

  async findOwn(userId: string): Promise<OwnMasterProfile> {
    const profile = await this.prisma.masterProfile.findUnique({
      where: { userId },
      select: ownProfileSelect,
    });
    if (!profile) {
      throw new NotFoundException('Create your master profile first');
    }
    return profile;
  }

  async update(
    userId: string,
    dto: UpdateMasterProfileDto,
  ): Promise<OwnMasterProfile> {
    // Gives a clear 404 instead of Prisma's "record not found" error.
    await this.findOwn(userId);

    try {
      // The slug does not follow displayName on purpose: shared links must keep working.
      return await this.prisma.masterProfile.update({
        where: { userId },
        data: dto,
        select: ownProfileSelect,
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('This slug is already taken');
      }
      throw error;
    }
  }

  async findPublicBySlug(slug: string): Promise<PublicMasterProfile> {
    const profile = await this.prisma.masterProfile.findUnique({
      where: { slug: slug.toLowerCase() },
      select: publicProfileSelect,
    });
    if (!profile) {
      throw new NotFoundException('Master not found');
    }
    return profile;
  }

  /** For routes under /masters/me/...: the master's profile id, or 404 if there is none. */
  async getOwnProfileId(userId: string): Promise<string> {
    const profile = await this.prisma.masterProfile.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!profile) {
      throw new NotFoundException('Create your master profile first');
    }
    return profile.id;
  }

  private async hasProfile(userId: string): Promise<boolean> {
    const profile = await this.prisma.masterProfile.findUnique({
      where: { userId },
      select: { id: true },
    });
    return profile !== null;
  }

  private async generateSlug(displayName: string): Promise<string> {
    let base = slugify(displayName);
    if (base.length < SLUG_MIN_LENGTH) {
      // e.g. a name made only of emoji or symbols
      base = base ? `master-${base}` : 'master';
    }

    const taken = await this.prisma.masterProfile.findMany({
      where: { slug: { startsWith: base } },
      select: { slug: true },
    });
    return nextFreeSlug(
      base,
      taken.map((profile) => profile.slug),
    );
  }
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}
