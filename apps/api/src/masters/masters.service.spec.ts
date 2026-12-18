import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { MastersService } from './masters.service.js';

const USER_ID = '6f1c1f9e-1b1a-4c55-9a43-2f5e8c0b1d11';

const uniqueViolation = () =>
  new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'test',
  });

describe('MastersService', () => {
  const masterProfile = {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  };
  const prisma = { masterProfile } as unknown as PrismaService;
  const service = new MastersService(prisma);

  const dto = { displayName: 'Олег Барбер', specialty: 'Barber' };

  beforeEach(() => {
    vi.resetAllMocks();
    masterProfile.findMany.mockResolvedValue([]);
    masterProfile.create.mockImplementation(({ data }) =>
      Promise.resolve({ id: 'profile-id', ...data }),
    );
  });

  describe('create', () => {
    it('generates a slug from the display name', async () => {
      masterProfile.findUnique.mockResolvedValue(null);

      await service.create(USER_ID, dto);

      expect(masterProfile.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            slug: 'oleh-barber',
            userId: USER_ID,
          }),
        }),
      );
    });

    it('adds a number when the slug is taken', async () => {
      masterProfile.findUnique.mockResolvedValue(null);
      masterProfile.findMany.mockResolvedValue([{ slug: 'oleh-barber' }]);

      await service.create(USER_ID, dto);

      expect(masterProfile.create.mock.calls[0][0].data.slug).toBe(
        'oleh-barber-2',
      );
    });

    it('uses a custom slug as is', async () => {
      masterProfile.findUnique.mockResolvedValue(null);

      await service.create(USER_ID, { ...dto, slug: 'best-barber' });

      expect(masterProfile.findMany).not.toHaveBeenCalled();
      expect(masterProfile.create.mock.calls[0][0].data.slug).toBe(
        'best-barber',
      );
    });

    it('falls back to "master" when the name has no letters', async () => {
      masterProfile.findUnique.mockResolvedValue(null);

      await service.create(USER_ID, { ...dto, displayName: '💅✨' });

      expect(masterProfile.create.mock.calls[0][0].data.slug).toBe('master');
    });

    it('returns 409 when the user already has a profile', async () => {
      masterProfile.findUnique.mockResolvedValue({ id: 'profile-id' });

      await expect(service.create(USER_ID, dto)).rejects.toThrow(
        ConflictException,
      );
      expect(masterProfile.create).not.toHaveBeenCalled();
    });

    it('returns 409 when a custom slug is taken', async () => {
      masterProfile.findUnique.mockResolvedValue(null);
      masterProfile.create.mockRejectedValue(uniqueViolation());

      await expect(
        service.create(USER_ID, { ...dto, slug: 'best-barber' }),
      ).rejects.toThrow('This slug is already taken');
      expect(masterProfile.create).toHaveBeenCalledTimes(1);
    });

    it('retries a generated slug that lost a race', async () => {
      masterProfile.findUnique.mockResolvedValue(null);
      masterProfile.findMany
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([{ slug: 'oleh-barber' }]);
      masterProfile.create
        .mockRejectedValueOnce(uniqueViolation())
        .mockImplementationOnce(({ data }) => Promise.resolve(data));

      const profile = await service.create(USER_ID, dto);

      expect(profile.slug).toBe('oleh-barber-2');
    });
  });

  describe('findOwn', () => {
    it('returns 404 when there is no profile yet', async () => {
      masterProfile.findUnique.mockResolvedValue(null);

      await expect(service.findOwn(USER_ID)).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('returns 409 when the new slug is taken', async () => {
      masterProfile.findUnique.mockResolvedValue({ id: 'profile-id' });
      masterProfile.update.mockRejectedValue(uniqueViolation());

      await expect(
        service.update(USER_ID, { slug: 'taken-slug' }),
      ).rejects.toThrow(ConflictException);
    });

    it('returns 404 when there is no profile yet', async () => {
      masterProfile.findUnique.mockResolvedValue(null);

      await expect(service.update(USER_ID, { bio: 'Hello' })).rejects.toThrow(
        NotFoundException,
      );
      expect(masterProfile.update).not.toHaveBeenCalled();
    });
  });

  describe('findPublicBySlug', () => {
    it('looks up the slug in lower case', async () => {
      masterProfile.findUnique.mockResolvedValue({ slug: 'oleh-barber' });

      await service.findPublicBySlug('Oleh-Barber');

      expect(masterProfile.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { slug: 'oleh-barber' } }),
      );
    });

    it('returns 404 for an unknown slug', async () => {
      masterProfile.findUnique.mockResolvedValue(null);

      await expect(service.findPublicBySlug('nobody')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
