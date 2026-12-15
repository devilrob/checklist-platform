import EmbeddedPostgres from 'embedded-postgres';
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

/** Runs pg_ctl and waits for pg_ctl itself, not for the server it leaves running: that one keeps any pipe it inherits open. */
function run(file: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(file, args, { stdio: 'ignore', windowsHide: true });
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`pg_ctl stopped with code ${code}.`))));
  });
}

/**
 * Windows refuses to run postgres.exe from an administrator account, which is what a hosted CI runner is. pg_ctl starts the same
 * server with a restricted token, so it works there; the library only knows how to run postgres.exe itself.
 */
function pgCtl(): string {
  const library = fileURLToPath(import.meta.resolve('embedded-postgres'));
  return join(dirname(library), '..', '..', '@embedded-postgres', 'windows-x64', 'native', 'bin', 'pg_ctl.exe');
}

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
  let viaPgCtl = false;
  try {
    if (!existsSync(join(directory, 'PG_VERSION'))) await server.initialise();
    try {
      await server.start();
    } catch (error) {
      if (process.platform !== 'win32' || !output.join('\n').includes('administrative permissions')) throw error;
      await run(pgCtl(), ['-D', directory, '-l', `${directory}.log`, '-o', `-p ${port} -c listen_addresses=127.0.0.1`, '-w', '-t', '60', 'start']).catch((failure: unknown) => {
        output.push(existsSync(`${directory}.log`) ? readFileSync(`${directory}.log`, 'utf8') : 'pg_ctl left no log.');
        throw failure;
      });
      viaPgCtl = true;
    }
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
    stop: async () => {
      if (viaPgCtl) await run(pgCtl(), ['-D', directory, '-m', 'fast', '-w', 'stop']);
      else await server.stop();
    },
  };
}
