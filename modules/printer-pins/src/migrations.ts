import type { MigrationSet } from '@platform/db';
import { fileURLToPath } from 'node:url';

export const migrations: MigrationSet = {
  name: 'printer-pins',
  folder: fileURLToPath(new URL('../migrations', import.meta.url)),
};
