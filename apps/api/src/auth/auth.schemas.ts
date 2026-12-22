import { z } from 'zod';

// bcrypt only uses the first 72 bytes of a password, so longer ones are rejected
// instead of being silently truncated.
const password = z
  .string()
  .min(8, 'Password must be at least 8 characters long')
  .max(72, 'Password must be at most 72 characters long');

export const registerSchema = z.object({
  email: z.email().max(254),
  password,
  name: z.string().trim().min(2).max(100),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9\s-]{7,20}$/, 'Invalid phone number')
    .optional(),
  role: z.enum(['CLIENT', 'MASTER']).default('CLIENT'),
});

export const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(1).max(72),
});

export type RegisterDto = z.infer<typeof registerSchema>;
export type LoginDto = z.infer<typeof loginSchema>;

export const confirmEmailSchema = z.object({
  token: z.string().min(20).max(200),
});

export type ConfirmEmailDto = z.infer<typeof confirmEmailSchema>;

export const oauthProviderSchema = z.enum(['google', 'facebook']);

export const authorizeUrlQuerySchema = z.object({
  redirectUri: z.url().max(500),
  state: z.string().min(16).max(200),
  codeChallenge: z.string().min(43).max(128),
});

export const oauthSignInSchema = z.object({
  code: z.string().min(1).max(2000),
  redirectUri: z.url().max(500),
  codeVerifier: z.string().min(43).max(128).optional(),
  /** Only used when a new account is created. */
  role: z.enum(['CLIENT', 'MASTER']).default('CLIENT'),
});

export type AuthorizeUrlQuery = z.infer<typeof authorizeUrlQuerySchema>;
export type OAuthSignInDto = z.infer<typeof oauthSignInSchema>;

export const forgotPasswordSchema = z.object({
  email: z.email().max(254),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(20).max(200),
  password,
});

export type ForgotPasswordDto = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordDto = z.infer<typeof resetPasswordSchema>;
