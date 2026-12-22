import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import { Prisma } from '../generated/prisma/client.js';
import { type PublicUser, UsersService } from '../users/users.service.js';
import type { LoginDto, RegisterDto } from './auth.schemas.js';
import type { AuthResponse, JwtPayload } from './auth.types.js';
import { EmailVerificationService } from './email-verification.service.js';

export const BCRYPT_ROUNDS = 12;

@Injectable()
export class AuthService {
  /**
   * Compared against when the email is unknown, so a login attempt takes
   * about the same time whether the user exists or not (no user enumeration).
   */
  private readonly dummyHash = bcrypt.hashSync(
    'not-a-real-password',
    BCRYPT_ROUNDS,
  );

  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
    private readonly verification: EmailVerificationService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthResponse> {
    const existing = await this.users.findByEmailWithPassword(dto.email);
    if (existing) {
      throw new ConflictException('Email is already registered');
    }

    const { password, ...rest } = dto;
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    try {
      const user = await this.users.create({ ...rest, passwordHash });
      await this.verification.sendLink(user);
      return this.buildResponse(user);
    } catch (error) {
      // Two requests with the same email can pass the check above at the same time;
      // the unique index in the database is the real guarantee.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Email is already registered');
      }
      throw error;
    }
  }

  async login(dto: LoginDto): Promise<AuthResponse> {
    const user = await this.users.findByEmailWithPassword(dto.email);
    const passwordMatches = await bcrypt.compare(
      dto.password,
      user?.passwordHash ?? this.dummyHash,
    );

    // An account made with Google or Facebook has no password to match.
    if (!user?.passwordHash || !passwordMatches) {
      // Same message for both cases: don't reveal which emails are registered.
      throw new UnauthorizedException('Invalid email or password');
    }

    const { passwordHash: _passwordHash, ...publicUser } = user;
    return this.buildResponse(publicUser);
  }

  async buildResponse(user: PublicUser): Promise<AuthResponse> {
    const payload: JwtPayload = { sub: user.id, role: user.role };
    const accessToken = await this.jwt.signAsync(payload);
    return { accessToken, user };
  }
}
