import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { existsSync } from 'node:fs';
import { paths, type Services } from './installation.js';
import { bundledLayout, DATABASE_SERVICE, removeDatabaseService } from './postgres.js';
import { run } from './run.js';

interface ServiceDefinition {
  id: string;
  name: string;
  script?: string;
}

const SERVICES: ServiceDefinition[] = [
  { id: 'platform-api', name: 'Checklist Platform', script: 'api/dist/main.js' },
  { id: 'platform-worker', name: 'Checklist Platform worker', script: 'worker/dist/main.js' },
];

/**
 * Installs updates when the application asks. It is a service of its own so that the application never replaces itself,
 * and it runs as the system account because it stops and starts the others and switches the version folder.
 */
const UPDATER: ServiceDefinition = { id: 'platform-updater', name: 'Checklist Platform updater' };

/** Runs with the least privileged built-in account that can still reach the network. */
const ACCOUNT = 'NT AUTHORITY\\LocalService';
const ACCOUNT_SID = '*S-1-5-19';

const escape = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

/** The updater does not depend on the database service: it has to stop that service during a PostgreSQL update. */
export function serviceDefinition(root: string, service: ServiceDefinition): string {
  const layout = paths(root);
  const node = join(layout.current, 'node', 'node.exe');
  const script = service.script ? join(layout.current, 'app', 'node_modules', '@platform', service.script) : '';
  const cli = join(layout.current, 'app', 'node_modules', '@platform', 'ops', 'dist', 'cli.js');
  const updater = service.id === UPDATER.id;
  return `<service>
  <id>${service.id}</id>
  <name>${service.name}</name>
  <description>${service.name}</description>
  <executable>${escape(node)}</executable>
  <arguments>${updater ? `"${escape(cli)}" updater --root "${escape(layout.root)}"` : `"--env-file=${escape(layout.env)}" "${escape(script)}"`}</arguments>
  <workingdirectory>${escape(layout.root)}</workingdirectory>
${updater ? '' : `  <serviceaccount><username>${ACCOUNT}</username></serviceaccount>\n`}  <startmode>Automatic</startmode>
${existsSync(bundledLayout(root).data) && !updater ? `  <depend>${DATABASE_SERVICE}</depend>\n` : ''}
  <onfailure action="restart" delay="10 sec"/>
  <stoptimeout>30 sec</stoptimeout>
  <logpath>${escape(join(layout.data, 'logs'))}</logpath>
  <log mode="roll-by-size"><sizeThreshold>10240</sizeThreshold><keepFiles>5</keepFiles></log>
</service>
`;
}

const wrapper = (root: string, id: string) => join(paths(root).service, `${id}.exe`);

/** Needs an elevated console. */
export async function registerServices(root: string): Promise<void> {
  const layout = paths(root);
  await mkdir(join(layout.data, 'logs'), { recursive: true });
  // The settings file holds the master key: only administrators, the system and the service read it.
  await run('icacls', [layout.env, '/inheritance:r', '/grant:r', '*S-1-5-32-544:F', '*S-1-5-18:F', `${ACCOUNT_SID}:R`]);
  await run('icacls', [layout.root, '/grant', `${ACCOUNT_SID}:(OI)(CI)RX`]);
  await run('icacls', [layout.data, '/grant', `${ACCOUNT_SID}:(OI)(CI)M`]);
  for (const service of [...SERVICES, UPDATER]) {
    await copyFile(join(layout.current, 'service', 'WinSW-x64.exe'), wrapper(root, service.id));
    await writeFile(join(layout.service, `${service.id}.xml`), serviceDefinition(root, service));
    await run(wrapper(root, service.id), ['install']);
  }
}

export async function unregisterServices(root: string): Promise<void> {
  // A setup that stopped early has no wrappers yet; the database service is still removed.
  for (const service of [...SERVICES, UPDATER]) if (existsSync(wrapper(root, service.id))) await run(wrapper(root, service.id), ['uninstall']);
  await removeDatabaseService(root);
}

export function windowsServices(root: string): Services {
  return {
    async start() {
      for (const service of SERVICES) await run(wrapper(root, service.id), ['start']);
    },
    async stop() {
      for (const service of SERVICES) await run(wrapper(root, service.id), ['stopwait']);
    },
  };
}

/** Installations from before the updater existed get it with their next update. Needs an elevated console. */
export async function ensureUpdater(root: string): Promise<boolean> {
  if (existsSync(wrapper(root, UPDATER.id))) return false;
  const layout = paths(root);
  await copyFile(join(layout.current, 'service', 'WinSW-x64.exe'), wrapper(root, UPDATER.id));
  await writeFile(join(layout.service, `${UPDATER.id}.xml`), serviceDefinition(root, UPDATER));
  await run(wrapper(root, UPDATER.id), ['install']);
  await startUpdater(root);
  return true;
}

/** The updater is not stopped with the others: it is the one that stops them. */
export async function startUpdater(root: string): Promise<void> {
  await run(wrapper(root, UPDATER.id), ['start']);
}
