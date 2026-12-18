import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './utils/create-test-app.js';

// Needs a running database: `npm run db:up` from the repo root.
describe('Masters (e2e)', () => {
  let app: INestApplication;
  const runId = Date.now();
  // Own prefix: e2e files run in parallel and clean up their users by prefix.
  const prefix = `e2e-masters-${runId}-`;
  const email = (name: string) => `${prefix}${name}@example.com`;

  const api = () => request(app.getHttpServer());

  async function signUp(name: string, role: 'CLIENT' | 'MASTER') {
    const res = await api()
      .post('/api/auth/register')
      .send({ email: email(name), password: 'supersecret123', name, role })
      .expect(201);
    return `Bearer ${res.body.accessToken as string}`;
  }

  const profile = {
    displayName: 'Олег Барбер',
    specialty: 'Barber',
    city: 'Lviv',
    bio: 'Classic and modern haircuts',
  };

  let master: string;
  let slug: string;

  beforeAll(async () => {
    app = await createTestApp();
    master = await signUp('master', 'MASTER');
  });

  afterAll(async () => {
    // Profiles, services and hours are removed by ON DELETE CASCADE.
    await app
      .get(PrismaService)
      .user.deleteMany({ where: { email: { startsWith: prefix } } });
    await app.close();
  });

  describe('POST /api/masters/me', () => {
    it('returns 401 without a token', async () => {
      await api().post('/api/masters/me').send(profile).expect(401);
    });

    it('returns 403 for a client', async () => {
      const client = await signUp('client', 'CLIENT');

      await api()
        .post('/api/masters/me')
        .set('Authorization', client)
        .send(profile)
        .expect(403);
    });

    it('returns 400 for invalid data', async () => {
      const res = await api()
        .post('/api/masters/me')
        .set('Authorization', master)
        .send({ displayName: 'A', timezone: 'Mars/Olympus' })
        .expect(400);

      expect(JSON.stringify(res.body)).toMatch(/specialty|timezone/i);
    });

    it('creates a profile with a slug made from the name', async () => {
      const res = await api()
        .post('/api/masters/me')
        .set('Authorization', master)
        .send(profile)
        .expect(201);

      slug = res.body.slug;
      expect(slug).toMatch(/^oleh-barber(-\d+)?$/);
      expect(res.body).toMatchObject({
        displayName: 'Олег Барбер',
        timezone: 'Europe/Kyiv',
      });
      expect(res.body).not.toHaveProperty('userId');
    });

    it('returns 409 for a second profile', async () => {
      await api()
        .post('/api/masters/me')
        .set('Authorization', master)
        .send(profile)
        .expect(409);
    });

    it('returns 409 for a custom slug that is taken', async () => {
      const other = await signUp('other-master', 'MASTER');

      await api()
        .post('/api/masters/me')
        .set('Authorization', other)
        .send({ ...profile, slug })
        .expect(409);
    });
  });

  describe('GET /api/masters/me', () => {
    it('returns the own profile', async () => {
      const res = await api()
        .get('/api/masters/me')
        .set('Authorization', master)
        .expect(200);

      expect(res.body.slug).toBe(slug);
    });

    it('returns 404 before the profile is created', async () => {
      const newMaster = await signUp('new-master', 'MASTER');

      await api()
        .get('/api/masters/me')
        .set('Authorization', newMaster)
        .expect(404);
    });
  });

  describe('PATCH /api/masters/me', () => {
    it('updates only the sent fields and keeps the slug', async () => {
      const res = await api()
        .patch('/api/masters/me')
        .set('Authorization', master)
        .send({ displayName: 'Oleh the Barber', city: null })
        .expect(200);

      expect(res.body).toMatchObject({
        displayName: 'Oleh the Barber',
        city: null,
        specialty: 'Barber',
        slug,
      });
    });

    it('returns 400 for an empty body', async () => {
      await api()
        .patch('/api/masters/me')
        .set('Authorization', master)
        .send({})
        .expect(400);
    });

    it('returns 400 for a reserved slug', async () => {
      await api()
        .patch('/api/masters/me')
        .set('Authorization', master)
        .send({ slug: 'me' })
        .expect(400);
    });
  });

  describe('GET /api/masters/:slug', () => {
    it('is public and shows active services and working hours', async () => {
      const prisma = app.get(PrismaService);
      const { id: masterId } = await prisma.masterProfile.findUniqueOrThrow({
        where: { slug },
      });
      await prisma.service.createMany({
        data: [
          { masterId, name: 'Haircut', durationMinutes: 45, priceCents: 40000 },
          {
            masterId,
            name: 'Old service',
            durationMinutes: 30,
            priceCents: 10000,
            isActive: false,
          },
        ],
      });
      await prisma.workingHours.createMany({
        data: [
          { masterId, dayOfWeek: 2, startMinute: 600, endMinute: 1080 },
          { masterId, dayOfWeek: 1, startMinute: 540, endMinute: 780 },
        ],
      });

      const res = await api().get(`/api/masters/${slug}`).expect(200);

      expect(res.body.services).toEqual([
        expect.objectContaining({ name: 'Haircut', priceCents: 40000 }),
      ]);
      expect(
        res.body.workingHours.map((h: { dayOfWeek: number }) => h.dayOfWeek),
      ).toEqual([1, 2]);
      expect(res.body).not.toHaveProperty('userId');
    });

    it('finds the slug in any letter case', async () => {
      await api().get(`/api/masters/${slug.toUpperCase()}`).expect(200);
    });

    it('returns 404 for an unknown slug', async () => {
      await api().get(`/api/masters/nobody-${runId}`).expect(404);
    });
  });
});
