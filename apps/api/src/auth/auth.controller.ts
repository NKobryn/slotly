import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { type LoginDto, loginSchema, type RegisterDto, registerSchema } from './auth.schemas.js';
import { AuthService } from './auth.service.js';
import type { AuthResponse } from './auth.types.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('register')
  register(@Body({ schema: registerSchema }) dto: RegisterDto): Promise<AuthResponse> {
    return this.auth.register(dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body({ schema: loginSchema }) dto: LoginDto): Promise<AuthResponse> {
    return this.auth.login(dto);
  }
}
