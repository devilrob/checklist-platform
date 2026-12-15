import EmbeddedPostgres from 'embedded-postgres';
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
import pg from 'pg';

async function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      server.close(() => resolve(typeof address === 'object' && address ? address.port : 0));
    });
  });
}

export interface LocalPostgres {
  url: (database: string) => string;
  createDatabase: (name: string) => Promise<string>;
  stop: () => Promise<void>;
}

/** A private PostgreSQL for development and tests, listening on 127.0.0.1 only. */
export async function startLocalPostgres(directory: string, options: { port?: number } = {}): Promise<LocalPostgres> {
  const port = options.port ?? (await freePort());
  const password = 'local-development-only';
  const output: string[] = [];
  const server = new EmbeddedPostgres({
    databaseDir: directory,
    port,
    user: 'platform',
    password,
    // The package would delete the folder before Windows releases it; the caller removes it.
    persistent: true,
    initdbFlags: ['--encoding=UTF8', '--locale=C'],
    postgresFlags: ['-c', 'listen_addresses=127.0.0.1'],
    onLog: (line) => { output.push(String(line)); output.splice(0, Math.max(0, output.length - 60)); },
    onError: (line) => { output.push(String(line)); output.splice(0, Math.max(0, output.length - 60)); },
  });
  try {
    if (!existsSync(join(directory, 'PG_VERSION'))) await server.initialise();
    await server.start();
  } catch (error) {
    // The library rejects without a message when the server stops by itself while starting: its own output says why.
    throw new Error(`PostgreSQL did not start: ${error instanceof Error ? error.message : 'stopped early'}\n${output.join('\n')}`, { cause: error });
  }
  const url = (database: string) => `postgres://platform:${password}@127.0.0.1:${port}/${database}`;
  return {
    url,
    async createDatabase(name) {
      const client = new pg.Client({ connectionString: url('postgres') });
      await client.connect();
      try {
        const found = await client.query('select 1 from pg_database where datname = $1', [name]);
        if (!found.rowCount) await client.query(`create database "${name.replaceAll('"', '')}"`);
      } finally {
        await client.end();
      }
      return url(name);
    },
    stop: () => server.stop(),
  };
}
