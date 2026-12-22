import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { addDays, utcToZoned } from '../src/slots/zoned-time.js';
import { createTestApp } from './utils/create-test-app.js';

// Needs a running database: `npm run db:up` from the repo root.
describe('Slots and bookings (e2e)', () => {
  let app: INestApplication;
  const runId = Date.now();
  // Own prefix: e2e files run in parallel and clean up their users by prefix.
  const prefix = `e2e-bookings-${runId}-`;
  const email = (name: string) => `${prefix}${name}@example.com`;

  const api = () => request(app.getHttpServer());

  async function signUp(name: string, role: 'CLIENT' | 'MASTER') {
    const res = await api()
      .post('/api/auth/register')
      .send({ email: email(name), password: 'supersecret123', name, role })
      .expect(201);
    // Booking needs a confirmed email; the link itself is tested in auth e2e.
    await app.get(PrismaService).user.update({
      where: { id: res.body.user.id },
      data: { emailVerifiedAt: new Date() },
    });
    return `Bearer ${res.body.accessToken as string}`;
  }

  // A week from today in Kyiv: always in the future and within 60 days.
  const date = addDays(utcToZoned(new Date(), 'Europe/Kyiv').date, 7);

  let master: string;
  let client: string;
  let otherClient: string;
  let slug: string;
  let serviceId: string;

  const getSlots = (query: Record<string, string> = {}) =>
    api()
      .get(`/api/masters/${slug}/slots`)
      .query({ serviceId, date, ...query });

  const book = (startsAt: string, token = client) =>
    api()
      .post('/api/bookings')
      .set('Authorization', token)
      .send({ serviceId, startsAt });

  beforeAll(async () => {
    app = await createTestApp();
    master = await signUp('master', 'MASTER');
    client = await signUp('client', 'CLIENT');
    otherClient = await signUp('other-client', 'CLIENT');

    const profile = await api()
      .post('/api/masters/me')
      .set('Authorization', master)
      .send({ displayName: `Bookings Test ${runId}`, specialty: 'Barber' })
      .expect(201);
    slug = profile.body.slug;

    const service = await api()
      .post('/api/masters/me/services')
      .set('Authorization', master)
      .send({ name: 'Haircut', durationMinutes: 60, priceCents: 40000 })
      .expect(201);
    serviceId = service.body.id;

    // Every day 10:00-12:00, so the test doesn't depend on the weekday.
    await api()
      .put('/api/masters/me/working-hours')
      .set('Authorization', master)
      .send({
        intervals: [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
          dayOfWeek,
          startMinute: 600,
          endMinute: 720,
        })),
      })
      .expect(200);
  });

  afterAll(async () => {
    await app
      .get(PrismaService)
      .user.deleteMany({ where: { email: { startsWith: prefix } } });
    await app.close();
  });

  const timesOf = (res: request.Response) =>
    (res.body.slots as { time: string }[]).map((slot) => slot.time);
  const slotAt = async (time: string) => {
    const res = await getSlots().expect(200);
    const slot = (res.body.slots as { time: string; startsAt: string }[]).find(
      (s) => s.time === time,
    );
    if (!slot) {
      throw new Error(`No free slot at ${time}`);
    }
    return slot.startsAt;
  };

  describe('GET /api/masters/:slug/slots', () => {
    it('is public and lists slots every 15 minutes', async () => {
      const res = await getSlots().expect(200);

      expect(res.body).toMatchObject({
        date,
        timezone: 'Europe/Kyiv',
        durationMinutes: 60,
      });
      expect(timesOf(res)).toEqual([
        '10:00',
        '10:15',
        '10:30',
        '10:45',
        '11:00',
      ]);
    });

    it('returns 400 for a date in the past or too far ahead', async () => {
      await getSlots({ date: '2020-01-01' }).expect(400);
      await getSlots({ date: addDays(date, 90) }).expect(400);
    });

    it('returns 400 for an invalid date', async () => {
      await getSlots({ date: '2026-02-30' }).expect(400);
    });

    it("returns 404 for another master's service", async () => {
      await api()
        .get(`/api/masters/nobody-${runId}/slots`)
        .query({ serviceId, date })
        .expect(404);
    });
  });

  describe('POST /api/bookings', () => {
    let bookingId: string;

    it('books a free slot and removes it from the list', async () => {
      const startsAt = await slotAt('10:00');

      const res = await book(startsAt).expect(201);
      bookingId = res.body.id;

      expect(res.body).toMatchObject({
        status: 'CONFIRMED',
        service: { name: 'Haircut' },
        master: { slug },
      });
      expect(new Date(res.body.endsAt).getTime()).toBe(
        new Date(startsAt).getTime() + 60 * 60_000,
      );

      // 10:00-11:00 is taken: only 11:00 is left
      expect(timesOf(await getSlots().expect(200))).toEqual(['11:00']);
    });

    it('returns 409 for an overlapping time', async () => {
      const startsAt = new Date(
        Date.parse(await slotAt('11:00')) - 30 * 60_000,
      );

      // 10:30 is a valid slot by working hours, but overlaps 10:00-11:00
      await book(startsAt.toISOString(), otherClient).expect(409);
    });

    it('returns 400 for a time outside working hours or off the grid', async () => {
      const elevenOClock = Date.parse(await slotAt('11:00'));

      await book(new Date(elevenOClock + 5 * 60_000).toISOString()).expect(400);
      await book(new Date(elevenOClock + 2 * 3600_000).toISOString()).expect(
        400,
      );
    });

    it('returns 403 for a master', async () => {
      await book(await slotAt('11:00'), master).expect(403);
    });

    it('lets only one of two simultaneous requests get the same slot', async () => {
      const startsAt = await slotAt('11:00');

      const results = await Promise.all([
        book(startsAt, client),
        book(startsAt, otherClient),
      ]);

      expect(results.map((res) => res.status).sort((a, b) => a - b)).toEqual([
        201, 409,
      ]);
    });

    describe('cancel', () => {
      it("returns 404 for someone else's booking", async () => {
        await api()
          .post(`/api/bookings/${bookingId}/cancel`)
          .set('Authorization', otherClient)
          .expect(404);
      });

      it('cancels the booking and frees the slot', async () => {
        const res = await api()
          .post(`/api/bookings/${bookingId}/cancel`)
          .set('Authorization', client)
          .expect(200);

        expect(res.body.status).toBe('CANCELLED');
        expect(res.body.cancelledAt).toEqual(expect.any(String));
        expect(timesOf(await getSlots().expect(200))).toContain('10:00');
      });

      it('returns 409 when it is already cancelled', async () => {
        await api()
          .post(`/api/bookings/${bookingId}/cancel`)
          .set('Authorization', client)
          .expect(409);
      });

      it('lets someone else book the freed slot', async () => {
        await book(await slotAt('10:00'), otherClient).expect(201);
      });
    });

    it('returns 409 when the master completes a booking that has not ended', async () => {
      const [upcoming] = (
        await api()
          .get('/api/bookings/me')
          .set('Authorization', master)
          .expect(200)
      ).body;

      await api()
        .post(`/api/bookings/${upcoming.id as string}/complete`)
        .set('Authorization', master)
        .expect(409);
    });
  });

  describe('GET /api/bookings/me', () => {
    it("shows the master's upcoming bookings with client contacts", async () => {
      const res = await api()
        .get('/api/bookings/me')
        .set('Authorization', master)
        .expect(200);

      expect(res.body).toHaveLength(3);
      expect(res.body[0].client).toEqual({
        name: expect.any(String),
        phone: null,
      });
      // Sorted by start time
      const starts = res.body.map((b: { startsAt: string }) => b.startsAt);
      expect(starts).toEqual(
        [...starts].sort((a: string, b: string) => a.localeCompare(b)),
      );
    });

    it('shows a client only their own bookings', async () => {
      const res = await api()
        .get('/api/bookings/me')
        .set('Authorization', otherClient)
        .expect(200);

      expect(res.body.every((b: { status: string }) => b.status)).toBe(true);
      expect(res.body).toHaveLength(1);
    });

    it('has nothing in the past yet', async () => {
      const res = await api()
        .get('/api/bookings/me')
        .query({ when: 'past' })
        .set('Authorization', client)
        .expect(200);

      expect(res.body).toEqual([]);
    });
  });
});
