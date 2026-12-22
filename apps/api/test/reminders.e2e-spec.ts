import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { type Email, MailService } from '../src/mail/mail.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { addDays, utcToZoned } from '../src/slots/zoned-time.js';

const CRON_SECRET = 'e2e-cron-secret-'.padEnd(40, 'x');

// Needs a running database: `npm run db:up` from the repo root.
describe('Booking emails and reminders (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const sent: Email[] = [];
  const runId = Date.now();
  const prefix = `e2e-reminders-${runId}-`;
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

  let bookingId: string;

  beforeAll(async () => {
    // The settings are read when the app module is loaded, so the secret is
    // set first and the app is imported after it.
    process.env.CRON_SECRET = CRON_SECRET;
    const { createTestApp } = await import('./utils/create-test-app.js');
    app = await createTestApp();
    prisma = app.get(PrismaService);
    // Nothing is sent anywhere: the emails are collected here instead.
    vi.spyOn(app.get(MailService), 'send').mockImplementation(async (mail) => {
      sent.push(mail);
    });

    const master = await signUp('master', 'MASTER');
    const client = await signUp('client', 'CLIENT');
    const profile = await api()
      .post('/api/masters/me')
      .set('Authorization', master)
      .send({ displayName: `Reminders Test ${runId}`, specialty: 'Barber' })
      .expect(201);
    const service = await api()
      .post('/api/masters/me/services')
      .set('Authorization', master)
      .send({ name: 'Haircut', durationMinutes: 60, priceCents: 40000 })
      .expect(201);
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

    const date = addDays(utcToZoned(new Date(), 'Europe/Kyiv').date, 7);
    const slots = await api()
      .get(`/api/masters/${profile.body.slug as string}/slots`)
      .query({ serviceId: service.body.id, date })
      .expect(200);
    const booking = await api()
      .post('/api/bookings')
      .set('Authorization', client)
      .send({
        serviceId: service.body.id,
        startsAt: slots.body.slots[0].startsAt,
      })
      .expect(201);
    bookingId = booking.body.id;
  });

  afterAll(async () => {
    delete process.env.CRON_SECRET;
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
    await app.close();
  });

  const mailsTo = (name: string) => sent.filter((m) => m.to === email(name));
  const reminderSentAt = async () =>
    (
      await prisma.booking.findUniqueOrThrow({
        where: { id: bookingId },
        select: { reminderSentAt: true },
      })
    ).reminderSentAt;
  const runReminders = (secret = CRON_SECRET) =>
    api().post('/api/reminders/run').set('Authorization', `Bearer ${secret}`);

  it('emails the client a confirmation right after booking', () => {
    // The first email after sign up asks to confirm the address.
    const confirmation = mailsTo('client').find((m) =>
      m.subject.startsWith('Запис підтверджено'),
    )!;
    expect(confirmation.subject).toMatch(/^Запис підтверджено: Haircut/);
    expect(confirmation.html).toContain(`Reminders Test ${runId}`);
  });

  it('owes a reminder for a visit a week ahead', async () => {
    expect(await reminderSentAt()).toBeNull();
  });

  it('refuses a scheduler without the right secret', async () => {
    await api().post('/api/reminders/run').expect(401);
    await runReminders('wrong-secret').expect(401);
  });

  it('sends the reminder once the visit is less than a day away', async () => {
    // Move the visit to tomorrow morning, as if a week had passed.
    const startsAt = new Date(Date.now() + 20 * 60 * 60 * 1000);
    await prisma.booking.update({
      where: { id: bookingId },
      data: { startsAt, endsAt: new Date(startsAt.getTime() + 3_600_000) },
    });

    const res = await runReminders().expect(200);

    expect(res.body.sent).toBeGreaterThanOrEqual(1);
    expect(await reminderSentAt()).toBeInstanceOf(Date);
    expect(mailsTo('client').map((m) => m.subject)).toContainEqual(
      expect.stringMatching(/^Нагадування: завтра Haircut/),
    );
  });

  it('does not send the same reminder twice', async () => {
    const before = mailsTo('client').length;
    const claimedAt = await reminderSentAt();

    await runReminders().expect(200);

    expect(mailsTo('client')).toHaveLength(before);
    expect(await reminderSentAt()).toEqual(claimedAt);
  });
});
