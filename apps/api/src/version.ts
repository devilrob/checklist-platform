import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
export const version = (require('../package.json') as { version: string }).version;

export interface Build { build: string | null; commit: string | null; branch: string | null; date: string | null }

/** Written next to package.json when a release is built. It counts only if it names this same version. */
export const build: Build | null = (() => {
  try {
    const found = require('../build.json') as Build & { version?: string };
    return found.version === version ? { build: found.build, commit: found.commit, branch: found.branch, date: found.date } : null;
  } catch {
    return null;
  }
})();
