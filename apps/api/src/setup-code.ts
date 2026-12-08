import { randomToken } from '@platform/core';
import { type Db, organizations } from '@platform/db';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const file = (dataDir: string) => join(dataDir, 'setup-code.txt');

export async function needsSetup(db: Pick<Db, 'select'>): Promise<boolean> {
  const rows = await db.select({ id: organizations.id }).from(organizations).limit(1);
  return rows.length === 0;
}

/** Only someone who can read the server's data folder can create the first administrator. */
export async function ensureSetupCode(db: Db, dataDir: string): Promise<string | null> {
  if (!(await needsSetup(db))) return null;
  await mkdir(dataDir, { recursive: true });
  await writeFile(file(dataDir), randomToken(18), { flag: 'wx', mode: 0o600 }).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== 'EEXIST') throw error;
  });
  return file(dataDir);
}

export const readSetupCode = async (dataDir: string): Promise<string> => (await readFile(file(dataDir), 'utf8')).trim();
export const removeSetupCode = (dataDir: string): Promise<void> => rm(file(dataDir), { force: true });
