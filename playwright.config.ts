import { defineConfig, devices } from '@playwright/test';

// End-to-end tests of the assembled site (dist-site/): run "npm run e2e", which builds it first.
// Each test serves the site itself, on a port of its own, so that it has an origin of its own:
// service workers and caches belong to an origin, and the tests are about exactly those.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? [['github'], ['list']] : 'list',
  timeout: 60_000,
  use: { trace: 'retain-on-failure' },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    // A stand-in for Safari on iOS.
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
});
