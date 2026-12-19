/** Folders and files that belong to one installation, never to a release: a release that carries them would overwrite its data. */
const OPERATIONAL_FOLDERS = new Set(['data', 'uploads', 'logs', 'storage', 'backups', 'audit-backups', 'releases', 'current', 'update-cache', 'daemon']);
const DATABASE_FILE = /\.(db|sqlite3?|db3|sdb|mdb|dump)(-wal|-shm|-journal)?$/i;
/** Trees that come from outside and may hold folders with these names (npm packages, the database server, the runtime). */
const THIRD_PARTY = ['app/node_modules/', 'pgsql/', 'node/', 'service/'];

/** Slashes made forward, empty and `.` parts removed, so that `a\\.\b` and `a/b` are the same path. */
export function normalizePackagePath(path: string): string {
  return path.replaceAll('\\', '/').split('/').filter((part) => part !== '' && part !== '.').join('/');
}

export function isDatabaseFile(path: string): boolean {
  return DATABASE_FILE.test(normalizePackagePath(path));
}

/** Whether a path inside a release is operational data: such a folder at any level, an `.env`, or a database file. */
export function isOperationalPath(path: string): boolean {
  const clean = normalizePackagePath(path);
  const lower = clean.toLowerCase();
  if (THIRD_PARTY.some((prefix) => lower.startsWith(prefix) || lower === prefix.slice(0, -1))) return false;
  const parts = lower.split('/');
  const name = parts.at(-1) ?? '';
  if (name === '.env' || name.startsWith('.env.')) return true;
  if (isDatabaseFile(lower)) return true;
  return parts.some((part) => OPERATIONAL_FOLDERS.has(part));
}

/** The operational entries of a list of paths, sorted. */
export const findOperationalEntries = (paths: string[]): string[] => paths.filter(isOperationalPath).sort();

export function assertNoOperationalData(paths: string[]): void {
  const found = findOperationalEntries(paths);
  if (found.length > 0) {
    const shown = found.slice(0, 5).join(', ');
    throw new Error(`The release carries data that belongs to an installation (${shown}${found.length > 5 ? ', ...' : ''})`);
  }
}
