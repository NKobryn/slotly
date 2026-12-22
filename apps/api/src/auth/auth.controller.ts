import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UnauthorizedException,
} from '@nestjs/common';
import { type PublicUser, UsersService } from '../users/users.service.js';
import {
  type AuthorizeUrlQuery,
  authorizeUrlQuerySchema,
  type ConfirmEmailDto,
  confirmEmailSchema,
  type ForgotPasswordDto,
  forgotPasswordSchema,
  type LoginDto,
  loginSchema,
  type OAuthSignInDto,
  oauthProviderSchema,
  oauthSignInSchema,
  type RegisterDto,
  registerSchema,
  type ResetPasswordDto,
  resetPasswordSchema,
} from './auth.schemas.js';
import { AuthService } from './auth.service.js';
import { EmailVerificationService } from './email-verification.service.js';
import { OAuthService, type ProviderName } from './oauth.service.js';
import { PasswordResetService } from './password-reset.service.js';
import type { AuthResponse, AuthUser } from './auth.types.js';
import { CurrentUser } from './decorators/current-user.decorator.js';
import { Public } from './decorators/public.decorator.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly users: UsersService,
    private readonly verification: EmailVerificationService,
    private readonly oauth: OAuthService,
    private readonly passwordReset: PasswordResetService,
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

  // ---------- Email confirmation ----------

  /** The token from the email link proves the address belongs to the user. */
  @Public()
  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  confirmEmail(
    @Body({ schema: confirmEmailSchema }) dto: ConfirmEmailDto,
  ): Promise<PublicUser> {
    return this.verification.confirm(dto.token);
  }

  @Post('verify-email/resend')
  @HttpCode(HttpStatus.NO_CONTENT)
  resendConfirmation(@CurrentUser() user: AuthUser): Promise<void> {
    return this.verification.resend(user.id);
  }

  // ---------- Forgot password ----------

  /** 204 whether or not the email is registered: no hint who uses Slotly. */
  @Public()
  @Post('password/forgot')
  @HttpCode(HttpStatus.NO_CONTENT)
  forgotPassword(
    @Body({ schema: forgotPasswordSchema }) dto: ForgotPasswordDto,
  ): Promise<void> {
    return this.passwordReset.requestReset(dto.email);
  }

  /** Sets the new password and signs the user in right away. */
  @Public()
  @Post('password/reset')
  @HttpCode(HttpStatus.OK)
  async resetPassword(
    @Body({ schema: resetPasswordSchema }) dto: ResetPasswordDto,
  ): Promise<AuthResponse> {
    const user = await this.passwordReset.reset(dto.token, dto.password);
    return this.auth.buildResponse(user);
  }

  // ---------- Sign in with Google or Facebook ----------

  @Public()
  @Get('oauth/providers')
  providers(): Record<ProviderName, boolean> {
    return this.oauth.enabledProviders();
  }

  @Public()
  @Get('oauth/:provider/authorize-url')
  authorizeUrl(
    @Param('provider', { schema: oauthProviderSchema }) provider: ProviderName,
    @Query({ schema: authorizeUrlQuerySchema }) query: AuthorizeUrlQuery,
  ): { url: string } {
    return { url: this.oauth.authorizeUrl(provider, query) };
  }

  @Public()
  @Post('oauth/:provider')
  @HttpCode(HttpStatus.OK)
  async oauthSignIn(
    @Param('provider', { schema: oauthProviderSchema }) provider: ProviderName,
    @Body({ schema: oauthSignInSchema }) dto: OAuthSignInDto,
  ): Promise<AuthResponse> {
    const user = await this.oauth.signIn(provider, dto);
    return this.auth.buildResponse(user);
  }
}
