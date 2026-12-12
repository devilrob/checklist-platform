// pnpm release --key <private key file> --winsw <WinSW-x64.exe> [--out release] [--pgsql <PostgreSQL folder with bin, lib, share>] [--version x.y.z]
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { buildRelease } from './lib.mjs';

const { values } = parseArgs({ options: { key: { type: 'string' }, winsw: { type: 'string' }, out: { type: 'string' }, pgsql: { type: 'string' }, repository: { type: 'string' }, version: { type: 'string' } } });
if (!values.key || !values.winsw) {
  console.error('Usage: pnpm release --key <private key file> --winsw <WinSW-x64.exe> [--out release] [--pgsql <PostgreSQL folder>] [--version x.y.z]');
  process.exit(1);
}
const version = values.version ?? JSON.parse(await readFile('package.json', 'utf8')).version;
const manifest = await buildRelease({ version, out: values.out ?? 'release', privateKey: await readFile(values.key, 'utf8'), winsw: values.winsw, pgsql: values.pgsql, repository: values.repository ?? (await repositoryOf()) });
console.log(`Release ready: ${manifest}`);

/** `owner/name` from the git remote, when it is a GitHub one. */
async function repositoryOf() {
  try {
    return /github\.com[:/]([\w.-]+\/[\w.-]+?)(?:\.git)?$/.exec(execFileSync('git', ['remote', 'get-url', 'origin'], { encoding: 'utf8' }).trim())?.[1];
  } catch {
    return undefined;
  }
}
