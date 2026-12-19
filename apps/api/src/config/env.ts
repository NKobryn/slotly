import { z } from 'zod';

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
