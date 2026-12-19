import 'server-only';
import { z } from 'zod';

const envSchema = z.object({
  API_URL: z.url().default('http://localhost:4000/api'),
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
});

/** Server-only settings. Nothing here is sent to the browser. */
export const env = envSchema.parse(process.env);
