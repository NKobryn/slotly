import { Controller, Get, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { Roles } from '../src/auth/decorators/roles.decorator.js';
import { type Email, MailService } from '../src/mail/mail.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './utils/create-test-app.js';

/** A route that only exists in this test, to check role-based access end to end. */
@Controller('test/masters-only')
class MastersOnlyController {
  @Roles('MASTER')
  @Get()
  get() {
    return { ok: true };
  }
}

// Needs a running database: `npm run db:up` from the repo root.
describe('Auth (e2e)', () => {
  let app: INestApplication;
  const runId = Date.now();
  const email = (name: string) => `e2e-${runId}-${name}@example.com`;
  const password = 'supersecret123';

  const register = (body: Record<string, unknown>) =>
    request(app.getHttpServer()).post('/api/auth/register').send(body);

  const sent: Email[] = [];

  beforeAll(async () => {
    app = await createTestApp([MastersOnlyController]);
    // The emails are collected here, nothing is sent.
    vi.spyOn(app.get(MailService), 'send').mockImplementation(async (mail) => {
      sent.push(mail);
    });
  });

  afterAll(async () => {
    await app
      .get(PrismaService)
      .user.deleteMany({ where: { email: { startsWith: `e2e-${runId}-` } } });
    await app.close();
  });

  describe('POST /api/auth/register', () => {
    it('creates a client by default and returns a token', async () => {
      const res = await register({
        email: email('client'),
        password,
        name: 'Olena',
      }).expect(201);

      expect(res.body.accessToken).toEqual(expect.any(String));
      expect(res.body.user).toMatchObject({
        email: email('client'),
        role: 'CLIENT',
      });
      expect(res.body.user).not.toHaveProperty('passwordHash');
    });

    it('stores the email in lower case', async () => {
      const res = await register({
        email: email('Mixed-Case').toUpperCase(),
        password,
        name: 'Taras',
      }).expect(201);

      expect(res.body.user.email).toBe(email('mixed-case'));
    });

    it('returns 409 for a taken email', async () => {
      await register({ email: email('taken'), password, name: 'Iryna' }).expect(
        201,
      );

      await register({ email: email('taken'), password, name: 'Iryna' }).expect(
        409,
      );
    });

    it('returns 400 with field errors for invalid input', async () => {
      const res = await register({
        email: 'not-an-email',
        password: '123',
      }).expect(400);

      expect(res.body.message).toEqual(
        expect.arrayContaining([
          expect.stringContaining('email'),
          expect.stringContaining('password'),
          expect.stringContaining('name'),
        ]),
      );
    });
  });

  describe('POST /api/auth/login', () => {
    beforeAll(async () => {
      await register({ email: email('login'), password, name: 'Petro' });
    });

    it('returns a token for valid credentials', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: email('login'), password })
        .expect(200);

      expect(res.body.accessToken).toEqual(expect.any(String));
    });

    it('returns 401 for a wrong password', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: email('login'), password: 'wrong-password' })
        .expect(401);
    });
  });

  describe('GET /api/auth/me', () => {
    it('returns 401 without a token', async () => {
      await request(app.getHttpServer()).get('/api/auth/me').expect(401);
    });

    it('returns the current user', async () => {
      const { body } = await register({
        email: email('me'),
        password,
        name: 'Oksana',
      });

      const res = await request(app.getHttpServer())
        .get('/api/auth/me')
        .auth(body.accessToken, { type: 'bearer' })
        .expect(200);

      expect(res.body).toMatchObject({ id: body.user.id, email: email('me') });
    });
  });

  describe('roles', () => {
    it('returns 403 for a client on a master-only route', async () => {
      const { body } = await register({
        email: email('roles-client'),
        password,
        name: 'Client',
      });

      await request(app.getHttpServer())
        .get('/api/test/masters-only')
        .auth(body.accessToken, { type: 'bearer' })
        .expect(403);
    });

    it('lets a master through', async () => {
      const { body } = await register({
        email: email('roles-master'),
        password,
        name: 'Master',
        role: 'MASTER',
      });

      await request(app.getHttpServer())
        .get('/api/test/masters-only')
        .auth(body.accessToken, { type: 'bearer' })
        .expect(200, { ok: true });
    });
  });

  describe('email confirmation', () => {
    const linkTo = (address: string) => {
      const mail = sent.findLast((m) => m.to === address);
      const link = /https?:\/\/\S+verify-email\S+/.exec(mail?.text ?? '');
      return new URL(link![0]);
    };

    it('starts unconfirmed and emails a one-time link', async () => {
      const { body } = await register({
        email: email('confirm'),
        password,
        name: 'Olena',
      }).expect(201);
      expect(body.user.emailVerifiedAt).toBeNull();

      const token = linkTo(email('confirm')).searchParams.get('token');
      const confirmed = await request(app.getHttpServer())
        .post('/api/auth/verify-email')
        .send({ token })
        .expect(200);
      expect(confirmed.body.emailVerifiedAt).toEqual(expect.any(String));

      // The same link a second time is refused.
      await request(app.getHttpServer())
        .post('/api/auth/verify-email')
        .send({ token })
        .expect(400);
    });

    it('refuses a made-up token', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/verify-email')
        .send({ token: 'x'.repeat(43) })
        .expect(400);
    });

    it('limits new links to one a minute', async () => {
      const { body } = await register({
        email: email('resend'),
        password,
        name: 'Taras',
      }).expect(201);

      await request(app.getHttpServer())
        .post('/api/auth/verify-email/resend')
        .auth(body.accessToken, { type: 'bearer' })
        .expect(429);
    });
  });

  describe('forgot password', () => {
    const forgot = (address: string) =>
      request(app.getHttpServer())
        .post('/api/auth/password/forgot')
        .send({ email: address });
    const resetLink = (address: string) => {
      const mail = sent.findLast(
        (m) => m.to === address && m.subject === 'Новий пароль для Slotly',
      );
      const link = /https?:\/\/\S+reset-password\S+/.exec(mail?.text ?? '');
      return link ? new URL(link[0]) : undefined;
    };

    it('sets a new password with the emailed link, once', async () => {
      await register({
        email: email('reset'),
        password,
        name: 'Iryna',
      }).expect(201);

      await forgot(email('reset')).expect(204);
      const token = resetLink(email('reset'))!.searchParams.get('token');

      const reset = await request(app.getHttpServer())
        .post('/api/auth/password/reset')
        .send({ token, password: 'brand-new-pass-1' })
        .expect(200);
      expect(reset.body.accessToken).toEqual(expect.any(String));
      // The link came to the inbox, so the address is confirmed too.
      expect(reset.body.user.emailVerifiedAt).toEqual(expect.any(String));

      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: email('reset'), password })
        .expect(401);
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: email('reset'), password: 'brand-new-pass-1' })
        .expect(200);

      // The same link a second time is refused.
      await request(app.getHttpServer())
        .post('/api/auth/password/reset')
        .send({ token, password: 'another-pass-22' })
        .expect(400);
    });

    it('answers the same for an unknown email and sends nothing', async () => {
      await forgot(email('nobody')).expect(204);
      expect(resetLink(email('nobody'))).toBeUndefined();
    });

    it('checks the new password like at sign up', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/password/reset')
        .send({ token: 'x'.repeat(43), password: 'short' })
        .expect(400);
    });
  });

  describe('sign in with Google or Facebook', () => {
    it('reports which providers are set up', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/auth/oauth/providers')
        .expect(200);
      expect(res.body).toEqual({
        google: expect.any(Boolean),
        facebook: expect.any(Boolean),
      });
    });

    it('rejects an unknown provider', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/oauth/twitter')
        .send({ code: 'x', redirectUri: 'http://localhost:3000/x' })
        .expect(400);
    });
  });
});
