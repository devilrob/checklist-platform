import { mkdir, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { run } from './run.js';

export interface Database {
  url: string;
  /** Folder with pg_dump, pg_restore and psql. */
  binDirectory: string;
}

/** Connection settings travel in the environment, never on a command line other users can read. */
function connection(url: string): Record<string, string> {
  const parsed = new URL(url);
  return {
    PGHOST: parsed.hostname,
    PGPORT: parsed.port || '5432',
    PGUSER: decodeURIComponent(parsed.username),
    PGPASSWORD: decodeURIComponent(parsed.password),
    PGDATABASE: decodeURIComponent(parsed.pathname.slice(1)),
  };
}

const NAME = /^\d{8}-\d{9}-[\w.-]+\.dump$/;
const tool = (database: Database, name: string) => join(database.binDirectory, name);

export async function backup(database: Database, directory: string, label: string): Promise<string> {
  await mkdir(directory, { recursive: true });
  const stamp = new Date().toISOString().replaceAll(/[-:.Z]/g, '').replace('T', '-');
  const file = join(directory, `${stamp}-${label.replaceAll(/[^\w.-]/g, '_')}.dump`);
  // A half-written file never carries the name of a backup.
  const partial = `${file}.partial`;
  try {
    await run(tool(database, 'pg_dump'), ['--format=custom', '--no-owner', '--no-privileges', '--file', partial], { env: connection(database.url) });
    await verifyBackup(database, partial);
    await rename(partial, file);
  } finally {
    await rm(partial, { force: true });
  }
  return file;
}

export interface BackupInfo {
  file: string;
  bytes: number;
  createdAt: Date;
}

/** Newest first. */
export async function listBackups(directory: string): Promise<BackupInfo[]> {
  const names = await readdir(directory).catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return [];
    throw error;
  });
  const found = await Promise.all(
    names.filter((name) => NAME.test(name)).map(async (name) => {
      const info = await stat(join(directory, name));
      return { file: join(directory, name), bytes: info.size, createdAt: info.mtime };
    }),
  );
  return found.sort((left, right) => right.file.localeCompare(left.file));
}

/** Removes the oldest backups of one label, keeping `keep`. */
export async function pruneBackups(directory: string, label: string, keep: number): Promise<void> {
  const matching = (await listBackups(directory)).filter((item) => item.file.endsWith(`-${label}.dump`));
  for (const item of matching.slice(keep)) await rm(item.file);
}

/**
 * Replaces the database with the backup in one transaction: if anything fails, nothing changes.
 * The application must be stopped.
 */
export async function restore(database: Database, file: string): Promise<void> {
  const env = connection(database.url);
  const script = `${file}.restore.sql`;
  const prelude = `${file}.prelude.sql`;
  const postlude = `${file}.postlude.sql`;
  try {
    await run(tool(database, 'pg_restore'), ['--no-owner', '--no-privileges', '--file', script, file]);
    await writeFile(prelude, `do $$ declare name text; begin
  for name in select nspname from pg_namespace where nspname !~ '^pg_' and nspname <> 'information_schema' loop
    execute format('drop schema %I cascade', name);
  end loop;
end $$;
create schema public;
`);
    // Whoever was signed in when the backup was made must sign in again: the people, their roles or their passwords may have changed since.
    await writeFile(postlude, `do $$ begin if to_regclass('public.sessions') is not null then delete from public.sessions; end if; end $$;\n`);
    await run(tool(database, 'psql'), ['--no-psqlrc', '--quiet', '--single-transaction', '--set=ON_ERROR_STOP=1', '--file', prelude, '--file', script, '--file', postlude], { env });
  } finally {
    await rm(script, { force: true });
    await rm(prelude, { force: true });
    await rm(postlude, { force: true });
  }
}

/** The backup must be readable before it counts: `pg_restore --list` fails on a truncated or damaged file. */
export async function verifyBackup(database: Database, file: string): Promise<void> {
  await run(tool(database, 'pg_restore'), ['--list', file], { env: connection(database.url) });
}

/** Removes one backup by its file name, never a path. Returns whether it existed. */
export async function deleteBackup(directory: string, name: string): Promise<boolean> {
  if (!NAME.test(name)) return false;
  return rm(join(directory, name)).then(() => true, (error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return false;
    throw error;
  });
}
