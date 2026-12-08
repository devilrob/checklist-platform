import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { defineConfig } from 'vitest/config';

// Machine paths to PostgreSQL's tools and WinSW, not committed.
const local = existsSync('.env.tools') ? parseEnv(readFileSync('.env.tools', 'utf8')) : {};

export default defineConfig({
  test: { include: ['packages/*/test/**/release.test.ts'], testTimeout: 180_000, hookTimeout: 900_000, env: local as Record<string, string> },
});
