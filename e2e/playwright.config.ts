import { defineConfig, devices } from '@playwright/test';

const browserServer = process.env.E2E_BROWSER_SERVER;

const config = defineConfig({
  testDir: './tests',
  forbidOnly: process.env.CI !== undefined,
  retries: 0,

  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],

  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:8087',
    timezoneId: 'UTC',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },

  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'phone',
      use: { ...devices['iPhone 13'] },
    },
  ],
});

if (process.env.CI === undefined) {
  config.workers = '25%';
}

if (browserServer !== undefined) {
  config.use = { ...config.use, connectOptions: { wsEndpoint: browserServer } };
}

export default config;
