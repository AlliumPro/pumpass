import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.spec.ts',
  forbidOnly: Boolean(process.env.CI),
  use: {
    ...devices['Pixel 7'],
    // Уже установленный браузер: в CI это Chrome, на Windows — Edge. Скачивать ничего не нужно.
    channel: process.env.CI ? 'chrome' : 'msedge',
    baseURL: 'http://localhost:4310',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npx tsx e2e/server.ts',
    url: 'http://localhost:4310',
    reuseExistingServer: false,
  },
});
