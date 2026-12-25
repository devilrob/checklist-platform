/**
 * Brings V7's printer PIN users across, from an extracted V7 backup or a copy of the application folder,
 * which is only read. PIN, username and domain are kept exactly: the printers already have them. No email
 * is sent.
 */
import { audit, type ImportReport, type ModuleImport, writeSetting } from '@platform/core';
import { and, eq, isNotNull, isNull } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { manifest } from './manifest.js';
import { type Settings, settingsSchema } from './pin.js';
import { departments, printerUsers } from './schema.js';
import { departmentId, DRAFT_KEY, pinHasher, pinName, readPin, SETTINGS_KEY, TEMPLATE_KEY } from './store.js';

interface V7User {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  department: string;
  domain: string;
  username: string;
  pin_code: string;
  status: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
  last_emailed_at: string | null;
  last_exported_at: string | null;
  created_by: string | null;
  updated_by: string | null;
}

function readV7(folder: string) {
  // The first is the application folder, the second an extracted backup.
  const path = [join(folder, 'printer-hp-pin-code', 'database.db'), join(folder, 'printer-hp-pin-code.db')].find((candidate) => existsSync(candidate));
  if (!path) {
    throw new Error(`No V7 printer database in ${folder}. --from must be an extracted V7 backup or a copy of the V7 application folder.`);
  }
  const database = new DatabaseSync(path, { readOnly: true });
  try {
    return {
      users: database.prepare('select * from printer_hp_users order by id').all() as unknown as V7User[],
      settings: database.prepare('select * from module_settings where id = 1').get() as
        { default_domain: string; permission_set: string; pin_length: number } | undefined,
      template: database.prepare('select * from email_templates where id = 1').get() as
        { subject_template: string; body_template: string } | undefined,
    };
  } finally {
    database.close();
  }
}

/** SQLite's CURRENT_TIMESTAMP is UTC without saying so. */
const when = (value: string | null | undefined): Date | null => {
  if (!value) return null;
  const date = new Date(value.includes('T') ? value : `${value.replace(' ', 'T')}Z`);
  return Number.isNaN(date.getTime()) ? null : date;
};
const repeated = (values: string[]) => values.filter((value, index) => values.indexOf(value) !== index);

/** Whether something is still done after a refresh: V7 did it since the last time, or nothing it depends on changed. */
const stillDone = (inV7: Date | null, known: Date | null, same: boolean, done: Date | null) => (inV7 && (!known || inV7 > known) ? inV7 : same ? done : null);

export const v7Import: ModuleImport = {
  moduleId: manifest.id,
  async run({ db, orgId, secrets, folder, apply, requestId }): Promise<ImportReport> {
    const source = readV7(folder);
    const duplicates = [...new Set(repeated(source.users.map((user) => user.email.trim().toLowerCase())))];
    const settings: Settings = {
      defaultDomain: source.settings?.default_domain.trim().toLowerCase() ?? '',
      permissionSet: source.settings?.permission_set.trim() || 'Color Users',
      pinLength: Math.min(8, Math.max(4, Number(source.settings?.pin_length) || 4)),
    };

    const existing = await db.select().from(printerUsers).where(and(eq(printerUsers.orgId, orgId), isNotNull(printerUsers.v7Id)));
    const byV7 = new Map(existing.map((row) => [row.v7Id!, row]));
    const editedHere = source.users.filter((user) => byV7.has(user.id) && byV7.get(user.id)!.version !== byV7.get(user.id)!.importedVersion);
    const toWrite = source.users.filter((user) => !editedHere.includes(user));
    const inSource = new Set(source.users.map((user) => user.id));
    const removed = existing.filter((row) => !inSource.has(row.v7Id!) && row.version === row.importedVersion && !row.deletedAt);

    const counts: Record<string, number> = {
      'users in V7': source.users.length,
      'to import (new)': toWrite.filter((user) => !byV7.has(user.id)).length,
      'to import (refresh)': toWrite.filter((user) => byV7.has(user.id)).length,
      'kept because edited here': editedHere.length,
      'no longer in V7, moved to the trash': removed.length,
      'inactive': source.users.filter((user) => user.status !== 'active').length,
      'PIN with other characters than digits': source.users.filter((user) => !/^\d+$/.test(user.pin_code)).length,
      'PIN of another length than configured': source.users.filter((user) => user.pin_code.length !== settings.pinLength).length,
      'without last name': source.users.filter((user) => !user.last_name.trim()).length,
      'repeated email addresses': duplicates.length,
    };
    const notes = [
      ...duplicates.map((email) => `Repeated email: ${email}`),
      ...editedHere.map((user) => `Kept as it is here: ${user.email}`),
      ...(settingsSchema.safeParse(settings).success ? [] : ['The V7 settings are not valid and are not imported: set them here.']),
    ];
    if (!apply) return { applied: false, counts, notes };
    if (duplicates.length) throw new Error(`Repeated email addresses in V7 (${duplicates.join(', ')}). Fix them in V7 and run again.`);

    const hash = await pinHasher(secrets, orgId);
    const written = new Map<number, string>();
    await db.transaction(async (tx) => {
      for (const row of removed) {
        await tx.update(printerUsers).set({ deletedAt: new Date(), deletedBy: 'import' }).where(eq(printerUsers.id, row.id));
      }
      for (const user of toWrite) {
        const before = byV7.get(user.id);
        const id = before?.id ?? randomUUID();
        const createdAt = when(user.created_at) ?? new Date();
        const inFile = {
          firstName: user.first_name,
          lastName: user.last_name,
          email: user.email.trim().toLowerCase(),
          domain: user.domain,
          username: user.username,
          pinHash: hash(user.pin_code),
        };
        // The person needs the PIN; the printers, everything that is in the file.
        const samePin = !before || before.pinHash === inFile.pinHash;
        const sameFile = !before || (Object.keys(inFile) as (keyof typeof inFile)[]).every((key) => before[key] === inFile[key]);
        const [told, loaded] = [when(user.last_emailed_at), when(user.last_exported_at)];
        const values = {
          ...inFile,
          departmentId: await departmentId(tx, orgId, user.department.trim() || 'Imported'),
          status: user.status === 'active' ? 'active' as const : 'inactive' as const,
          notes: user.notes ?? '',
          createdBy: user.created_by ?? 'V7',
          updatedBy: user.updated_by ?? user.created_by ?? 'V7',
          createdAt,
          updatedAt: when(user.updated_at) ?? createdAt,
          lastEmailedAt: told,
          lastExportedAt: loaded,
          toldAt: stillDone(told, before?.lastEmailedAt ?? null, samePin, before?.toldAt ?? null),
          loadedAt: stillDone(loaded, before?.lastExportedAt ?? null, sameFile, before?.loadedAt ?? null),
          v7Id: user.id,
          importedVersion: before?.version ?? 1,
          deletedAt: null,
          deletedBy: null,
        };
        await tx.insert(printerUsers).values({ id, orgId, ...values }).onConflictDoUpdate({ target: printerUsers.id, set: values });
        await secrets.set(orgId, pinName(id), user.pin_code, tx);
        written.set(user.id, id);
      }
      if (settingsSchema.safeParse(settings).success) await writeSetting(tx, orgId, SETTINGS_KEY, settings);
      if (source.template) {
        const text = (value: string) => value.replace(/\r\n?/g, '\n').replace(/\\n/g, '\n');
        const template = { subject: text(source.template.subject_template), body: text(source.template.body_template) };
        await writeSetting(tx, orgId, TEMPLATE_KEY, template);
        await writeSetting(tx, orgId, DRAFT_KEY, template);
      }
    });

    // Read back what the printers depend on and compare it with V7, record by record.
    const stored = new Map(
      (await db.select().from(printerUsers).where(and(eq(printerUsers.orgId, orgId), isNull(printerUsers.deletedAt)))).map((row) => [row.id, row]),
    );
    let identical = 0;
    for (const user of toWrite) {
      const row = stored.get(written.get(user.id)!);
      if (row && row.username === user.username && row.domain === user.domain && (await readPin(secrets, orgId, row.id)) === user.pin_code) identical += 1;
    }
    counts['PIN, username and domain verified identical'] = identical;
    counts['departments here'] = (await db.select({ id: departments.id }).from(departments).where(eq(departments.orgId, orgId))).length;
    await audit(db, { orgId, actor: 'import', action: 'printer.imported', detail: counts, requestId: requestId ?? randomUUID() });
    return { applied: true, counts, notes };
  },
};
