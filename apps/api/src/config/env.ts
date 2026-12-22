import { z } from 'zod';

/**
 * `KEY=` in a .env file, or a variable left blank in a hosting dashboard,
 * means "not set", not "set to an empty string".
 */
const blankAsUnset = (value: unknown) => (value === '' ? undefined : value);

const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess(blankAsUnset, schema.optional());

export const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  API_PORT: z.coerce.number().int().positive().default(4000),
  /** Set by hosting platforms (Render, Railway, Heroku); wins over API_PORT. */
  PORT: z.coerce.number().int().positive().optional(),
  DATABASE_URL: z.url(),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  JWT_SECRET: z
    .string()
    .min(32, 'JWT_SECRET must be at least 32 characters long'),
  /** Access token lifetime in seconds. Default: 1 day. */
  JWT_TTL_SECONDS: z.coerce.number().int().positive().default(86_400),
  /** The web app, for links in emails. */
  APP_URL: z.preprocess(blankAsUnset, z.url().default('http://localhost:3000')),
  /** Resend API key. Without it emails are written to the log instead of sent. */
  RESEND_API_KEY: optional(z.string()),
  MAIL_FROM: z.preprocess(
    blankAsUnset,
    z.string().min(3).default('Slotly <onboarding@resend.dev>'),
  ),
  /**
   * Shared secret of the scheduler that triggers reminders. Without it the
   * reminders endpoint is switched off (404).
   */
  /** Sign in with Google: OAuth client of a Google Cloud project. */
  GOOGLE_CLIENT_ID: optional(z.string()),
  GOOGLE_CLIENT_SECRET: optional(z.string()),
  /** Sign in with Facebook: an app in Meta for Developers. */
  FACEBOOK_APP_ID: optional(z.string()),
  FACEBOOK_APP_SECRET: optional(z.string()),
  CRON_SECRET: optional(
    z.string().min(32, 'CRON_SECRET must be at least 32 characters long'),
  ),
});

export type Env = z.infer<typeof envSchema>;

/** The port to listen on: the platform's PORT if set, otherwise API_PORT. */
export function listenPort(env: Pick<Env, 'PORT' | 'API_PORT'>): number {
  return env.PORT ?? env.API_PORT;
}

/**
 * Fails fast on startup when the environment is misconfigured,
 * instead of crashing later on the first request.
 */
export function validateEnv(config: Record<string, unknown>): Env {
  const result = envSchema.safeParse(config);

  if (!result.success) {
    const details = z.prettifyError(result.error);
    throw new Error(`Invalid environment variables:\n${details}`);
  }

  return result.data;
}
