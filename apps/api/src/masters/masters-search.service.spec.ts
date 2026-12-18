import type { PrismaService } from '../prisma/prisma.service.js';
import {
  buildSearchWhere,
  escapeLikePattern,
  MastersSearchService,
} from './masters-search.service.js';
import { searchMastersSchema } from './masters.schemas.js';

describe('buildSearchWhere', () => {
  it('only shows masters with at least one active service', () => {
    expect(buildSearchWhere({})).toEqual({
      services: { some: { isActive: true } },
    });
  });

  it('filters by specialty and city ignoring letter case', () => {
    expect(
      buildSearchWhere({ specialty: 'barber', city: 'lviv' }),
    ).toMatchObject({
      specialty: { equals: 'barber', mode: 'insensitive' },
      city: { equals: 'lviv', mode: 'insensitive' },
    });
  });

  it('searches the text in the name, specialty and active service names', () => {
    const where = buildSearchWhere({ q: 'manicure' });

    expect(where.OR).toHaveLength(3);
    expect(where.OR?.[2]).toEqual({
      services: {
        some: {
          isActive: true,
          name: { contains: 'manicure', mode: 'insensitive' },
        },
      },
    });
  });
});

describe('escapeLikePattern', () => {
  it('escapes LIKE wildcards and the escape character itself', () => {
    expect(escapeLikePattern('50%_off\\')).toBe('50\\%\\_off\\\\');
  });

  it('is used for every filter', () => {
    expect(buildSearchWhere({ q: '%', city: '_' })).toMatchObject({
      city: { equals: '\\_' },
      OR: expect.arrayContaining([
        { displayName: { contains: '\\%', mode: 'insensitive' } },
      ]),
    });
  });
});

describe('searchMastersSchema', () => {
  it('uses page 1 and 20 items by default', () => {
    expect(searchMastersSchema.parse({})).toEqual({ page: 1, limit: 20 });
  });

  it('turns query string numbers into numbers', () => {
    expect(searchMastersSchema.parse({ page: '3', limit: '10' })).toMatchObject(
      {
        page: 3,
        limit: 10,
      },
    );
  });

  it('treats empty filters from a form as no filter', () => {
    expect(searchMastersSchema.parse({ city: '  ', q: '' })).toEqual({
      page: 1,
      limit: 20,
    });
  });

  it.each([
    ['page 0', { page: '0' }],
    ['a fractional page', { page: '1.5' }],
    ['more than 50 items', { limit: '51' }],
    ['a page that is not a number', { page: 'abc' }],
  ])('rejects %s', (_case, query) => {
    expect(searchMastersSchema.safeParse(query).success).toBe(false);
  });
});

describe('MastersSearchService', () => {
  const masterProfile = { count: vi.fn(), findMany: vi.fn() };
  const prisma = {
    masterProfile,
    $transaction: (queries: Promise<unknown>[]) => Promise.all(queries),
  } as unknown as PrismaService;
  const service = new MastersSearchService(prisma);

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('skips the previous pages and counts the total pages', async () => {
    masterProfile.count.mockResolvedValue(45);
    masterProfile.findMany.mockResolvedValue([]);

    const result = await service.search({ page: 3, limit: 20 });

    expect(masterProfile.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 40, take: 20 }),
    );
    expect(result).toMatchObject({
      page: 3,
      limit: 20,
      total: 45,
      totalPages: 3,
    });
  });

  it('shows the cheapest active service as "price from"', async () => {
    masterProfile.count.mockResolvedValue(1);
    masterProfile.findMany.mockResolvedValue([
      {
        id: 'id',
        slug: 'oleh-barber',
        displayName: 'Oleh',
        specialty: 'Barber',
        city: 'Lviv',
        avatarUrl: null,
        services: [{ priceCents: 40000, currency: 'UAH' }],
      },
    ]);

    const { items } = await service.search({ page: 1, limit: 20 });

    expect(items[0]).not.toHaveProperty('services');
    expect(items[0].priceFrom).toEqual({ priceCents: 40000, currency: 'UAH' });
  });
});
