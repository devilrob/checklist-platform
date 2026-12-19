import { randomBytes } from 'node:crypto';
import { copyFile, mkdir, readdir, readFile, rename, rm, symlink, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { get as httpGet } from 'node:http';
import { get as httpsGet } from 'node:https';
import { dirname, join, resolve } from 'node:path';
import { parseEnv } from 'node:util';
import { extractZip, zipEntries } from './archive.js';
import { cleanOldCopies, keepCopiesFrom, recentLogLines } from './care.js';
import { assertNoOperationalData } from './package-safety.js';
import { backup, type Database, restore } from './backup.js';
import { assertVersion, type ReleaseManifest, sha256File, verifyManifest } from './signature.js';

export const paths = (root: string) => ({
  root: resolve(root),
  releases: join(root, 'releases'),
  current: join(root, 'current'),
  env: join(root, 'config', '.env'),
  publicKey: join(root, 'config', 'release.pub'),
  data: join(root, 'data'),
  backups: join(root, 'data', 'backups'),
  state: join(root, 'data', 'installation.json'),
  service: join(root, 'service'),
});

export interface Services {
  start(): Promise<void>;
  stop(): Promise<void>;
}

export interface State {
  version: string;
  previous: { version: string; backup: string } | null;
}

export type Report = (message: string) => void;

export async function readState(root: string): Promise<State | null> {
  const text = await readFile(paths(root).state, 'utf8').catch(() => null);
  return text ? (JSON.parse(text) as State) : null;
}

const writeState = (root: string, state: State) => writeFile(paths(root).state, `${JSON.stringify(state, null, 2)}\n`);

export async function readServerSettings(root: string): Promise<Record<string, string>> {
  return parseEnv(await readFile(paths(root).env, 'utf8')) as Record<string, string>;
}

async function database(root: string): Promise<Database> {
  const settings = await readServerSettings(root);
  if (!settings.DATABASE_URL || !settings.PG_BIN) throw new Error('DATABASE_URL and PG_BIN must be set in config\\.env');
  return { url: settings.DATABASE_URL, binDirectory: settings.PG_BIN };
}

/** Antivirus holds freshly written files for a moment, which blocks renaming their folder on Windows. */
export async function renameWhenReleased(from: string, to: string): Promise<void> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await rename(from, to);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (attempt >= 60 || (code !== 'EPERM' && code !== 'EACCES' && code !== 'EBUSY')) throw error;
      await new Promise((done) => setTimeout(done, 500));
    }
  }
}

/** Checks the signature and the contents before anything is unpacked. */
async function unpack(root: string, manifestFile: string): Promise<ReleaseManifest> {
  const layout = paths(root);
  const publicKey = await readFile(layout.publicKey, 'utf8');
  const manifest = verifyManifest(JSON.parse(await readFile(manifestFile, 'utf8')), publicKey);
  const archive = join(dirname(manifestFile), manifest.file);
  if ((await sha256File(archive)) !== manifest.sha256) throw new Error('The release file does not match its checksum');
  const target = join(layout.releases, manifest.version);
  if ((await readState(root))?.version === manifest.version) throw new Error(`Version ${manifest.version} is already installed`);
  // A version left by a rollback is unpacked again from the verified file.
  await rm(target, { recursive: true, force: true });
  const staging = `${target}.staging`;
  await rm(staging, { recursive: true, force: true });
  await mkdir(staging, { recursive: true });
  // Looked at before anything is written: a release must not carry what belongs to this installation.
  assertNoOperationalData(await zipEntries(resolve(archive)));
  await extractZip(resolve(archive), staging);
  // Renamed only when complete.
  await renameWhenReleased(staging, target);
  return manifest;
}

/** `current` is a junction, which needs no special rights and switches in one step. */
async function pointTo(root: string, version: string): Promise<void> {
  const layout = paths(root);
  await rm(layout.current, { recursive: true, force: true });
  await symlink(resolve(layout.releases, assertVersion(version)), layout.current, 'junction');
}

/** Where this machine reaches a server listening on `host`. */
export function probeAddress(host: string): string {
  if (host === '0.0.0.0') return '127.0.0.1';
  return host === '::' ? '::1' : host;
}

/** Whether the application answers. With `ready` it also needs the worker and the database, which is what a load balancer asks. */
export async function health(root: string, path = '/api/health'): Promise<boolean> {
  const settings = await readServerSettings(root);
  const tls = Boolean(settings.TLS_PFX_PATH);
  const port = Number(settings.PORT ?? 3000);
  const host = probeAddress(settings.HOST ?? '127.0.0.1');
  return new Promise((done) => {
    // Asks this same machine whether it answers; the certificate names the public host, not this address.
    const request = tls
      ? httpsGet({ host, port, path, rejectUnauthorized: false, timeout: 3000 }, answer)
      : httpGet({ host, port, path, timeout: 3000 }, answer);
    function answer(response: { statusCode?: number; resume: () => void }) {
      response.resume();
      done(response.statusCode === 200);
    }
    request.on('error', () => done(false));
    request.on('timeout', () => request.destroy());
  });
}

export async function waitForHealth(root: string, seconds: number, path?: string): Promise<boolean> {
  for (let elapsed = 0; elapsed < seconds; elapsed += 1) {
    if (await health(root, path)) return true;
    await new Promise((done) => setTimeout(done, 1000));
  }
  return false;
}

const newServerSettings = (data: string) => `NODE_ENV=production
HOST=0.0.0.0
PORT=443
DATABASE_URL=
PG_BIN=
TLS_PFX_PATH=
TLS_PFX_PASSPHRASE=
# Encrypts stored secrets. Back it up apart from the database; without it they cannot be read.
APP_MASTER_KEY=${randomBytes(32).toString('base64')}
DATA_DIR=${data}
UPDATE_SOURCE=
# Updates from a private GitHub repository: owner/name and a token that can only read its releases.
UPDATE_REPOSITORY=
UPDATE_TOKEN=
# stable follows full releases; next also follows pre-releases.
UPDATE_CHANNEL=stable
# How many old versions and pre-update backups to keep after an update (2 to 100).
KEEP_COPIES=5
`;

/** First installation: unpacks the release and records the key every later update must be signed with. */
export async function install(root: string, manifestFile: string, publicKeyFile: string, report: Report): Promise<void> {
  const layout = paths(root);
  if (await readState(root)) throw new Error('This folder already has an installation; use update');
  for (const folder of [layout.releases, dirname(layout.env), layout.backups, layout.service]) await mkdir(folder, { recursive: true });
  await copyFile(publicKeyFile, layout.publicKey);
  if (!existsSync(layout.env)) await writeFile(layout.env, newServerSettings(layout.data));
  const manifest = await unpack(root, manifestFile);
  await pointTo(root, manifest.version);
  await writeState(root, { version: manifest.version, previous: null });
  report(`Version ${manifest.version} unpacked`);
}

/**
 * Backs up, switches and checks health. A release that does not come up is undone, database included,
 * because it may already have migrated it.
 */
export async function update(root: string, manifestFile: string, services: Services, report: Report, healthSeconds = 90): Promise<void> {
  const state = await readState(root);
  if (!state) throw new Error('Nothing is installed in this folder');
  const db = await database(root);
  const manifest = await unpack(root, manifestFile);
  report(`Version ${manifest.version} verified and unpacked`);
  // If everything worked before, everything must work after; if something was already broken, the update is not blamed for it.
  const wasReady = await health(root, '/api/health/ready');
  await services.stop();
  let file: string;
  try {
    file = await backup(db, paths(root).backups, `before-${manifest.version}`);
  } catch (error) {
    await services.start();
    await rm(join(paths(root).releases, manifest.version), { recursive: true, force: true });
    throw error;
  }
  report(`Database backed up to ${file}`);
  await pointTo(root, manifest.version);
  const started = await services.start().then(() => waitForHealth(root, healthSeconds), () => false);
  const complete = started && (!wasReady || (await waitForHealth(root, healthSeconds, '/api/health/ready')));
  if (!complete) {
    report(started ? `Version ${manifest.version} runs but the worker or the database is not ready; going back to ${state.version}` : `Version ${manifest.version} did not start; going back to ${state.version}`);
    // What the services said before they stopped, while it is still there to read.
    for (const line of await recentLogLines(join(paths(root).data, 'logs'))) report(line);
    await services.stop();
    await pointTo(root, state.version);
    await restore(db, file);
    await services.start();
    await rm(join(paths(root).releases, manifest.version), { recursive: true, force: true });
    throw new Error(`Update failed; ${state.version} was restored`);
  }
  await writeState(root, { version: manifest.version, previous: { version: state.version, backup: file } });
  report(`Version ${manifest.version} is running`);
  // Housekeeping never makes a good update fail.
  try {
    const removed = await cleanOldCopies(paths(root), { version: manifest.version, previous: { version: state.version, backup: file } }, keepCopiesFrom((await readServerSettings(root)).KEEP_COPIES));
    if (removed.versions.length + removed.backups.length > 0) report(`Removed ${removed.versions.length} old version(s) and ${removed.backups.length} old backup(s)`);
  } catch (error) {
    report(`Old copies could not be removed: ${(error as Error).message}`);
  }
}

/** Returns to the version before the last update with the database as it was then. */
export async function rollback(root: string, services: Services, report: Report, healthSeconds = 90): Promise<void> {
  const state = await readState(root);
  if (!state?.previous) throw new Error('There is no previous version to return to');
  const { version, backup: file } = state.previous;
  const db = await database(root);
  await services.stop();
  const safety = await backup(db, paths(root).backups, `before-rollback-from-${state.version}`);
  report(`Current data saved to ${safety}`);
  await restore(db, file);
  await pointTo(root, version);
  await services.start();
  await writeState(root, { version, previous: null });
  if (!(await waitForHealth(root, healthSeconds))) throw new Error(`Version ${version} was restored but does not answer`);
  report(`Version ${version} is running`);
}

/** Replaces the database with a backup. The services come back whether or not it worked. */
export async function restoreBackup(root: string, file: string, services: Services, report: Report): Promise<void> {
  const db = await database(root);
  await services.stop();
  try {
    report(`Current data saved to ${await backup(db, paths(root).backups, 'before-restore')}`);
    await restore(db, file);
  } finally {
    await services.start();
  }
}

export async function installedReleases(root: string): Promise<string[]> {
  return (await readdir(paths(root).releases)).filter((name) => !name.endsWith('.staging')).sort();
}
