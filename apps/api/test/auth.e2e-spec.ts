import { Controller, Get, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { Roles } from '../src/auth/decorators/roles.decorator.js';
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

  beforeAll(async () => {
    app = await createTestApp([MastersOnlyController]);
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
});
