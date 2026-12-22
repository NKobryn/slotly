import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import { Prisma } from '../generated/prisma/client.js';
import type { UsersService } from '../users/users.service.js';
import { AuthService } from './auth.service.js';
import type { EmailVerificationService } from './email-verification.service.js';
import type { JwtPayload } from './auth.types.js';

const SECRET = 'test-secret-that-is-at-least-32-chars';

const publicUser = {
  id: '6f1c1f9e-1b1a-4c55-9a43-2f5e8c0b1d11',
  email: 'olena@example.com',
  name: 'Olena',
  phone: null,
  role: 'CLIENT' as const,
  emailVerifiedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe('AuthService', () => {
  const users = {
    findByEmailWithPassword: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
  };
  const jwt = new JwtService({ secret: SECRET });
  const verification = { sendLink: vi.fn() };
  let service: AuthService;

  beforeAll(() => {
    service = new AuthService(
      users as unknown as UsersService,
      jwt,
      verification as unknown as EmailVerificationService,
    );
  });

  beforeEach(() => {
    vi.resetAllMocks();
  });

  describe('register', () => {
    const dto = {
      email: 'olena@example.com',
      password: 'supersecret',
      name: 'Olena',
      role: 'CLIENT' as const,
    };

    it('stores a bcrypt hash, never the plain password', async () => {
      users.findByEmailWithPassword.mockResolvedValue(null);
      users.create.mockResolvedValue(publicUser);

      await service.register(dto);

      const data = users.create.mock.calls[0][0];
      expect(data).not.toHaveProperty('password');
      expect(data.passwordHash).not.toBe(dto.password);
      expect(await bcrypt.compare(dto.password, data.passwordHash)).toBe(true);
    });

    it('sends the confirmation link to the new user', async () => {
      users.findByEmailWithPassword.mockResolvedValue(null);
      users.create.mockResolvedValue(publicUser);

      await service.register(dto);

      expect(verification.sendLink).toHaveBeenCalledWith(publicUser);
    });

    it('returns a JWT with the user id and role', async () => {
      users.findByEmailWithPassword.mockResolvedValue(null);
      users.create.mockResolvedValue(publicUser);

      const result = await service.register(dto);

      const payload = await jwt.verifyAsync<JwtPayload>(result.accessToken);
      expect(payload).toMatchObject({ sub: publicUser.id, role: 'CLIENT' });
      expect(result.user).toEqual(publicUser);
    });

    it('throws 409 when the email is taken', async () => {
      users.findByEmailWithPassword.mockResolvedValue({
        ...publicUser,
        passwordHash: 'x',
      });

      await expect(service.register(dto)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(users.create).not.toHaveBeenCalled();
    });

    it('throws 409 when the unique index fires (race condition)', async () => {
      users.findByEmailWithPassword.mockResolvedValue(null);
      users.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
          code: 'P2002',
          clientVersion: 'test',
        }),
      );

      await expect(service.register(dto)).rejects.toBeInstanceOf(
        ConflictException,
      );
    });
  });

  describe('login', () => {
    it('returns a token and the user without passwordHash', async () => {
      const passwordHash = await bcrypt.hash('supersecret', 4);
      users.findByEmailWithPassword.mockResolvedValue({
        ...publicUser,
        passwordHash,
      });

      const result = await service.login({
        email: publicUser.email,
        password: 'supersecret',
      });

      expect(result.accessToken).toEqual(expect.any(String));
      expect(result.user).not.toHaveProperty('passwordHash');
    });

    it('throws 401 on a wrong password', async () => {
      const passwordHash = await bcrypt.hash('supersecret', 4);
      users.findByEmailWithPassword.mockResolvedValue({
        ...publicUser,
        passwordHash,
      });

      await expect(
        service.login({ email: publicUser.email, password: 'wrong-password' }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('throws the same 401 for an account made with Google', async () => {
      users.findByEmailWithPassword.mockResolvedValue({
        ...publicUser,
        passwordHash: null,
      });

      await expect(
        service.login({ email: publicUser.email, password: 'whatever' }),
      ).rejects.toThrow('Invalid email or password');
    });

    it('throws the same 401 for an unknown email', async () => {
      users.findByEmailWithPassword.mockResolvedValue(null);

      await expect(
        service.login({ email: 'nobody@example.com', password: 'whatever' }),
      ).rejects.toThrow('Invalid email or password');
    });
  });
});
