// Builds a self-contained, signed release: the server needs no package install and no Node.js of its own.
import { assertVersion, run, sha256File, signManifest } from '@platform/ops';
import { createWriteStream } from 'node:fs';
import { createPublicKey } from 'node:crypto';
import { existsSync } from 'node:fs';
import { copyFile, cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, relative, resolve, sep } from 'node:path';
import { pipeline } from 'node:stream/promises';
import yazl from 'yazl';

export const WINSW_SHA256 = '77bc980a0ad882ada588d7682ad4281fcdf4a540e6dd599e35d3a28d1f622448';

/** Windows' own tar crashes on this tree, so the archive is written here. */
async function zipFolder(folder, archive) {
  const zip = new yazl.ZipFile();
  for (const entry of await readdir(folder, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const path = join(entry.parentPath, entry.name);
    zip.addFile(path, relative(folder, path).split(sep).join('/'), { compressionLevel: 3 });
  }
  zip.end();
  await pipeline(zip.outputStream, createWriteStream(archive));
}

/** Expects `pnpm build` to have run. `prepare` may change the folder before it is packed. */
export async function buildRelease({ version, out, privateKey, winsw, pgsql, repository: published, prepare }) {
  assertVersion(version);
  if ((await sha256File(winsw)) !== WINSW_SHA256) throw new Error('WinSW does not match the expected checksum');
  const repository = resolve(import.meta.dirname, '../..');
  const stage = resolve(out, `stage-${version}`);
  await rm(stage, { recursive: true, force: true });
  await mkdir(join(stage, 'node'), { recursive: true });
  await mkdir(join(stage, 'service'), { recursive: true });
  await run(
    process.env.ComSpec ?? 'cmd.exe',
    ['/d', '/s', '/c', 'pnpm', '--filter', '@platform/server', 'deploy', '--prod', '--legacy', '--config.node-linker=hoisted',
      // Real copies: linked files would let a change in the stage reach the repository.
      '--config.package-import-method=copy', join(stage, 'app')],
    { cwd: repository },
  );
  const manifest = join(stage, 'app', 'node_modules', '@platform', 'api', 'package.json');
  await writeFile(manifest, JSON.stringify({ ...JSON.parse(await readFile(manifest, 'utf8')), version }, null, 2));
  // Which build this is, so that a person can say it and a screen can show it. Written only by the release build.
  const git = async (...args) => (await run('git', args, { cwd: repository })).trim();
  await writeFile(join(stage, 'app', 'node_modules', '@platform', 'api', 'build.json'), JSON.stringify({
    version, build: process.env.GITHUB_RUN_NUMBER ?? null, commit: await git('rev-parse', 'HEAD'), branch: await git('rev-parse', '--abbrev-ref', 'HEAD'), date: new Date().toISOString(),
  }, null, 2));
  await copyFile(process.execPath, join(stage, 'node', 'node.exe'));
  await copyFile(winsw, join(stage, 'service', 'WinSW-x64.exe'));
  await writeFile(join(stage, 'platform.cmd'), '@"%~dp0node\\node.exe" "%~dp0app\\node_modules\\@platform\\ops\\dist\\cli.js" %*\r\n');
  // An optional database server, so that one installation brings everything.
  if (pgsql) {
    if (!existsSync(join(pgsql, 'bin', 'initdb.exe'))) throw new Error('The PostgreSQL folder must hold bin\\initdb.exe');
    await cp(pgsql, join(stage, 'pgsql'), { recursive: true });
  }
  // Where this product publishes its releases; the installer offers it as the update source.
  if (published) await writeFile(join(stage, 'update-source.json'), `${JSON.stringify({ repository: published })}\n`);
  await prepare?.(stage);

  const file = `platform-${version}.zip`;
  const archive = resolve(out, file);
  await zipFolder(stage, archive);
  await rm(stage, { recursive: true, force: true });
  const signed = signManifest({ version, file, sha256: await sha256File(archive) }, privateKey);
  const path = resolve(out, `platform-${version}.json`);
  await writeFile(path, `${JSON.stringify(signed, null, 2)}\n`);
  await copyFile(path, resolve(out, 'latest.json'));
  // What a person needs to install: the key to trust, and the installer.
  await writeFile(resolve(out, 'release.pub'), createPublicKey(privateKey).export({ type: 'spki', format: 'pem' }));
  for (const name of ['Install.cmd', 'Install.ps1']) await copyFile(join(import.meta.dirname, name), resolve(out, name));
  return path;
}
