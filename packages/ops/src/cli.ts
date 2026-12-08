import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { backup } from './backup.js';
import { health, install, paths, readServerSettings, readState, restoreBackup, rollback, update } from './installation.js';
import { run } from './run.js';
import { registerServices, unregisterServices, windowsServices } from './windows-services.js';

const USAGE = `platform <command> --root <folder>

  install   --manifest <file> --key <public key>   First installation
  services  [--remove]                             Register or remove the Windows services
  start | stop | status
  update    --manifest <file>                      Back up, switch and check; undo on failure
  rollback  --yes                                  Previous version and its database
  backup
  import    <module> --from <V7 folder> [--apply]  Trial run unless --apply
  restore   --file <backup> --yes                  Replace the database
`;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    root: { type: 'string' }, manifest: { type: 'string' }, key: { type: 'string' }, file: { type: 'string' },
    from: { type: 'string' }, apply: { type: 'boolean' }, company: { type: 'string' },
    yes: { type: 'boolean' }, remove: { type: 'boolean' },
  },
});

const need = (value: string | undefined, name: string): string => {
  if (!value) throw new Error(`--${name} is required`);
  return resolve(value);
};
const confirm = () => {
  if (!values.yes) throw new Error('This replaces data. Add --yes to go ahead.');
};
const report = (message: string) => console.log(message);

async function main() {
  const command = positionals[0];
  if (!command) return console.log(USAGE);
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
    case 'update':
      return update(root, need(values.manifest, 'manifest'), services, report);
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
