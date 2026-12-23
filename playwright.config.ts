import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  // Uses the Edge already on Windows, so no browser is downloaded.
  use: { baseURL: 'http://127.0.0.1:3100', channel: 'msedge', locale: 'en-US', trace: 'retain-on-failure' },
  // Sign-in limits are off for this server: the tests sign in more often than a person would (the limits have their own API tests).
  webServer: { env: { RATE_LIMITS: 'off' }, command: 'node tools/local.mjs e2e', url: 'http://127.0.0.1:3100/api/health', timeout: 120_000, reuseExistingServer: false },
});
