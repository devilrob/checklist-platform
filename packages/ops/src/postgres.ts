import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Report } from './installation.js';
import { run } from './run.js';

/** The Windows service that runs the PostgreSQL included in the release. */
export const DATABASE_SERVICE = 'PlatformDatabase';

const NETWORK_SERVICE = '*S-1-5-20';
const ADMINISTRATORS = '*S-1-5-32-544';
const SYSTEM = '*S-1-5-18';

export const bundledLayout = (root: string) => ({
  binaries: join(root, 'pgsql'),
  bin: join(root, 'pgsql', 'bin'),
  data: join(root, 'pgdata'),
  adminFile: join(root, 'config', 'postgres-admin.txt'),
});

export interface BundledCluster {
  pgBin: string;
  host: string;
  port: string;
  admin: string;
  adminPassword: string;
}

/**
 * Creates the database server from the files the release carries, on this machine only. `register` turns it into a
 * Windows service (needs an elevated console); tests start it themselves.
 */
export async function createBundledCluster(
  root: string, source: string, port: string, report: Report, register: (root: string) => Promise<void> = registerDatabaseService,
): Promise<BundledCluster> {
  const layout = bundledLayout(root);
  if (existsSync(layout.binaries) || existsSync(layout.data)) throw new Error(`${root} already holds a PostgreSQL; remove it or use an existing server`);
  if (!existsSync(join(source, 'bin', 'initdb.exe'))) throw new Error('This release does not carry PostgreSQL');
  const password = randomBytes(24).toString('hex');
  await mkdir(join(root, 'config'), { recursive: true });
  await mkdir(layout.data, { recursive: true });
  report('Copying PostgreSQL');
  await cp(source, layout.binaries, { recursive: true });
  // PostgreSQL gives up administrator rights when it runs, so the account that creates the files needs its own permission.
  const me = `${process.env.USERDOMAIN ?? ''}\\${process.env.USERNAME ?? ''}`;
  // The data folder is for the database account, administrators and the system only; nothing is inherited from the folder above.
  await run('icacls', [layout.data, '/inheritance:r', '/grant:r', `${me}:(OI)(CI)F`, `${ADMINISTRATORS}:(OI)(CI)F`, `${SYSTEM}:(OI)(CI)F`, `${NETWORK_SERVICE}:(OI)(CI)F`, '/Q']);
  await run('icacls', [layout.binaries, '/grant', `${me}:(OI)(CI)F`, `${NETWORK_SERVICE}:(OI)(CI)RX`, '/Q']);
  // The folder is closed before the password is written, so no other account can read it even for a moment.
  const secret = join(root, 'pg-init');
  await mkdir(secret, { recursive: true });
  await run('icacls', [secret, '/inheritance:r', '/grant:r', `${me}:(OI)(CI)F`, `${ADMINISTRATORS}:(OI)(CI)F`, `${SYSTEM}:(OI)(CI)F`, '/Q']);
  const passwordFile = join(secret, 'pg.pw');
  await writeFile(passwordFile, password);
  try {
    await run(join(layout.bin, 'initdb.exe'), ['-D', layout.data, '-U', 'postgres', `--pwfile=${passwordFile}`, '--auth=scram-sha-256', '--encoding=UTF8', '--locale=C']);
  } finally {
    await rm(secret, { recursive: true, force: true });
  }
  await writeFile(join(layout.data, 'postgresql.conf'), `\nlisten_addresses = '127.0.0.1'\nport = ${Number(port)}\n`, { flag: 'a' });
  // The password file is for administrators and the system only.
  // Created empty and closed first, then filled.
  await writeFile(layout.adminFile, '');
  await run('icacls', [layout.adminFile, '/inheritance:r', '/grant:r', `${me}:F`, `${ADMINISTRATORS}:F`, `${SYSTEM}:F`, '/Q']);
  await writeFile(layout.adminFile, `${password}\n`);
  await register(root);
  report('PostgreSQL installed and running');
  return { pgBin: layout.bin, host: '127.0.0.1', port, admin: 'postgres', adminPassword: password };
}

/** Registers the cluster as a service that starts with Windows, runs it and waits until it accepts connections. */
export async function registerDatabaseService(root: string): Promise<void> {
  const layout = bundledLayout(root);
  await run(join(layout.bin, 'pg_ctl.exe'), ['register', '-N', DATABASE_SERVICE, '-D', layout.data, '-U', 'NT AUTHORITY\\NetworkService', '-S', 'auto']);
  await run('net', ['start', DATABASE_SERVICE]);
  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (await run(join(layout.bin, 'pg_isready.exe'), ['-h', '127.0.0.1', '-p', await portOf(layout.data)]).then(() => true, () => false)) return;
    await new Promise((done) => setTimeout(done, 1000));
  }
  throw new Error('PostgreSQL did not start; read the Windows event log and the folder pgdata\\log');
}

async function portOf(data: string): Promise<string> {
  return /^port = (\d+)$/m.exec(await readFile(join(data, 'postgresql.conf'), 'utf8'))?.[1] ?? '5432';
}

/** Stops and removes the database service; the files stay. */
export async function removeDatabaseService(root: string): Promise<void> {
  const layout = bundledLayout(root);
  if (!existsSync(layout.bin)) return;
  await run('net', ['stop', DATABASE_SERVICE]).catch(() => undefined);
  await run(join(layout.bin, 'pg_ctl.exe'), ['unregister', '-N', DATABASE_SERVICE]);
}

export const hasBundledDatabase = (root: string) => existsSync(bundledLayout(root).data);
