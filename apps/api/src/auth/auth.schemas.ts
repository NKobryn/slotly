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
