/** Database work shared by the API, the email job and the V7 import. */
import { readSetting, type SecretStore } from '@platform/core';
import { type Db, organizations } from '@platform/db';
import { and, eq, isNull } from 'drizzle-orm';
import { createHmac, randomBytes, randomInt } from 'node:crypto';
import { DEFAULT_SETTINGS, DEFAULT_TEMPLATE, type Person, type Settings, type Template } from './pin.js';
import { departments, printerUsers } from './schema.js';

export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

/** The company's clock: the days on the screens are its days. */
export async function zoneOf(db: Pick<Db, 'select'>, orgId: string): Promise<string> {
  const [row] = await db.select({ zone: organizations.timezone }).from(organizations).where(eq(organizations.id, orgId));
  return row?.zone ?? 'UTC';
}

export const SETTINGS_KEY = 'printer-pins.settings';
export const TEMPLATE_KEY = 'printer-pins.template';
export const DRAFT_KEY = 'printer-pins.template.draft';

export const readSettings = async (db: Db, orgId: string) => (await readSetting<Settings>(db, orgId, SETTINGS_KEY)) ?? DEFAULT_SETTINGS;
export const readTemplate = async (db: Db, orgId: string) => (await readSetting<Template>(db, orgId, TEMPLATE_KEY)) ?? DEFAULT_TEMPLATE;

export const pinName = (userId: string) => `printer-pin:${userId}`;

export async function readPin(secrets: SecretStore, orgId: string, userId: string): Promise<string> {
  const pin = await secrets.get(orgId, pinName(userId));
  if (pin === null) throw new Error('This record has no stored PIN');
  return pin;
}

/** Equal PINs give equal hashes inside a company, without the PIN being readable from the table. */
export async function pinHasher(secrets: SecretStore, orgId: string): Promise<(pin: string) => string> {
  const key = await secrets.getOrCreate(orgId, 'printer-pins:hash-key', () => randomBytes(32).toString('base64'));
  const bytes = Buffer.from(key, 'base64');
  return (pin) => createHmac('sha256', bytes).update(pin).digest('hex');
}

/** A random PIN that no current record of the company has. */
export async function newPin(db: Db | Tx, orgId: string, hash: (pin: string) => string, length: number) {
  const used = new Set(
    (await db.select({ hash: printerUsers.pinHash }).from(printerUsers).where(and(eq(printerUsers.orgId, orgId), isNull(printerUsers.deletedAt))))
      .map((row) => row.hash),
  );
  const limit = 10 ** length;
  for (let attempt = 0; attempt < limit * 2; attempt += 1) {
    const pin = String(randomInt(0, limit)).padStart(length, '0');
    if (!used.has(hash(pin))) return { pin, pinHash: hash(pin) };
  }
  throw new Error(`There is no free ${length}-digit PIN left`);
}

/** The record joined with its department name, as templates and the HP file need it. */
export async function loadPerson(db: Db, secrets: SecretStore, row: typeof printerUsers.$inferSelect): Promise<Person> {
  const [department] = await db.select({ name: departments.name }).from(departments).where(eq(departments.id, row.departmentId));
  return {
    firstName: row.firstName, lastName: row.lastName, email: row.email, department: department?.name ?? '',
    domain: row.domain, username: row.username, pin: await readPin(secrets, row.orgId, row.id),
  };
}

export async function departmentId(tx: Tx, orgId: string, name: string): Promise<string> {
  const rows = await tx.select().from(departments).where(eq(departments.orgId, orgId));
  const found = rows.find((row) => row.name.toLowerCase() === name.toLowerCase());
  if (found) return found.id;
  const [created] = await tx.insert(departments).values({ orgId, name }).returning({ id: departments.id });
  return created!.id;
}
