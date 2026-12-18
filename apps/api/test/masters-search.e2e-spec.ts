import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './utils/create-test-app.js';

// Needs a running database: `npm run db:up` from the repo root.
describe('Masters search (e2e)', () => {
  let app: INestApplication;
  const runId = Date.now();
  // Own prefix: e2e files run in parallel and clean up their users by prefix.
  const prefix = `e2e-search-${runId}-`;
  const email = (name: string) => `${prefix}${name}@example.com`;
  // A city that exists only in this run, so other data in the database doesn't interfere.
  const city = `Testcity ${runId}`;

  const api = () => request(app.getHttpServer());
  const search = (query: Record<string, string | number>) =>
    api()
      .get('/api/masters')
      .query({ city, ...query });

  async function createMaster(
    name: string,
    profile: { displayName: string; specialty: string; city?: string },
    services: { name: string; priceCents: number; isActive?: boolean }[],
  ) {
    const res = await api()
      .post('/api/auth/register')
      .send({
        email: email(name),
        password: 'supersecret123',
        name,
        role: 'MASTER',
      })
      .expect(201);
    const token = `Bearer ${res.body.accessToken as string}`;

    await api()
      .post('/api/masters/me')
      .set('Authorization', token)
      .send({ city, ...profile })
      .expect(201);

    for (const { isActive, ...service } of services) {
      const created = await api()
        .post('/api/masters/me/services')
        .set('Authorization', token)
        .send({ ...service, durationMinutes: 60 })
        .expect(201);
      if (isActive === false) {
        await api()
          .delete(`/api/masters/me/services/${created.body.id as string}`)
          .set('Authorization', token)
          .expect(204);
      }
    }
  }

  beforeAll(async () => {
    app = await createTestApp();
    await createMaster(
      'oleh',
      { displayName: 'Oleh Barber', specialty: 'Barber' },
      [
        { name: 'Haircut', priceCents: 40000 },
        { name: 'Beard trim', priceCents: 25000 },
      ],
    );
    await createMaster(
      'iryna',
      { displayName: 'Iryna Nails', specialty: 'Nails' },
      [{ name: 'Manicure', priceCents: 55000 }],
    );
    await createMaster(
      'anna',
      { displayName: 'Anna English', specialty: 'Tutor' },
      [
        { name: 'English lesson', priceCents: 35000 },
        { name: 'Cheap old lesson', priceCents: 100, isActive: false },
      ],
    );
    await createMaster(
      'empty',
      { displayName: 'Empty Profile', specialty: 'Barber' },
      [],
    );
    await createMaster(
      'hidden',
      { displayName: 'Hidden Services', specialty: 'Barber' },
      [{ name: 'Gone', priceCents: 1000, isActive: false }],
    );
  });

  afterAll(async () => {
    await app
      .get(PrismaService)
      .user.deleteMany({ where: { email: { startsWith: prefix } } });
    await app.close();
  });

  const names = (res: request.Response) =>
    (res.body.items as { displayName: string }[]).map((m) => m.displayName);

  it('is public and sorted by name, without masters that have no active services', async () => {
    const res = await search({}).expect(200);

    expect(names(res)).toEqual(['Anna English', 'Iryna Nails', 'Oleh Barber']);
    expect(res.body).toMatchObject({
      page: 1,
      limit: 20,
      total: 3,
      totalPages: 1,
    });
  });

  it('shows the cheapest active service as "price from"', async () => {
    const res = await search({}).expect(200);
    const [anna, , oleh] = res.body.items;

    expect(oleh.priceFrom).toEqual({ priceCents: 25000, currency: 'UAH' });
    // The hidden 1.00 UAH lesson doesn't count.
    expect(anna.priceFrom.priceCents).toBe(35000);
  });

  it('filters by specialty in any letter case', async () => {
    const res = await search({ specialty: 'BARBER' }).expect(200);

    expect(names(res)).toEqual(['Oleh Barber']);
  });

  it('finds a master by a service name', async () => {
    const res = await search({ q: 'manic' }).expect(200);

    expect(names(res)).toEqual(['Iryna Nails']);
  });

  it('does not find a master by a hidden service', async () => {
    const res = await search({ q: 'cheap old' }).expect(200);

    expect(res.body.items).toEqual([]);
  });

  it('treats % and _ as plain characters, not wildcards', async () => {
    const res = await search({ q: '%' }).expect(200);

    expect(res.body.total).toBe(0);
  });

  it('treats % in the specialty filter as a plain character', async () => {
    const res = await search({ specialty: '%' }).expect(200);

    expect(res.body.total).toBe(0);
  });

  it('splits results into pages', async () => {
    const first = await search({ limit: 2 }).expect(200);
    const second = await search({ limit: 2, page: 2 }).expect(200);

    expect(names(first)).toEqual(['Anna English', 'Iryna Nails']);
    expect(names(second)).toEqual(['Oleh Barber']);
    expect(second.body).toMatchObject({ total: 3, totalPages: 2 });
  });

  it('returns an empty page after the last one', async () => {
    const res = await search({ page: 5 }).expect(200);

    expect(res.body).toMatchObject({ items: [], total: 3 });
  });

  it('returns 400 for a limit over 50', async () => {
    await search({ limit: 51 }).expect(400);
  });
});
