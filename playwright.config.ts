import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4173/SlotTracker/',
    viewport: { width: 390, height: 844 },
    timezoneId: 'Europe/Berlin',
    hasTouch: true,
    isMobile: true,
    serviceWorkers: 'allow',
    launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
  },
  webServer: {
    command: 'npm run build && npm run preview',
    url: 'http://localhost:4173/SlotTracker/',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
