import { mkdir, mkdtemp, readdir, rm, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanOldCopies, keepCopiesFrom, recentLogLines } from '../dist/index.js';

let root: string;
afterEach(async () => {
  if (root) await rm(root, { recursive: true, force: true });
  root = '';
});

async function layout(versions: string[], backups: string[]) {
  root = await mkdtemp(join(tmpdir(), 'care-'));
  const releases = join(root, 'releases');
  const dir = join(root, 'backups');
  await mkdir(releases, { recursive: true });
  await mkdir(dir, { recursive: true });
  for (const version of versions) await mkdir(join(releases, version));
  // Listed newest first by modification time: later in the list is newer.
  for (const [index, name] of backups.entries()) {
    await writeFile(join(dir, name), String(index));
    await utimes(join(dir, name), new Date(2026, 11, 1 + index), new Date(2026, 11, 1 + index));
  }
  return { releases, backups: dir };
}

describe('copies kept after an update', () => {
  it('reads how many from the settings, between 2 and 100, 5 otherwise', () => {
    expect([undefined, '', 'x', '1', '101', '2.5', '2', '100', '7'].map(keepCopiesFrom)).toEqual([5, 5, 5, 5, 5, 5, 2, 100, 7]);
  });

  it('removes the oldest versions and pre-update backups, never the running one, the one to roll back to, or its backup', async () => {
    const dirs = await layout(['8.0.1', '8.0.2', '8.0.3', '8.0.4', '8.0.5', '8.0.10', 'notes', '8.0.6.staging'], [
      '20261201-000000000-before-8.0.2.dump', '20261202-000000000-before-8.0.3.dump', '20261203-000000000-before-8.0.4.dump',
      '20261204-000000000-before-8.0.5.dump', '20261205-000000000-before-8.0.10.dump', '20261203-000000000-daily.dump',
    ]);
    const kept = join(dirs.backups, '20261205-000000000-before-8.0.10.dump');
    const removed = await cleanOldCopies(dirs, { version: '8.0.10', previous: { version: '8.0.5', backup: kept } }, 3);
    expect(removed.versions.sort()).toEqual(['8.0.1', '8.0.2', '8.0.3'].sort());
    expect((await readdir(dirs.releases)).sort()).toEqual(['8.0.10', '8.0.4', '8.0.5', '8.0.6.staging', 'notes']);
    const left = await readdir(dirs.backups);
    expect(left).toContain('20261205-000000000-before-8.0.10.dump');
    expect(left).toContain('20261203-000000000-daily.dump');
    expect(left.filter((name) => name.includes('-before-')).length).toBe(3);
    expect(removed.backups.length).toBe(2);
  });

  it('leaves everything when there is less than the limit', async () => {
    const dirs = await layout(['8.0.1', '8.0.2'], ['20261201-000000000-before-8.0.2.dump']);
    expect(await cleanOldCopies(dirs, { version: '8.0.2', previous: { version: '8.0.1', backup: join(dirs.backups, '20261201-000000000-before-8.0.2.dump') } }, 5)).toEqual({ versions: [], backups: [] });
  });
});

describe('what a version that did not start said', () => {
  it('gives the last lines of the newest logs, and nothing when there are none', async () => {
    root = await mkdtemp(join(tmpdir(), 'care-'));
    expect(await recentLogLines(join(root, 'missing'))).toEqual([]);
    await writeFile(join(root, 'old.log'), 'ancient\n');
    await utimes(join(root, 'old.log'), new Date(2020, 0, 1), new Date(2020, 0, 1));
    await writeFile(join(root, 'api.log'), ['one', 'two', 'three', 'Error: boom'].join('\n'));
    await writeFile(join(root, 'api.txt'), 'ignored');
    expect(await recentLogLines(root, 2, 1)).toEqual(['--- api.log', 'three', 'Error: boom']);
  });
});
