import { readdir, readFile, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { listBackups } from './backup.js';
import { isNewer } from './versions.js';

export const KEEP_COPIES = { min: 2, max: 100, default: 5 } as const;

/** How many old versions and pre-update backups to keep, from `KEEP_COPIES` in the server settings. Out of range or not a number: the default. */
export function keepCopiesFrom(value: string | undefined): number {
  const number = Number(value);
  return Number.isInteger(number) && number >= KEEP_COPIES.min && number <= KEEP_COPIES.max ? number : KEEP_COPIES.default;
}

export interface Held { version: string; previous: { version: string; backup: string } | null }

/**
 * After an update that worked: removes version folders and pre-update backups beyond the newest `keep`. The running version, the
 * one a rollback returns to, and the backup that rollback restores are never touched. Returns what was removed.
 */
export async function cleanOldCopies(layout: { releases: string; backups: string }, held: Held, keep: number): Promise<{ versions: string[]; backups: string[] }> {
  const protectedVersions = new Set([held.version, held.previous?.version].filter((value): value is string => Boolean(value)));
  const folders = (await readdir(layout.releases).catch(() => [])).filter((name) => !name.endsWith('.staging') && !protectedVersions.has(name));
  // Newest first; a name that is not a version is left alone.
  const versions = folders.filter((name) => /^\d+\.\d+\.\d+/.test(name)).sort((a, b) => (isNewer(a, b) ? -1 : isNewer(b, a) ? 1 : 0));
  const dropVersions = versions.slice(Math.max(0, keep - protectedVersions.size));
  for (const name of dropVersions) await rm(join(layout.releases, name), { recursive: true, force: true });

  const protectedBackup = held.previous?.backup;
  const earlier = (await listBackups(layout.backups)).filter((item) => /-before-[\w.-]+\.dump$/.test(item.file) && item.file !== protectedBackup);
  const dropBackups = earlier.slice(Math.max(0, keep - (protectedBackup ? 1 : 0)));
  for (const item of dropBackups) await rm(item.file, { force: true });
  return { versions: dropVersions, backups: dropBackups.map((item) => item.file) };
}

/** The last lines of the newest service logs, for when a version did not start: what it said before it stopped. */
export async function recentLogLines(directory: string, lines = 15, files = 2): Promise<string[]> {
  const names = (await readdir(directory).catch(() => [])).filter((name) => name.endsWith('.log'));
  const dated = await Promise.all(names.map(async (name) => ({ name, at: (await stat(join(directory, name))).mtimeMs })));
  const out: string[] = [];
  for (const { name } of dated.sort((a, b) => b.at - a.at).slice(0, files)) {
    const text = await readFile(join(directory, name), 'utf8').catch(() => '');
    const tail = text.split(/\r?\n/).filter(Boolean).slice(-lines);
    if (tail.length) out.push(`--- ${name}`, ...tail);
  }
  return out;
}
