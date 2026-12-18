import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './utils/create-test-app.js';

// Needs a running database: `npm run db:up` from the repo root.
describe('Services (e2e)', () => {
  let app: INestApplication;
  const runId = Date.now();
  // Own prefix: e2e files run in parallel and clean up their users by prefix.
  const prefix = `e2e-services-${runId}-`;
  const email = (name: string) => `${prefix}${name}@example.com`;

  const api = () => request(app.getHttpServer());

  async function signUp(name: string, role: 'CLIENT' | 'MASTER') {
    const res = await api()
      .post('/api/auth/register')
      .send({ email: email(name), password: 'supersecret123', name, role })
      .expect(201);
    return `Bearer ${res.body.accessToken as string}`;
  }

  async function createProfile(token: string, displayName: string) {
    const res = await api()
      .post('/api/masters/me')
      .set('Authorization', token)
      .send({ displayName, specialty: 'Barber' })
      .expect(201);
    return res.body.slug as string;
  }

  const haircut = { name: 'Haircut', durationMinutes: 45, priceCents: 40000 };

  let master: string;
  let otherMaster: string;
  let slug: string;
  let serviceId: string;

  beforeAll(async () => {
    app = await createTestApp();
    master = await signUp('master', 'MASTER');
    otherMaster = await signUp('other', 'MASTER');
    slug = await createProfile(master, `Services Test ${runId}`);
    await createProfile(otherMaster, `Other Services Test ${runId}`);
  });

  afterAll(async () => {
    // Profiles and services are removed by ON DELETE CASCADE.
    await app
      .get(PrismaService)
      .user.deleteMany({ where: { email: { startsWith: prefix } } });
    await app.close();
  });

  describe('POST /api/masters/me/services', () => {
    it('creates a service with UAH by default', async () => {
      const res = await api()
        .post('/api/masters/me/services')
        .set('Authorization', master)
        .send(haircut)
        .expect(201);

      serviceId = res.body.id;
      expect(res.body).toMatchObject({
        ...haircut,
        currency: 'UAH',
        isActive: true,
      });
    });

    it('returns 400 for a duration off the 5-minute grid', async () => {
      await api()
        .post('/api/masters/me/services')
        .set('Authorization', master)
        .send({ ...haircut, durationMinutes: 47 })
        .expect(400);
    });

    it('returns 403 for a client', async () => {
      const client = await signUp('client', 'CLIENT');

      await api()
        .post('/api/masters/me/services')
        .set('Authorization', client)
        .send(haircut)
        .expect(403);
    });

    it('returns 404 for a master without a profile', async () => {
      const noProfile = await signUp('no-profile', 'MASTER');

      await api()
        .post('/api/masters/me/services')
        .set('Authorization', noProfile)
        .send(haircut)
        .expect(404);
    });
  });

  describe('PATCH /api/masters/me/services/:id', () => {
    it('updates the price', async () => {
      const res = await api()
        .patch(`/api/masters/me/services/${serviceId}`)
        .set('Authorization', master)
        .send({ priceCents: 45000 })
        .expect(200);

      expect(res.body.priceCents).toBe(45000);
    });

    it("returns 404 for another master's service", async () => {
      await api()
        .patch(`/api/masters/me/services/${serviceId}`)
        .set('Authorization', otherMaster)
        .send({ priceCents: 1 })
        .expect(404);
    });

    it('returns 400 for an id that is not a UUID', async () => {
      await api()
        .patch('/api/masters/me/services/not-a-uuid')
        .set('Authorization', master)
        .send({ priceCents: 1 })
        .expect(400);
    });
  });

  describe('DELETE /api/masters/me/services/:id', () => {
    it('hides the service from the public list but keeps it for the master', async () => {
      await api()
        .get(`/api/masters/${slug}/services`)
        .expect(200)
        .expect((res) => expect(res.body).toHaveLength(1));

      await api()
        .delete(`/api/masters/me/services/${serviceId}`)
        .set('Authorization', master)
        .expect(204);

      const publicList = await api()
        .get(`/api/masters/${slug}/services`)
        .expect(200);
      expect(publicList.body).toEqual([]);

      const ownList = await api()
        .get('/api/masters/me/services')
        .set('Authorization', master)
        .expect(200);
      expect(ownList.body).toEqual([
        expect.objectContaining({ id: serviceId, isActive: false }),
      ]);
    });

    it('can be brought back with isActive: true', async () => {
      await api()
        .patch(`/api/masters/me/services/${serviceId}`)
        .set('Authorization', master)
        .send({ isActive: true })
        .expect(200);

      const res = await api().get(`/api/masters/${slug}/services`).expect(200);
      expect(res.body).toHaveLength(1);
      expect(res.body[0]).not.toHaveProperty('isActive');
    });
  });

  describe('GET /api/masters/:slug/services', () => {
    it('returns 404 for an unknown master', async () => {
      await api().get(`/api/masters/nobody-${runId}/services`).expect(404);
    });
  });
});
