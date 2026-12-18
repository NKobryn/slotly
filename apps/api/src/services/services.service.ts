import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { MastersService } from '../masters/masters.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateServiceDto, UpdateServiceDto } from './services.schemas.js';

/** What clients see on the master's page. */
const publicServiceSelect = {
  id: true,
  name: true,
  description: true,
  durationMinutes: true,
  priceCents: true,
  currency: true,
} satisfies Prisma.ServiceSelect;

/** What the master sees in their dashboard: hidden services too. */
const ownServiceSelect = {
  ...publicServiceSelect,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.ServiceSelect;

export type PublicService = Prisma.ServiceGetPayload<{
  select: typeof publicServiceSelect;
}>;
export type OwnService = Prisma.ServiceGetPayload<{
  select: typeof ownServiceSelect;
}>;

@Injectable()
export class ServicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly masters: MastersService,
  ) {}

  async listPublic(slug: string): Promise<PublicService[]> {
    const master = await this.prisma.masterProfile.findUnique({
      where: { slug: slug.toLowerCase() },
      select: {
        services: {
          where: { isActive: true },
          orderBy: { createdAt: 'asc' },
          select: publicServiceSelect,
        },
      },
    });
    if (!master) {
      throw new NotFoundException('Master not found');
    }
    return master.services;
  }

  async listOwn(userId: string): Promise<OwnService[]> {
    const masterId = await this.masters.getOwnProfileId(userId);
    return this.prisma.service.findMany({
      where: { masterId },
      orderBy: { createdAt: 'asc' },
      select: ownServiceSelect,
    });
  }

  async create(userId: string, dto: CreateServiceDto): Promise<OwnService> {
    const masterId = await this.masters.getOwnProfileId(userId);
    return this.prisma.service.create({
      data: { ...dto, masterId },
      select: ownServiceSelect,
    });
  }

  async update(
    userId: string,
    serviceId: string,
    dto: UpdateServiceDto,
  ): Promise<OwnService> {
    const masterId = await this.masters.getOwnProfileId(userId);
    await this.ensureOwned(masterId, serviceId);
    return this.prisma.service.update({
      where: { id: serviceId },
      data: dto,
      select: ownServiceSelect,
    });
  }

  /**
   * Hides the service instead of deleting it: past bookings still point to it
   * (and the database forbids deleting a service that has bookings).
   * The master can bring it back with PATCH { isActive: true }.
   */
  async deactivate(userId: string, serviceId: string): Promise<void> {
    const masterId = await this.masters.getOwnProfileId(userId);
    await this.ensureOwned(masterId, serviceId);
    await this.prisma.service.update({
      where: { id: serviceId },
      data: { isActive: false },
    });
  }

  /**
   * Someone else's service gets the same 404 as a missing one,
   * so ids of other masters' services can't be probed.
   */
  private async ensureOwned(
    masterId: string,
    serviceId: string,
  ): Promise<void> {
    const service = await this.prisma.service.findFirst({
      where: { id: serviceId, masterId },
      select: { id: true },
    });
    if (!service) {
      throw new NotFoundException('Service not found');
    }
  }
}
