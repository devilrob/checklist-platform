import { hostname } from 'node:os';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { parseArgs } from 'node:util';
import { backup, listBackups } from './backup.js';
import { health, install, paths, readServerSettings, readState, restoreBackup, rollback, update } from './installation.js';
import { run } from './run.js';
import { existsSync } from 'node:fs';
import { readFile, rm } from 'node:fs/promises';
import { basename, dirname } from 'node:path';
import { bundledLayout, removeDatabaseService, updateDatabase } from './postgres.js';
import { runUpdater } from './updater.js';
import { type Ask, findPostgres, setup } from './setup.js';
import { checkToken } from './github.js';
import { checkUpdate, updateFromGithub } from './updates.js';
import { ensureUpdater, registerServices, unregisterServices, windowsServices } from './windows-services.js';

const USAGE = `platform <command> --root <folder>

  setup     --manifest <file> --key <public key>   Guided first installation (asks what it needs)
  install   --manifest <file> --key <public key>   First installation
  services  [--remove]                             Register or remove the Windows services
  start | stop | status
  update    --manifest <file> | --github           Back up, switch and check; undo on failure
  update-database                                  Newer minor version of the included PostgreSQL, from the installed release
  updater                                          Runs the updater service (installed by setup)
  check-update [--channel next]                    Is there a newer release on GitHub?
  rollback  --yes                                  Previous version and its database
  backup
  recover-admin <email>                  Make an existing local account an administrator again
  import    <module> --from <V7 folder> [--apply]  Trial run unless --apply
  restore   --file <backup> --yes                  Replace the database
`;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    root: { type: 'string' }, manifest: { type: 'string' }, key: { type: 'string' }, file: { type: 'string' },
    from: { type: 'string' }, apply: { type: 'boolean' }, company: { type: 'string' },
    yes: { type: 'boolean' }, remove: { type: 'boolean' },
    'pg-bin': { type: 'string' }, 'pg-host': { type: 'string' }, 'pg-port': { type: 'string' }, 'pg-admin': { type: 'string' }, github: { type: 'boolean' }, 'update-repository': { type: 'string' }, channel: { type: 'string' }, 'bundled-postgres': { type: 'boolean' }, 'existing-postgres': { type: 'boolean' }, 'db-role': { type: 'string' }, 'db-name': { type: 'string' },
    'server-name': { type: 'string' }, port: { type: 'string' }, pfx: { type: 'string' }, firewall: { type: 'boolean' },
  },
});

const need = (value: string | undefined, name: string): string => {
  if (!value) throw new Error(`--${name} is required`);
  return resolve(value);
};
const channelOf = () => (values.channel === 'next' ? 'next' : values.channel === 'stable' ? 'stable' : undefined);
const confirm = () => {
  if (!values.yes) throw new Error('This replaces data. Add --yes to go ahead.');
};
const report = (message: string) => console.log(message);

/** Questions on the console; a flag or environment variable answers without asking. */
function asker(): { ask: Ask; close: () => void } {
  let hidden = false;
  // What is typed for a secret never reaches the screen.
  const output = new Writable({ write(chunk, _encoding, done) { if (!hidden) process.stdout.write(chunk); done(); } });
  const reader = createInterface({ input: process.stdin, output, terminal: Boolean(process.stdin.isTTY), historySize: 0 });
  const ask: Ask = async (question, options = {}) => {
    const text = `${question}${options.fallback ? ` [${options.fallback}]` : ''}: `;
    let typed: string;
    if (options.secret) {
      // Written directly: readline would redraw the line and wipe it, and nothing typed is shown.
      process.stdout.write(`${text}(typing is hidden; paste it and press Enter) `);
      hidden = true;
      typed = await reader.question('');
      hidden = false;
      process.stdout.write(typed ? `\n  received ${typed.length} characters\n` : '\n');
    } else {
      // The text is readline's own prompt, so it is not erased when the line is redrawn.
      typed = await reader.question(text);
    }
    // A password keeps every character, spaces included.
    const answer = options.secret ? typed : typed.trim();
    return answer || options.fallback || '';
  };
  return { ask, close: () => reader.close() };
}

async function guidedSetup(rootFlag: string | undefined) {
  const { ask, close } = asker();
  try {
    console.log('Checklist Platform setup. Press Enter to accept the value in [brackets].\n');
    const root = resolve(rootFlag ?? (await ask('Install folder', { fallback: 'C:\\Platform' })));
    const bundledFiles = bundledLayout(root);
    // A setup that stopped halfway leaves its PostgreSQL behind and would refuse to start again.
    const holdsDatabase = existsSync(bundledFiles.binaries) || existsSync(bundledFiles.data);
    // Services are registered at the end of a setup: without them an earlier attempt stopped halfway and never ran.
    const everRan = existsSync(join(paths(root).service, 'platform-api.exe'));
    // Whatever database it uses, an installation that has services is a working one.
    if (everRan) throw new Error(`${root} already has an installation. Use update or restore; setup is for an empty folder`);
    if (holdsDatabase || (await readState(root))) {
      const leftovers = ['pgsql', 'pgdata', 'pg-init', 'releases', 'current', 'config', 'data', 'service'];
      if (!/^y/i.test(await ask(`A previous setup stopped halfway in ${root} (the application never started). Delete what it left (${leftovers.join(', ')}) and start again? (y/n)`, { fallback: 'n' }))) throw new Error(`Delete what the stopped setup left in ${root} or choose another folder`);
      // Its database service is still registered, and perhaps running, with the files open.
      await removeDatabaseService(root).catch(() => undefined);
      for (const name of leftovers) await rm(join(root, name), { recursive: true, force: true });
      for (const name of ['Update.cmd', 'Update.ps1']) await rm(join(root, name), { force: true });
    }
    // The release unpacked for this setup carries its own PostgreSQL next to the node folder.
    const source = join(dirname(dirname(process.execPath)), 'pgsql');
    const useBundled = existsSync(join(source, 'bin', 'initdb.exe')) && !values['existing-postgres']
      && (values['bundled-postgres'] ?? !/^n/i.test(await ask('Install the PostgreSQL included in this release? (y/n)', { fallback: 'y' })));
    const found = useBundled ? null : await findPostgres();
    const pgBin = useBundled ? '' : values['pg-bin'] ?? (await ask('PostgreSQL bin folder', { fallback: found ?? undefined }));
    const pgHost = useBundled ? '' : values['pg-host'] ?? (await ask('PostgreSQL host', { fallback: 'localhost' }));
    const pgPort = useBundled ? (values['pg-port'] ?? '5433') : values['pg-port'] ?? (await ask('PostgreSQL port', { fallback: '5432' }));
    const pgAdmin = useBundled ? '' : values['pg-admin'] ?? (await ask('PostgreSQL administrator', { fallback: 'postgres' }));
    const pgAdminPassword = useBundled ? '' : process.env.PGADMINPASSWORD ?? (await ask('Its password (not kept)', { secret: true }));
    const serverName = values['server-name'] ?? (await ask('Server name people will type', { fallback: hostname().toLowerCase() }));
    const port = values.port ?? (await ask('Port', { fallback: '443' }));
    const pfx = values.pfx ?? (await ask('Company certificate (.pfx file), empty to make a self-signed one'));
    const pfxPassphrase = pfx ? (process.env.PFXPASSPHRASE ?? (await ask('Certificate passphrase', { secret: true }))) : '';
    // The release says where it is published; the token is a read-only one made for this server.
    const published = (JSON.parse(await readFile(join(dirname(dirname(process.execPath)), 'update-source.json'), 'utf8').catch(() => '{}')) as { repository?: string }).repository;
    const updateRepository = values['update-repository'] ?? (await ask('GitHub repository the updates come from (owner/name), empty to update by hand', { fallback: published }));
    let updateToken = '';
    if (updateRepository) {
      for (let attempt = 1; ; attempt += 1) {
        updateToken = process.env.UPDATETOKEN ?? (await ask('Read-only token for that repository', { secret: true }));
        if (!updateToken) break;
        const problem = await checkToken(updateRepository, updateToken);
        if (!problem) {
          report('  token accepted: GitHub shows the repository');
          break;
        }
        report(`  ${problem}`);
        if (process.env.UPDATETOKEN || attempt >= 3) throw new Error('The update token does not work. Run setup again with a good one, or leave it empty and update by hand.');
        report('  Paste it again, or leave it empty to update by hand.');
      }
    }
    const firewall = values.firewall ?? /^y/i.test(await ask(`Open the firewall for port ${port}? (y/n)`, { fallback: 'n' }));
    const result = await setup(
      { root, pgBin, pgHost, pgPort, pgAdmin, pgAdminPassword, role: values['db-role'], database: values['db-name'], serverName, port, pfx, pfxPassphrase, firewall, bundled: useBundled ? { source, port: pgPort } : undefined, updateRepository, updateToken },
      need(values.manifest, 'manifest'), need(values.key, 'key'), report,
    );
    report(`\nReady: ${result.address}`);
    report(result.setupCode ? `First sign-in code: ${result.setupCode}` : 'The first sign-in code is in data\\setup-code.txt');
  } finally {
    close();
  }
}

async function main() {
  const command = positionals[0];
  if (!command) return console.log(USAGE);
  if (command === 'setup') return guidedSetup(values.root);
  const root = need(values.root, 'root');
  const database = async () => {
    const settings = await readServerSettings(root);
    return { url: settings.DATABASE_URL!, binDirectory: settings.PG_BIN! };
  };
  const services = windowsServices(root);
  switch (command) {
    case 'install':
      return install(root, need(values.manifest, 'manifest'), need(values.key, 'key'), report);
    case 'services':
      return values.remove ? unregisterServices(root) : registerServices(root);
    case 'start':
      return services.start();
    case 'stop':
      return services.stop();
    case 'status': {
      const state = await readState(root);
      return report(`Version ${state?.version ?? 'none'}; ${(await health(root)) ? 'answering' : 'not answering'}`);
    }
    case 'check-update': {
      const check = await checkUpdate(root, channelOf());
      return report(check.newer ? `Version ${check.release!.version} is available (installed ${check.current})\n${check.release!.notes}` : `Version ${check.current} is the latest`);
    }
    case 'updater': {
      const controller = new AbortController();
      process.on('SIGTERM', () => controller.abort());
      process.on('SIGINT', () => controller.abort());
      // The same folder the application uses: its DATA_DIR, relative to the installation folder like the service's working directory.
      const dataDir = resolve(root, (await readServerSettings(root)).DATA_DIR || 'data');
      await runUpdater(root, dataDir, async (say, job) => {
        if (job.action === 'restart') {
          await services.stop();
          await services.start();
          return { to: null, restart: false };
        }
        if (job.action === 'rollback') {
          await rollback(root, services, say);
          return { to: (await readState(root))?.version ?? null, restart: true };
        }
        if (job.action === 'restore') {
          // Only a backup this installation made, found by name: no path comes from the request.
          const file = (await listBackups(join(dataDir, 'backups'))).find((entry) => basename(entry.file) === job.backup);
          if (!file) throw new Error('That backup does not exist');
          await restoreBackup(root, file.file, services, say);
          return { to: null, restart: false };
        }
        const check = await updateFromGithub(root, services, say);
        if (existsSync(bundledLayout(root).data)) {
          // The application is already updated; a PostgreSQL step that cannot be done is reported, not mistaken for a failed update.
          await updateDatabase(root, services, say).catch((error: Error) => say(`PostgreSQL was not updated: ${error.message}`));
        }
        return { to: check.newer ? check.release!.version : null, restart: check.newer };
      }, {
        signal: controller.signal,
        onRestart: () => { process.exitCode = 3; },
        describe: async () => {
          const state = await readState(root);
          return { current: state?.version, previous: state?.previous?.version ?? null };
        },
      });
      return;
    }
    case 'update-database':
      await updateDatabase(root, services, report);
      return;
    case 'update':
      if (values.github) {
        await updateFromGithub(root, services, report, { channel: channelOf() });
        if (await ensureUpdater(root)) report('The updater service was installed');
        return;
      }
      await update(root, need(values.manifest, 'manifest'), services, report);
      if (await ensureUpdater(root)) report('The updater service was installed');
      return;
    case 'rollback':
      confirm();
      return rollback(root, services, report);
    case 'import': {
      const layout = paths(root);
      const script = join(layout.current, 'app', 'node_modules', '@platform', 'api', 'dist', 'import.js');
      return report(await run(join(layout.current, 'node', 'node.exe'), [
        `--env-file=${layout.env}`, script, positionals[1] ?? '', '--from', need(values.from, 'from'),
        ...(values.apply ? ['--apply'] : []), ...(values.company ? ['--company', values.company] : []),
      ]));
    }
    case 'recover-admin': {
      const layout = paths(root);
      const script = join(layout.current, 'app', 'node_modules', '@platform', 'api', 'dist', 'recover-admin.js');
      return report(await run(join(layout.current, 'node', 'node.exe'), [`--env-file=${layout.env}`, script, need(positionals[1], 'email')]));
    }
    case 'backup':
      return report(await backup(await database(), paths(root).backups, 'manual'));
    case 'restore': {
      confirm();
      return restoreBackup(root, need(values.file, 'file'), services, report);
    }
    default:
      throw new Error(`Unknown command ${command}\n\n${USAGE}`);
  }
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
