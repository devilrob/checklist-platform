import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['{apps,packages,modules}/*/test/**/*.test.ts'], exclude: ['**/release.test.ts', '**/node_modules/**'], testTimeout: 30_000, hookTimeout: 120_000 },
});
