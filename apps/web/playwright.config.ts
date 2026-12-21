import { defineConfig, devices } from '@playwright/test';

const CI = Boolean(process.env.CI);

/**
 * Smoke tests through a real browser, against the real API and database with
 * the demo data (`npm run db:seed`). Locally they reuse running dev servers;
 * in CI they start the production builds.
 */
export default defineConfig({
  testDir: './e2e',
  // The tests share the demo accounts, so they run one after another.
  workers: 1,
  fullyParallel: false,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  reporter: CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:3000',
    locale: 'uk-UA',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: CI ? 'npm run start:prod' : 'npm run start:dev',
      cwd: '../api',
      url: 'http://localhost:4000/api/health',
      reuseExistingServer: !CI,
      timeout: 120_000,
    },
    {
      command: CI ? 'npm run start' : 'npm run dev',
      url: 'http://localhost:3000',
      reuseExistingServer: !CI,
      timeout: 120_000,
    },
  ],
});
