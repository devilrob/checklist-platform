// Installs, updates, breaks and rolls back a real packaged release against a real PostgreSQL.
import { connect, organizations, sessions, users } from '@platform/db';
import { startLocalPostgres } from '@platform/db/testing';
import forge from 'node-forge';
import { type ChildProcess, spawn } from 'node:child_process';
import { generateKeyPairSync } from 'node:crypto';
import { once } from 'node:events';
import { appendFile, cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { closeSync, existsSync, openSync, readFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { parseEnv } from 'node:util';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { buildRelease } from '../../../tools/release/lib.mjs';
import { backup, findPostgres, health, install, installedReleases, listBackups, paths, readState, restore, restoreBackup, rollback, type Services, createBundledCluster, updateDatabase, updateFromGithub, checkUpdate, setSettings, setup, prepareDatabase, update } from '../dist/index.js';
import { run } from '../dist/run.js';

const pgBin = process.env.PG_BIN!;
const winsw = process.env.WINSW!;

let directory: string;
let root: string;
let releases: string;
let postgres: Awaited<ReturnType<typeof startLocalPostgres>>;
let url: string;
let services: Services;
let publicKeyFile: string;
const manifests: Record<string, string> = {};
const log: string[] = [];
const report = (message: string) => log.push(message);

const freePort = () =>
  new Promise<number>((done) => {
    const server = createServer().listen(0, '127.0.0.1', () => {
      const { port } = server.address() as { port: number };
      server.close(() => done(port));
    });
  });

function certificate(passphrase: string): Buffer {
  const keys = forge.pki.rsa.generateKeyPair(2048);
  const cert = forge.pki.createCertificate();
  cert.publicKey = keys.publicKey;
  cert.serialNumber = '01';
  cert.validity.notBefore = new Date(Date.now() - 60_000);
  cert.validity.notAfter = new Date(Date.now() + 86_400_000);
  const subject = [{ name: 'commonName', value: 'platform.example.com' }];
  cert.setSubject(subject);
  cert.setIssuer(subject);
  cert.sign(keys.privateKey, forge.md.sha256.create());
  const p12 = forge.pkcs12.toPkcs12Asn1(keys.privateKey, [cert], passphrase, { algorithm: 'aes256' });
  return Buffer.from(forge.asn1.toDer(p12).getBytes(), 'binary');
}

/** Stands in for the Windows services, which need an elevated console. */
function processes(folder: string): Services {
  const running: ChildProcess[] = [];
  const layout = paths(folder);
  return {
    async start() {
      for (const app of ['api', 'worker']) {
        const script = join(layout.current, 'app', 'node_modules', '@platform', app, 'dist', 'main.js');
        const out = openSync(join(directory, 'processes.log'), 'a');
        running.push(spawn(join(layout.current, 'node', 'node.exe'), [`--env-file=${layout.env}`, script], { stdio: ['ignore', out, out] }));
        closeSync(out);
      }
    },
    async stop() {
      for (const child of running.splice(0)) {
        if (child.exitCode !== null) continue;
        const exited = once(child, 'exit');
        child.kill();
        await exited;
      }
    },
  };
}

async function companies(): Promise<string[]> {
  const database = connect(url);
  try {
    return (await database.db.select().from(organizations)).map((row) => row.name).sort();
  } finally {
    await database.close();
  }
}

async function addCompany(name: string) {
  const database = connect(url);
  try {
    await database.db.insert(organizations).values({ name });
  } finally {
    await database.close();
  }
}

beforeAll(async () => {
  if (!pgBin || !winsw) throw new Error('Set PG_BIN and WINSW (see README) to run the release tests');
  directory = await mkdtemp(join(tmpdir(), 'platform-release-'));
  root = join(directory, 'server');
  releases = join(directory, 'releases');
  await mkdir(releases);
  const keys = generateKeyPairSync('ed25519', {
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    publicKeyEncoding: { type: 'spki', format: 'pem' },
  });
  publicKeyFile = join(directory, 'release.pub');
  await writeFile(publicKeyFile, keys.publicKey);

  const build = (version: string, prepare?: (stage: string) => Promise<void>) =>
    buildRelease({ version, out: releases, privateKey: keys.privateKey, winsw, prepare });
  manifests.first = await build('8.1.0');
  manifests.second = await build('8.2.0');
  manifests.broken = await build('8.3.0', (stage) =>
    // Migrates something and then never answers, like a release with a bad migration step.
    writeFile(join(stage, 'app', 'node_modules', '@platform', 'api', 'dist', 'main.js'), `
      import { connect, organizations } from '@platform/db';
      const database = connect(process.env.DATABASE_URL);
      await database.db.insert(organizations).values({ name: 'left by the broken release' });
      process.exit(1);
    `),
  );

  postgres = await startLocalPostgres(join(directory, 'pg'));
  url = await postgres.createDatabase('platform');
  services = processes(root);
}, 900_000);

afterEach(({ task }) => {
  if (task.result?.state === 'fail') console.log(readFileSync(join(directory, 'processes.log'), 'utf8').slice(-4000));
});

afterAll(async () => {
  await services?.stop();
  await postgres?.stop();
  if (directory) await rm(directory, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
});

describe('a packaged release', () => {
  it('installs and answers over HTTPS with nothing else on the machine', async () => {
    await install(root, manifests.first!, publicKeyFile, report);
    const pfx = join(directory, 'server.pfx');
    await writeFile(pfx, certificate('test-passphrase'));
    const layout = paths(root);
    const template = await readFile(layout.env, 'utf8');
    expect(template).toMatch(/^APP_MASTER_KEY=.{44}$/m);
    // Later lines win.
    await appendFile(layout.env, [
      'HOST=127.0.0.1', `PORT=${await freePort()}`, `DATABASE_URL=${url}`, `PG_BIN=${pgBin}`,
      `TLS_PFX_PATH=${pfx}`, 'TLS_PFX_PASSPHRASE=test-passphrase', 'LOG_LEVEL=error', '',
    ].join('\n'));
    await services.start();
    await expect.poll(() => health(root), { timeout: 120_000, interval: 500 }).toBe(true);
    await addCompany('before update');
  });

  it('imports from a V7 folder with the packaged command', async () => {
    const v7 = join(directory, 'v7');
    await mkdir(v7, { recursive: true });
    const source = new DatabaseSync(join(v7, 'main-app.sqlite'));
    source.exec('create table kv_json (k text primary key, v text not null, updated_at integer not null)');
    source.prepare('insert into kv_json values (?, ?, 0)').run('kb', JSON.stringify([{ id: 'one', title: 'From V7', problem: 'p' }]));
    source.close();
    const layout = paths(root);
    const output = await run(join(layout.current, 'node', 'node.exe'), [
      join(layout.current, 'app', 'node_modules', '@platform', 'ops', 'dist', 'cli.js'),
      'import', 'knowledge-base', '--root', root, '--from', v7, '--apply',
    ]);
    expect(output).toContain('articles written, counted here: 1');
  });

  it('refuses a release that was altered or signed by someone else', async () => {
    const original = JSON.parse(await readFile(manifests.second!, 'utf8'));
    const forged = join(releases, 'forged.json');
    await writeFile(forged, JSON.stringify({ ...original, version: '8.9.0' }));
    await expect(update(root, forged, services, report)).rejects.toThrow('signature');
    await writeFile(forged, JSON.stringify({ ...original, version: '..' }));
    await expect(update(root, forged, services, report)).rejects.toThrow('version');
    const copy = join(directory, 'tampered');
    await mkdir(copy);
    await writeFile(join(copy, original.file), 'not the release');
    await writeFile(join(copy, 'manifest.json'), JSON.stringify(original));
    await expect(update(root, join(copy, 'manifest.json'), services, report)).rejects.toThrow('checksum');
    expect(await installedReleases(root)).toEqual(['8.1.0']);
    expect(await health(root)).toBe(true);
  });

  it('updates after backing up', async () => {
    await update(root, manifests.second!, services, report);
    expect((await readState(root))!.version).toBe('8.2.0');
    expect(await installedReleases(root)).toEqual(['8.1.0', '8.2.0']);
    expect(await listBackups(paths(root).backups)).toHaveLength(1);
    await addCompany('after update');
  });

  it('rolls back to the previous version and its data, keeping a copy of what it replaces', async () => {
    await rollback(root, services, report);
    expect((await readState(root))!).toEqual({ version: '8.1.0', previous: null });
    expect(await companies()).toEqual(['before update']);
    expect(await health(root)).toBe(true);
    expect((await listBackups(paths(root).backups)).some((item) => item.file.includes('before-rollback-from-8.2.0'))).toBe(true);
    await expect(rollback(root, services, report)).rejects.toThrow('no previous version');
  });

  it('installs again a version that was rolled back', async () => {
    await update(root, manifests.second!, services, report);
    expect((await readState(root))!.version).toBe('8.2.0');
    await expect(update(root, manifests.second!, services, report)).rejects.toThrow('already installed');
    await rollback(root, services, report);
    expect(await health(root)).toBe(true);
  });

  it('undoes an update that does not start, database included', async () => {
    await expect(update(root, manifests.broken!, services, report, 8)).rejects.toThrow('was restored');
    expect((await readState(root))!.version).toBe('8.1.0');
    expect(await installedReleases(root)).toEqual(['8.1.0', '8.2.0']);
    expect(await companies()).toEqual(['before update']);
    await expect.poll(() => health(root), { timeout: 30_000 }).toBe(true);
  });

  it('restores a backup, and leaves the database alone if the file is damaged', async () => {
    await services.stop();
    const database = { url, binDirectory: pgBin };
    // Someone is signed in when the backup is made.
    const seeded = connect(url);
    try {
      const [company] = await seeded.db.select().from(organizations).limit(1);
      const [person] = await seeded.db.insert(users).values({ orgId: company!.id, email: 'signed-in@example.com', displayName: 'Signed In', passwordHash: 'x', role: 'viewer' }).returning();
      await seeded.db.insert(sessions).values({ tokenHash: 'restore-test', userId: person!.id, csrfToken: 'x', expiresAt: new Date(Date.now() + 3_600_000) });
    } finally {
      await seeded.close();
    }
    const file = await backup(database, paths(root).backups, 'manual');
    await addCompany('added later');
    const damaged = join(directory, 'damaged.dump');
    await writeFile(damaged, (await readFile(file)).subarray(0, 200));
    await expect(restoreBackup(root, damaged, services, report)).rejects.toThrow();
    // Nothing changed and the application is back.
    expect(await companies()).toEqual(['added later', 'before update']);
    await expect.poll(() => health(root), { timeout: 60_000, interval: 500 }).toBe(true);
    await services.stop();
    await restore(database, file);
    expect(await companies()).toEqual(['before update']);
    // The session that was open in the backup is not valid after the restore: everyone signs in again.
    const after = connect(url);
    try {
      expect(await after.db.select().from(sessions)).toEqual([]);
    } finally {
      await after.close();
    }
  });
});

describe('the guided setup', () => {
  const admin = () => {
    const parsed = new URL(url);
    return { pgBin, host: parsed.hostname, port: parsed.port, admin: decodeURIComponent(parsed.username), adminPassword: decodeURIComponent(parsed.password) };
  };

  it('creates the role and the database, and never touches one that holds data', async () => {
    const created = await prepareDatabase({ ...admin(), role: 'setuprole', database: 'setupdb' });
    expect(created).toMatch(/^postgres:\/\/setuprole:[0-9a-f]{48}@/);
    // The role can create tables in its database; an empty database is reused, one with tables is refused.
    await run(join(pgBin, 'psql'), ['--no-psqlrc', created, '-c', 'create table kept (id int)']);
    await expect(prepareDatabase({ ...admin(), role: 'setuprole', database: 'setupdb' })).rejects.toThrow('already holds data');
    // A role that exists for something else is not ours to reset.
    await expect(prepareDatabase({ ...admin(), role: 'setuprole', database: 'otherdb' })).rejects.toThrow('already exists');
    await expect(prepareDatabase({ ...admin(), adminPassword: 'wrong' })).rejects.toThrow('Cannot connect');
    await expect(prepareDatabase({ ...admin(), role: 'bad name;' })).rejects.toThrow('not valid');
  });

  it('goes from an empty folder to an answering application', async () => {
    const fresh = join(directory, 'guided');
    const fake = processes(fresh);
    const port = String(await freePort());
    const pfx = join(directory, 'guided.pfx');
    await writeFile(pfx, certificate('guided-passphrase'));
    const steps: string[] = [];
    try {
      const result = await setup(
        { root: fresh, ...{ pgBin, pgHost: admin().host, pgPort: admin().port, pgAdmin: admin().admin, pgAdminPassword: admin().adminPassword }, serverName: 'platform.example.com', port, pfx: '', pfxPassphrase: '', firewall: false },
        manifests.first!, publicKeyFile, (message) => steps.push(message),
        { services: fake, database: (options) => prepareDatabase({ ...options, role: 'guidedrole', database: 'guideddb' }), register: async () => undefined, certificate: async (file, passphrase) => { await writeFile(file, certificate(passphrase)); }, wait: 120 },
      );
      expect(result.address).toBe(`https://platform.example.com:${port}`);
      expect(result.setupCode).toMatch(/\S{6,}/);
      expect(steps.join('\n')).toContain('Self-signed certificate made');
      const settings = await readFile(paths(fresh).env, 'utf8');
      expect(settings).toMatch(/^DATABASE_URL=postgres:\/\/guidedrole:[0-9a-f]{48}@/m);
      expect(settings).toMatch(/^TLS_PFX_PASSPHRASE=[0-9a-f]{32}$/m);
      expect(settings).toMatch(/^APP_MASTER_KEY=.{44}$/m);
      expect(await health(fresh)).toBe(true);
      // A second run on the same folder is refused before anything is created.
      await expect(setup({ root: fresh, pgBin, pgHost: 'h', pgPort: '1', pgAdmin: 'a', pgAdminPassword: 'p', serverName: 's', port, pfx, pfxPassphrase: 'x', firewall: false }, manifests.first!, publicKeyFile, report)).rejects.toThrow('use update');
    } finally {
      await fake.stop();
    }
  });

  it('installs the PostgreSQL the release carries and uses it', async () => {
    const fresh = join(directory, 'bundled');
    const fake = processes(fresh);
    const port = String(await freePort());
    const source = join(pgBin, '..');
    // Stands in for the Windows service: the same cluster, started by hand.
    const start = async (folder: string) => {
      // pg_ctl, because postgres.exe refuses to run from an administrator account (a hosted runner is one). With no pipes: the server must not hold this test's output open.
      await new Promise<void>((resolve, reject) => {
        const child = spawn(join(folder, 'pgsql', 'bin', 'pg_ctl.exe'), ['-D', join(folder, 'pgdata'), '-l', join(folder, 'pg-start.log'), '-w', '-t', '60', 'start'], { stdio: 'ignore', windowsHide: true });
        child.on('error', reject);
        child.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`pg_ctl start stopped with code ${code}`))));
      });
      await expect.poll(() => run(join(folder, 'pgsql', 'bin', 'pg_isready.exe'), ['-h', '127.0.0.1', '-p', port]).then(() => true, () => false), { timeout: 60_000, interval: 500 }).toBe(true);
    };
    try {
      const result = await setup(
        { root: fresh, pgBin: '', pgHost: '', pgPort: port, pgAdmin: '', pgAdminPassword: '', serverName: 'platform.example.com', port: String(await freePort()), pfx: '', pfxPassphrase: '', firewall: false, bundled: { source, port }, updateRepository: 'owner/name', updateToken: 'read-only-token' },
        manifests.first!, publicKeyFile, report,
        { services: fake, register: async () => undefined, certificate: async (file, passphrase) => { await writeFile(file, certificate(passphrase)); }, cluster: (root, from, number, say) => createBundledCluster(root, from, number, say, start), wait: 120 },
      );
      expect(result.setupCode).toBeTruthy();
      const settings = await readFile(paths(fresh).env, 'utf8');
      expect(parseEnv(settings).PG_BIN).toBe(join(fresh, 'pgsql', 'bin'));
      expect(settings).toMatch(new RegExp(`^DATABASE_URL=postgres://platform:[0-9a-f]{48}@127.0.0.1:${port}/platform`, 'm'));
      expect(await health(fresh)).toBe(true);
      // Closed to everyone but administrators, so this test cannot read it: it only checks that it exists.
      expect(await readdir(join(fresh, 'config'))).toContain('postgres-admin.txt');
      expect(parseEnv(settings).UPDATE_REPOSITORY).toBe('owner/name');
      expect(existsSync(join(fresh, 'Update.cmd'))).toBe(true);
      // A second PostgreSQL in the same folder is refused.
      await expect(createBundledCluster(fresh, source, port, report, start)).rejects.toThrow('already holds a PostgreSQL');

      // The included PostgreSQL: a newer minor version in the installed release replaces the programs, a bad one is undone.
      await cp(source, join(paths(fresh).releases, '8.1.0', 'pgsql'), { recursive: true });
      let offered = 7;
      let failNext = false;
      const versionOf = async (bin: string) => {
        const incoming = bin.startsWith(join(fresh, 'current'));
        return { major: incoming && offered >= 100 ? 19 : 18, minor: incoming ? offered % 100 : 7 };
      };
      const server = {
        stop: async () => { await run(join(fresh, 'pgsql', 'bin', 'pg_ctl.exe'), ['stop', '-m', 'fast', '-D', join(fresh, 'pgdata')]); },
        start: async () => {
          if (failNext) {
            failNext = false;
            throw new Error('does not start');
          }
          await start(fresh);
        },
      };
      expect(await updateDatabase(fresh, fake, report, { server, versionOf })).toBe('current');
      offered = 100;
      await expect(updateDatabase(fresh, fake, report, { server, versionOf })).rejects.toThrow('needs a migration');
      offered = 9;
      failNext = true;
      await expect(updateDatabase(fresh, fake, report, { server, versionOf, healthSeconds: 60 })).rejects.toThrow('restored');
      expect(existsSync(join(fresh, 'pgsql', 'bin', 'postgres.exe'))).toBe(true);
      expect(existsSync(join(fresh, 'pgsql.18.7'))).toBe(false);
      await expect.poll(() => health(fresh), { timeout: 60_000, interval: 500 }).toBe(true);
      expect(await updateDatabase(fresh, fake, report, { server, versionOf, healthSeconds: 120 })).toBe('updated');
      expect(existsSync(join(fresh, 'pgsql.18.7', 'bin', 'postgres.exe'))).toBe(true);
      await expect.poll(() => health(fresh), { timeout: 60_000, interval: 500 }).toBe(true);

      // The application: a newer release on GitHub is found, downloaded, verified and installed; the same one again is a no-op.
      const second = JSON.parse(await readFile(manifests.second!, 'utf8')) as { file: string };
      const served: Record<string, string> = { '/assets/m': manifests.second!, '/assets/z': join(releases, second.file) };
      const github = async (url: string | URL | Request) => {
        const address = String(url);
        if (address.endsWith('/releases/latest')) {
          return new Response(JSON.stringify({ tag_name: 'v8.2.0', body: 'Second', draft: false, prerelease: false, assets: [
            { name: 'platform-8.2.0.json', url: 'https://api.github.com/assets/m' }, { name: second.file, url: 'https://api.github.com/assets/z' },
          ] }));
        }
        const file = served[new URL(address).pathname];
        return file ? new Response(await readFile(file)) : new Response('missing', { status: 404 });
      };
      expect(await checkUpdate(fresh, undefined, github as typeof fetch)).toMatchObject({ current: '8.1.0', newer: true });
      expect((await updateFromGithub(fresh, fake, report, { fetcher: github as typeof fetch, healthSeconds: 120 })).release?.version).toBe('8.2.0');
      expect((await readState(fresh))!.version).toBe('8.2.0');
      await expect.poll(() => health(fresh), { timeout: 60_000, interval: 500 }).toBe(true);
      expect((await updateFromGithub(fresh, fake, report, { fetcher: github as typeof fetch })).newer).toBe(false);
      expect(existsSync(join(paths(fresh).data, 'downloads'))).toBe(false);
    } finally {
      await fake.stop();
      await run(join(fresh, 'pgsql', 'bin', 'pg_ctl.exe'), ['stop', '-m', 'fast', '-D', join(fresh, 'pgdata')]).catch(() => undefined);
      // The password file is closed to everyone but administrators; this test is not elevated and must be able to delete it.
      await run('icacls', [join(fresh, 'config', 'postgres-admin.txt'), '/grant', `${process.env.USERDOMAIN}\\${process.env.USERNAME}:F`]).catch(() => undefined);
    }
  }, 1_200_000);

  it('keeps unknown lines when it fills in the settings', async () => {
    const file = join(directory, 'settings.env');
    await writeFile(file, '# note\nPORT=443\nOTHER=1\n');
    await setSettings(file, { PORT: '8443', ADDED: 'yes' });
    expect(await readFile(file, 'utf8')).toBe('# note\nPORT=8443\nOTHER=1\nADDED=yes\n');
  });

  it('writes values the settings parser reads back unchanged', async () => {
    const file = join(directory, 'quoted.env');
    await writeFile(file, 'A=\nB=\nC=\nD=\nE=\nF=\n');
    const values = { A: 'abc#def', B: 'with space "and" quotes', C: "it's # \"both\"", D: String.raw`C:\folder\file.pfx`, E: String.raw`C:\new folder\PostgreSQL\bin`, F: String.raw`x\n # y` };
    await setSettings(file, values);
    expect(parseEnv(await readFile(file, 'utf8'))).toEqual(values);
    await expect(setSettings(file, { A: 'a\nb' })).rejects.toThrow('line break');
  });

  it('finds the newest PostgreSQL in the usual place', async () => {
    const programs = join(directory, 'Program Files');
    for (const version of ['15', '17']) {
      await mkdir(join(programs, 'PostgreSQL', version, 'bin'), { recursive: true });
      await writeFile(join(programs, 'PostgreSQL', version, 'bin', 'psql.exe'), '');
    }
    await mkdir(join(programs, 'PostgreSQL', '18', 'bin'), { recursive: true });
    expect(await findPostgres(programs)).toBe(join(programs, 'PostgreSQL', '17', 'bin'));
    expect(await findPostgres(join(directory, 'nowhere'))).toBeNull();
  });
});
