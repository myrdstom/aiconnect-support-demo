import { defineConfig, devices } from '@playwright/test';
import { BACKEND, SITE } from './e2e/addresses.ts';

// The app runs on ports of its own, with a database in memory, so the tests never touch a running copy or its data.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? 'github' : 'dot',
  use: { ...devices['Desktop Chrome'], baseURL: SITE, trace: 'retain-on-failure' },
  webServer: [
    {
      command: 'npm run start -w backend',
      url: `${BACKEND}/health`,
      env: {
        PORT: new URL(BACKEND).port, WEB_ORIGIN: SITE, DATABASE_FOLDER: 'memory://', REQUESTS_PER_MINUTE: '10000',
      },
    },
    {
      // The built site with the headers its host sends, so a header that breaks the chat fails here.
      command: `npm run build -w frontend && npm run preview -w frontend -- --port ${new URL(SITE).port}`,
      url: SITE,
      env: { VITE_BACKEND_URL: BACKEND, VITE_TENSORPASS_SITE_KEY: 'tpk_browserTestsOfTheDemo00' },
    },
  ],
});
