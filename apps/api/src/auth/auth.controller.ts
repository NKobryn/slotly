import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { type PublicUser, UsersService } from '../users/users.service.js';
import {
  type LoginDto,
  loginSchema,
  type RegisterDto,
  registerSchema,
} from './auth.schemas.js';
import { AuthService } from './auth.service.js';
import type { AuthResponse, AuthUser } from './auth.types.js';
import { CurrentUser } from './decorators/current-user.decorator.js';
import { Public } from './decorators/public.decorator.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly users: UsersService,
  ) {}

  @Public()
  @Post('register')
  register(
    @Body({ schema: registerSchema }) dto: RegisterDto,
  ): Promise<AuthResponse> {
    return this.auth.register(dto);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body({ schema: loginSchema }) dto: LoginDto): Promise<AuthResponse> {
    return this.auth.login(dto);
  }

  @Get('me')
  async me(@CurrentUser() currentUser: AuthUser): Promise<PublicUser> {
    const user = await this.users.findById(currentUser.id);
    if (!user) {
      // The token is valid, but the account was deleted after it was issued.
      throw new UnauthorizedException('User no longer exists');
    }
    return user;
  }
}
