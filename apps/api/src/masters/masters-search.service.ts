import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { SearchMastersQuery } from './masters.schemas.js';

const catalogCardSelect = {
  id: true,
  slug: true,
  displayName: true,
  specialty: true,
  city: true,
  avatarUrl: true,
  // The cheapest active service, for the "from 400 UAH" label on the card.
  services: {
    where: { isActive: true },
    orderBy: { priceCents: 'asc' },
    take: 1,
    select: { priceCents: true, currency: true },
  },
} satisfies Prisma.MasterProfileSelect;

export interface MasterCard {
  id: string;
  slug: string;
  displayName: string;
  specialty: string;
  city: string | null;
  avatarUrl: string | null;
  priceFrom: { priceCents: number; currency: string };
}

type SearchFilters = Partial<
  Pick<SearchMastersQuery, 'q' | 'specialty' | 'city'>
>;
type SearchParams = SearchFilters & Pick<SearchMastersQuery, 'page' | 'limit'>;

export interface Page<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

@Injectable()
export class MastersSearchService {
  constructor(private readonly prisma: PrismaService) {}

  async search(query: SearchParams): Promise<Page<MasterCard>> {
    const { page, limit } = query;
    const where = buildSearchWhere(query);

    // One transaction, so the count and the page come from the same snapshot.
    const [total, profiles] = await this.prisma.$transaction([
      this.prisma.masterProfile.count({ where }),
      this.prisma.masterProfile.findMany({
        where,
        // id as a tie-breaker keeps the order stable between pages.
        orderBy: [{ displayName: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
        select: catalogCardSelect,
      }),
    ]);

    return {
      items: profiles.map(({ services, ...profile }) => ({
        ...profile,
        // Never empty: the filter below only finds masters with an active service.
        priceFrom: services[0],
      })),
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    };
  }
}

/** Exported for unit tests: the filter is the part worth checking in isolation. */
export function buildSearchWhere(
  query: SearchFilters,
): Prisma.MasterProfileWhereInput {
  const [q, specialty, city] = [query.q, query.specialty, query.city].map(
    (value) => value && escapeLikePattern(value),
  );
  return {
    // A profile without active services can't be booked, so it stays out of the catalog.
    services: { some: { isActive: true } },
    ...(specialty && { specialty: { equals: specialty, mode: 'insensitive' } }),
    ...(city && { city: { equals: city, mode: 'insensitive' } }),
    ...(q && {
      OR: [
        { displayName: { contains: q, mode: 'insensitive' } },
        { specialty: { contains: q, mode: 'insensitive' } },
        {
          services: {
            some: {
              isActive: true,
              name: { contains: q, mode: 'insensitive' },
            },
          },
        },
      ],
    }),
  };
}

/**
 * With mode: 'insensitive' Prisma turns both `contains` and `equals` into Postgres ILIKE
 * and passes the text as is, so "%" would match everything and "_" any character.
 * Escaping makes them plain characters.
 */
export function escapeLikePattern(text: string): string {
  return text.replace(/[\\%_]/g, '\\$&');
}
