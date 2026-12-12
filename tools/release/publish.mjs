// pnpm publish-release --key <private key> --winsw <WinSW-x64.exe> [--pgsql <PostgreSQL folder>] [--yes]
// Builds the signed release and, with --yes, publishes it as a GitHub release. Without --yes it stops after the plan.
import { execFileSync } from 'node:child_process';
import { readFile, writeFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const { values } = parseArgs({ options: { key: { type: 'string' }, winsw: { type: 'string' }, pgsql: { type: 'string' }, out: { type: 'string' }, yes: { type: 'boolean' }, 'allow-branch': { type: 'boolean' } } });
if (!values.key || !values.winsw) {
  console.error('Usage: pnpm publish-release --key <private key file> --winsw <WinSW-x64.exe> [--pgsql <folder>] [--yes]');
  process.exit(1);
}
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const gh = (...args) => execFileSync('gh', args, { encoding: 'utf8' }).trim();
const stop = (message) => {
  console.error(message);
  process.exit(1);
};

const version = JSON.parse(await readFile('package.json', 'utf8')).version;
const tag = `v${version}`;
if (git('status', '--porcelain')) stop('The working tree has changes. Commit or stash them first.');
if (git('rev-parse', '--abbrev-ref', 'HEAD') !== 'main' && !values['allow-branch']) stop('Releases are published from main (use --allow-branch for a trial).');
git('fetch', '--quiet', 'origin');
if (git('rev-parse', 'HEAD') !== git('rev-parse', `origin/${git('rev-parse', '--abbrev-ref', 'HEAD')}`)) stop('The branch is not the same as its copy on GitHub. Push or pull first.');
const repository = /github\.com[:/]([\w.-]+\/[\w.-]+?)(?:\.git)?$/.exec(git('remote', 'get-url', 'origin'))?.[1];
if (!repository) stop('The origin remote is not a GitHub repository.');
const exists = (() => {
  try {
    gh('release', 'view', tag, '--repo', repository);
    return true;
  } catch {
    return false;
  }
})();
if (exists) stop(`Release ${tag} already exists. Change the version in package.json first.`);
// A tag without a release would keep pointing at older source than the files published against it.
if (git('ls-remote', '--tags', 'origin', `refs/tags/${tag}`)) stop(`The tag ${tag} already exists on GitHub. Change the version in package.json first.`);

// The notes people read before updating: the section of CHANGELOG.md for this version.
const changelog = await readFile('CHANGELOG.md', 'utf8');
const section = new RegExp(`^## ${version.replaceAll('.', '\\.')}\\b[^\\n]*\\n([\\s\\S]*?)(?=^## |$(?![\\s\\S]))`, 'm').exec(changelog)?.[1]?.trim();
if (!section) stop(`CHANGELOG.md has no "## ${version}" section.`);

execFileSync(process.env.ComSpec ?? 'cmd.exe', ['/d', '/s', '/c', 'pnpm', 'build'], { stdio: 'inherit' });
const out = resolve(values.out ?? 'release');
// Loaded now: it needs the packages that `pnpm build` has just compiled.
const { buildRelease } = await import('./lib.mjs');
const manifest = await buildRelease({ version, out, privateKey: await readFile(values.key, 'utf8'), winsw: values.winsw, pgsql: values.pgsql, repository });
const files = [`platform-${version}.zip`, `platform-${version}.json`, 'release.pub', 'Install.cmd', 'Install.ps1'].map((name) => join(out, name));
const prerelease = version.includes('-');
console.log(`\nRelease ${tag} built (${manifest}).\nWould publish to ${repository} as a ${prerelease ? 'pre-release' : 'full release'} with:\n${files.map((file) => `  ${file}`).join('\n')}\n\nNotes:\n${section}\n`);
if (!values.yes) {
  console.log('Nothing was published. Run again with --yes to publish it.');
  process.exit(0);
}
const notes = join(await mkdtemp(join(tmpdir(), 'notes-')), 'notes.md');
await writeFile(notes, section);
gh('release', 'create', tag, ...files, '--repo', repository, '--target', git('rev-parse', 'HEAD'), '--title', `Checklist Platform ${version}`, '--notes-file', notes, ...(prerelease ? ['--prerelease'] : []));
console.log(`Published ${tag}. Servers on the ${prerelease ? 'next' : 'stable'} channel will see it.`);
