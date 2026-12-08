import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

export * from './schema.js';

export type Db = NodePgDatabase<Record<string, never>>;

export interface MigrationSet {
  /** Names the bookkeeping table, so each package keeps its own history. */
  name: string;
  folder: string;
}

export const coreMigrations: MigrationSet = {
  name: 'core',
  folder: fileURLToPath(new URL('../migrations', import.meta.url)),
};

export function connect(connectionString: string): { db: Db; close: () => Promise<void> } {
  const pool = new pg.Pool({ connectionString, max: 10 });
  // An idle client dropped by the server must not stop the process.
  pool.on('error', () => {});
  return { db: drizzle(pool), close: () => pool.end() };
}

/** Applies each set in order, one process at a time. */
export async function runMigrations(connectionString: string, sets: readonly MigrationSet[]): Promise<void> {
  const client = new pg.Client({ connectionString });
  await client.connect();
  try {
    await client.query("select pg_advisory_lock(hashtext('platform.migrations'))");
    for (const set of sets) {
      await migrate(drizzle(client), {
        migrationsFolder: set.folder,
        migrationsTable: `migrations_${set.name.replaceAll('-', '_')}`,
      });
    }
  } finally {
    await client.end();
  }
}
