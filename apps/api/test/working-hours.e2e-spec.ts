import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './utils/create-test-app.js';

// Needs a running database: `npm run db:up` from the repo root.
describe('Working hours (e2e)', () => {
  let app: INestApplication;
  const runId = Date.now();
  // Own prefix: e2e files run in parallel and clean up their users by prefix.
  const prefix = `e2e-hours-${runId}-`;
  const email = (name: string) => `${prefix}${name}@example.com`;

  const api = () => request(app.getHttpServer());

  async function signUp(name: string, role: 'CLIENT' | 'MASTER') {
    const res = await api()
      .post('/api/auth/register')
      .send({ email: email(name), password: 'supersecret123', name, role })
      .expect(201);
    return `Bearer ${res.body.accessToken as string}`;
  }

  // Monday 09:00-13:00 and 14:00-18:00, Saturday 10:00-15:00, sent out of order.
  const week = [
    { dayOfWeek: 6, startMinute: 600, endMinute: 900 },
    { dayOfWeek: 1, startMinute: 840, endMinute: 1080 },
    { dayOfWeek: 1, startMinute: 540, endMinute: 780 },
  ];

  let master: string;
  let slug: string;

  beforeAll(async () => {
    app = await createTestApp();
    master = await signUp('master', 'MASTER');
    const res = await api()
      .post('/api/masters/me')
      .set('Authorization', master)
      .send({ displayName: `Hours Test ${runId}`, specialty: 'Tutor' })
      .expect(201);
    slug = res.body.slug;
  });

  afterAll(async () => {
    // Profiles and working hours are removed by ON DELETE CASCADE.
    await app
      .get(PrismaService)
      .user.deleteMany({ where: { email: { startsWith: prefix } } });
    await app.close();
  });

  const put = (intervals: unknown[], token = master) =>
    api()
      .put('/api/masters/me/working-hours')
      .set('Authorization', token)
      .send({ intervals });

  it('starts with an empty week and the profile time zone', async () => {
    const res = await api()
      .get('/api/masters/me/working-hours')
      .set('Authorization', master)
      .expect(200);

    expect(res.body).toEqual({ timezone: 'Europe/Kyiv', intervals: [] });
  });

  it('saves the week and returns it sorted', async () => {
    const res = await put(week).expect(200);

    expect(res.body.intervals).toEqual([week[2], week[1], week[0]]);
  });

  it('replaces the whole week instead of adding to it', async () => {
    const res = await put([
      { dayOfWeek: 3, startMinute: 600, endMinute: 1200 },
    ]).expect(200);

    expect(res.body.intervals).toHaveLength(1);
  });

  it('keeps the old week when the new one is invalid', async () => {
    const res = await put([
      { dayOfWeek: 2, startMinute: 540, endMinute: 780 },
      { dayOfWeek: 2, startMinute: 720, endMinute: 1080 },
    ]).expect(400);
    expect(JSON.stringify(res.body)).toContain('Overlaps');

    const current = await api()
      .get('/api/masters/me/working-hours')
      .set('Authorization', master)
      .expect(200);
    expect(current.body.intervals).toEqual([
      { dayOfWeek: 3, startMinute: 600, endMinute: 1200 },
    ]);
  });

  it('shows the week on the public page', async () => {
    await put(week).expect(200);

    const res = await api().get(`/api/masters/${slug}`).expect(200);
    expect(res.body.workingHours).toEqual([week[2], week[1], week[0]]);
  });

  it('clears the week with an empty list', async () => {
    const res = await put([]).expect(200);

    expect(res.body.intervals).toEqual([]);
  });

  it('returns 400 when intervals are missing', async () => {
    await api()
      .put('/api/masters/me/working-hours')
      .set('Authorization', master)
      .send({})
      .expect(400);
  });

  it('returns 403 for a client', async () => {
    const client = await signUp('client', 'CLIENT');

    await put(week, client).expect(403);
  });

  it('returns 404 for a master without a profile', async () => {
    const noProfile = await signUp('no-profile', 'MASTER');

    await put(week, noProfile).expect(404);
  });
});
