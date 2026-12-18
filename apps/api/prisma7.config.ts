import { config } from 'dotenv';
import { defineConfig, env } from 'prisma/config';

// .env lives in the repo root; a local apps/api/.env (if any) wins
config({ path: ['.env', '../../.env'], quiet: true });

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: env('DATABASE_URL'),
  },
});
