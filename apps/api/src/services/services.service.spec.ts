import { NotFoundException } from '@nestjs/common';
import type { MastersService } from '../masters/masters.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import {
  createServiceSchema,
  updateServiceSchema,
} from './services.schemas.js';
import { ServicesService } from './services.service.js';

const USER_ID = '6f1c1f9e-1b1a-4c55-9a43-2f5e8c0b1d11';
const MASTER_ID = '0d6b9a3e-7c1f-4f7e-9f63-0d2a7f0b8c21';
const SERVICE_ID = 'a3f0c2d4-5e6f-4a1b-8c9d-0e1f2a3b4c5d';

describe('ServicesService', () => {
  const service = {
    findMany: vi.fn(),
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  };
  const masterProfile = { findUnique: vi.fn() };
  const prisma = { service, masterProfile } as unknown as PrismaService;
  const masters = { getOwnProfileId: vi.fn() };
  const services = new ServicesService(
    prisma,
    masters as unknown as MastersService,
  );

  beforeEach(() => {
    vi.resetAllMocks();
    masters.getOwnProfileId.mockResolvedValue(MASTER_ID);
  });

  it('creates the service for the current master only', async () => {
    await services.create(USER_ID, {
      name: 'Haircut',
      durationMinutes: 45,
      priceCents: 40000,
    });

    expect(service.create.mock.calls[0][0].data.masterId).toBe(MASTER_ID);
  });

  it("returns 404 for another master's service", async () => {
    service.findFirst.mockResolvedValue(null);

    await expect(
      services.update(USER_ID, SERVICE_ID, { name: 'Stolen' }),
    ).rejects.toThrow(NotFoundException);
    expect(service.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: SERVICE_ID, masterId: MASTER_ID },
      }),
    );
    expect(service.update).not.toHaveBeenCalled();
  });

  it('hides a service instead of deleting it', async () => {
    service.findFirst.mockResolvedValue({ id: SERVICE_ID });

    await services.deactivate(USER_ID, SERVICE_ID);

    expect(service.update).toHaveBeenCalledWith({
      where: { id: SERVICE_ID },
      data: { isActive: false },
    });
  });

  it('returns 404 for the public list of an unknown master', async () => {
    masterProfile.findUnique.mockResolvedValue(null);

    await expect(services.listPublic('nobody')).rejects.toThrow(
      NotFoundException,
    );
  });
});

describe('service schemas', () => {
  const valid = { name: 'Haircut', durationMinutes: 45, priceCents: 40000 };

  it('accepts a valid service', () => {
    expect(createServiceSchema.safeParse(valid).success).toBe(true);
  });

  it.each([
    ['a duration off the 5-minute grid', { durationMinutes: 47 }],
    ['a duration longer than 8 hours', { durationMinutes: 485 }],
    ['a fractional price', { priceCents: 399.5 }],
    ['a negative price', { priceCents: -1 }],
    ['an unknown currency', { currency: 'BTC' }],
  ])('rejects %s', (_case, override) => {
    expect(
      createServiceSchema.safeParse({ ...valid, ...override }).success,
    ).toBe(false);
  });

  it('rejects an empty update', () => {
    expect(updateServiceSchema.safeParse({}).success).toBe(false);
  });
});
