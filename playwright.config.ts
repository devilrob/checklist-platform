import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  // Uses the Edge already on Windows, so no browser is downloaded.
  use: { baseURL: 'http://127.0.0.1:3100', channel: 'msedge', locale: 'en-US', trace: 'retain-on-failure' },
  webServer: { command: 'node tools/local.mjs e2e', url: 'http://127.0.0.1:3100/api/health', timeout: 120_000, reuseExistingServer: false },
});
