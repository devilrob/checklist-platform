import type { MigrationSet } from '@platform/db';
import { fileURLToPath } from 'node:url';

export const migrations: MigrationSet = {
  name: 'notifications',
  folder: fileURLToPath(new URL('../migrations', import.meta.url)),
};
