/**
 * Brings the V7 closet inspections across: the closets (IDFs), the option sets as fields, the required fields,
 * the finished inspections with their photos and their PDF and ZIP files, from an extracted V7 backup or a copy of
 * the application folder, which is only read. Nothing is sent and no report is built again.
 */
import type { ImportReport, ModuleImport } from '@platform/core';
import { audit, mimeFor, writeSetting } from '@platform/core';
import { eq } from 'drizzle-orm';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { manifest } from './manifest.js';
import { type Answer, type Environment, SETTINGS_KEY } from './model.js';
import { dayOf } from './schedule.js';
import { closets, fields, fieldValues, files, inspections } from './schema.js';
import { readSettings, zoneOf } from './store.js';

type Raw = Record<string, unknown>;

const MAX_FILE_BYTES = 100 * 1024 * 1024;
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const SPANISH = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];

/** The same V7 value always becomes the same id in the same company, and another one in another company. */
function idFor(orgId: string, kind: string, value: string): string {
  const hex = createHash('sha256').update(`inspections:${orgId}:${kind}:${value}`).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

const text = (value: unknown, max: number) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const number = (value: unknown) => (value === null || value === undefined || value === '' || !Number.isFinite(Number(value)) ? null : Number(value));
const key = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const stored = (value: unknown) => String(value ?? '').trim();

function weekdays(value: unknown): number[] {
  const days = String(value ?? '').split(',').map((entry) => {
    const day = entry.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
    const index = SPANISH.indexOf(day);
    return index >= 0 ? index : WEEKDAYS.indexOf(day);
  }).filter((index) => index >= 0);
  return [...new Set(days)].sort();
}

/** V7 keeps UTC times as `YYYY-MM-DD HH:MM:SS`. */
function parseTime(value: unknown): Date | null {
  const raw = stored(value);
  if (!raw) return null;
  const date = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(raw) ? raw : `${raw.replace(' ', 'T')}Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function openDatabase(folder: string): DatabaseSync {
  const path = [join(folder, 'inspect-idf', 'database.db'), join(folder, 'database.db')].find((candidate) => existsSync(candidate));
  if (!path) throw new Error(`No V7 inspection database in ${folder}. --from must be an extracted V7 backup or a copy of the V7 application folder.`);
  return new DatabaseSync(path, { readOnly: true });
}

const rows = (database: DatabaseSync, query: string): Raw[] => {
  try {
    return database.prepare(query).all() as Raw[];
  } catch {
    // An older database may not have the table at all.
    return [];
  }
};

async function readFileAt(path: string) {
  const info = await stat(path).catch(() => null);
  if (!info) return { state: 'missing' as const };
  if (info.size > MAX_FILE_BYTES) return { state: 'large' as const };
  return { state: 'found' as const, name: basename(path), content: await readFile(path) };
}

export const v7Import: ModuleImport = {
  moduleId: manifest.id,
  async run({ db, orgId, folder, apply, requestId }) {
    const database = openDatabase(folder);
    let source: { idfs: Raw[]; sets: Raw[]; values: Raw[]; required: Raw[]; units: Raw[]; inspections: Raw[]; photos: Raw[]; attempts: Raw[] };
    try {
      source = {
        idfs: rows(database, 'select * from idfs'),
        sets: rows(database, 'select * from option_sets'),
        values: rows(database, 'select * from option_values'),
        required: rows(database, 'select * from required_sets'),
        units: rows(database, "select value from settings where key = 'units'"),
        inspections: rows(database, 'select * from inspections order by id'),
        photos: rows(database, 'select * from inspection_photos order by id'),
        attempts: rows(database, 'select inspection_id, pdf_file, zip_file from inspection_submission_attempts where inspection_id is not null'),
      };
    } finally {
      database.close();
    }

    const zone = await zoneOf(db, orgId);
    const settings = await readSettings(db, orgId);
    const cutoff = new Date();
    cutoff.setMonth(cutoff.getMonth() - settings.retentionMonths);
    const counts: Record<string, number> = {
      'closets found': source.idfs.length, 'closets to import': 0, 'fields found': source.sets.length, 'fields to import': 0,
      'inspections found': source.inspections.length, 'planned entries left out': 0, 'unfinished inspections left out': 0,
      'older than the retention period, left out': 0, 'inspections to import': 0, 'inspections already here': 0,
      'photos found': 0, 'photos missing': 0, 'PDF files found': 0, 'PDF files missing': 0, 'ZIP files found': 0, 'ZIP files missing': 0, 'files too large, left out': 0,
    };
    const notes: string[] = [];

    // ---- Closets and fields: found by name when they already exist here ----
    const closetOf = new Map<number, { id: string; code: string; location: string; floor: string }>();
    const closetsHere = await db.select().from(closets).where(eq(closets.orgId, orgId));
    for (const idf of source.idfs) {
      const code = text(idf.code, 40);
      if (!code) continue;
      const present = closetsHere.find((closet) => closet.code.toLowerCase() === code.toLowerCase());
      const id = present?.id ?? idFor(orgId, 'closet', code);
      closetOf.set(Number(idf.id), { id, code, location: text(idf.location, 120), floor: text(idf.floor, 40) });
      if (present) continue;
      counts['closets to import']! += 1;
      if (apply) {
        await db.insert(closets).values({
          id, orgId, code, location: text(idf.location, 120), floor: text(idf.floor, 40), days: weekdays(idf.allowed_days),
          priority: Math.max(0, Math.min(1000, Math.trunc(number(idf.priority) ?? 100))), active: number(idf.active) !== 0,
          createdAt: parseTime(idf.created_at) ?? new Date(),
        }).onConflictDoNothing();
      }
    }

    const fieldOf = new Map<string, { id: string; name: string; values: { id: string; label: string; color: string }[] }>();
    const fieldsHere = await db.select().from(fields).where(eq(fields.orgId, orgId));
    const requiredCodes = new Set(source.required.map((entry) => stored(entry.code)));
    for (const set of source.sets) {
      const code = stored(set.code);
      const name = text(set.name || code, 80);
      if (!code || !name) continue;
      const own = source.values.filter((value) => Number(value.set_id) === Number(set.id));
      const present = fieldsHere.find((field) => field.name.toLowerCase() === name.toLowerCase());
      const id = present?.id ?? idFor(orgId, 'field', code);
      const values = own.map((value) => ({ id: idFor(orgId, 'value', `${code}|${stored(value.label)}`), label: text(value.label, 80), color: /^#[0-9a-fA-F]{6}$/.test(stored(value.color)) ? stored(value.color) : '', value }));
      fieldOf.set(code, { id, name, values });
      if (present) continue;
      counts['fields to import']! += 1;
      if (apply && values.length) {
        await db.transaction(async (tx) => {
          await tx.insert(fields).values({ id, orgId, name, reading: null, required: requiredCodes.has(code), active: true, sort: Math.trunc(number(set.id) ?? 0) }).onConflictDoNothing();
          await tx.insert(fieldValues).values(values.map((value, sort) => ({
            id: value.id, fieldId: id, orgId, label: value.label, color: value.color, min: null, max: null, active: number(value.value.active) !== 0, sort,
          }))).onConflictDoNothing();
        });
      }
    }
    if (counts['fields to import']!) notes.push('Fields that follow a LibreNMS reading (temperature, humidity, UPS battery) came across as plain choices: link them to a reading and set their ranges in Fields.');

    // ---- Inspections ----
    const unit = stored(source.units[0]?.value).toUpperCase();
    if (apply && (unit === 'C' || unit === 'F') && unit !== settings.unit) await writeSetting(db, orgId, SETTINGS_KEY, { ...settings, unit });
    const columnFor = new Map([...fieldOf.entries()].map(([code, field]) => [key(code), { code, field }]));

    for (const row of source.inspections) {
      const planned = stored(row.inspection_type).toUpperCase() === 'PLANNED';
      if (planned) {
        counts['planned entries left out']! += 1;
        continue;
      }
      if (stored(row.inspected) !== '1') {
        counts['unfinished inspections left out']! += 1;
        continue;
      }
      const at = parseTime(row.created_at) ?? parseTime(row.date);
      if (!at) continue;
      if (at < cutoff) {
        counts['older than the retention period, left out']! += 1;
        continue;
      }
      const id = idFor(orgId, 'inspection', String(row.id));
      const [present] = await db.select({ id: inspections.id }).from(inspections).where(eq(inspections.id, id));
      if (present) {
        counts['inspections already here']! += 1;
        continue;
      }
      counts['inspections to import']! += 1;

      const closet = closetOf.get(Number(row.idf_id));
      // The answers sit in columns named like the option set, or in the extra data keyed by its code.
      let extra: Raw;
      try {
        extra = row.additional_data ? (JSON.parse(String(row.additional_data)) as Raw) : {};
      } catch {
        extra = {};
      }
      const answers: Answer[] = [];
      const leftover: string[] = [];
      const taken = new Set<string>();
      const take = (code: string, raw: unknown) => {
        const label = stored(raw);
        const target = fieldOf.get(code);
        if (!label || !target) return false;
        const value = target.values.find((entry) => entry.label.toLowerCase() === label.toLowerCase());
        answers.push({ fieldId: target.id, name: target.name, label: value?.label ?? text(label, 80), color: value?.color ?? '' });
        taken.add(code);
        return true;
      };
      for (const [name, raw] of Object.entries(row)) {
        const match = columnFor.get(key(name));
        if (match) take(match.code, raw);
      }
      for (const [name, raw] of Object.entries(extra)) {
        if (typeof raw === 'object' && raw !== null) continue;
        if (!(fieldOf.has(name) && !taken.has(name) && take(name, raw)) && !taken.has(name) && stored(raw)) leftover.push(`${text(name, 60)}: ${text(raw, 200)}`);
      }
      const temperatureF = number(row.temperature_f);
      const humidityPct = number(row.humidity_pct);
      const chargePct = number(row.ups_battery_charge_pct);
      const environment: Environment | null = temperatureF === null && humidityPct === null && chargePct === null ? null : {
        available: true, summary: 'Brought from the earlier version of the application.', at: (parseTime(row.env_captured_at) ?? at).toISOString(),
        devices: [text(row.env_device, 80), text(row.env_ups_device, 80)].filter(Boolean), temperatureF, humidityPct, chargePct,
      };

      const inspector = text(row.inspector, 120) || 'Unknown';
      const notes = [text(row.notes, 4000), ...leftover].filter(Boolean).join('\n').slice(0, 4000);
      const attempt = source.attempts.find((entry) => Number(entry.inspection_id) === Number(row.id));
      const pdf = attempt && stored(attempt.pdf_file) ? await readFileAt(join(folder, 'uploads', 'pdfs', basename(stored(attempt.pdf_file)))) : { state: 'none' as const };
      const zip = attempt && stored(attempt.zip_file) ? await readFileAt(join(folder, 'uploads', 'zips', basename(stored(attempt.zip_file)))) : { state: 'none' as const };
      for (const [kind, result] of [['PDF', pdf], ['ZIP', zip]] as const) {
        if (result.state === 'found') counts[`${kind} files found`]! += 1;
        else if (result.state === 'missing') counts[`${kind} files missing`]! += 1;
        else if (result.state === 'large') counts['files too large, left out']! += 1;
      }
      const photos: { name: string; content: Buffer }[] = [];
      for (const photo of source.photos.filter((entry) => Number(entry.inspection_id) === Number(row.id))) {
        const found = await readFileAt(join(folder, 'inspect-idf', 'uploads', String(row.id), basename(stored(photo.file_path))));
        if (found.state === 'found' && mimeFor(found.name).startsWith('image/')) {
          photos.push({ name: found.name, content: found.content });
          counts['photos found']! += 1;
        } else if (found.state === 'large') counts['files too large, left out']! += 1;
        else counts['photos missing']! += 1;
      }
      if (!apply) continue;

      await db.transaction(async (tx) => {
        const save = async (kind: 'pdf' | 'zip', file: { name: string; content: Buffer }, mime: string) => {
          const [stor] = await tx.insert(files).values({ orgId, kind, name: file.name, mime, size: file.content.length, content: file.content, uploadedBy: 'V7 import' }).returning({ id: files.id });
          return stor!.id;
        };
        const pdfFileId = pdf.state === 'found' ? await save('pdf', pdf, 'application/pdf') : null;
        const zipFileId = zip.state === 'found' ? await save('zip', zip, 'application/zip') : null;
        await tx.insert(inspections).values({
          id, orgId, closetId: closet?.id ?? null, closetCode: closet?.code ?? 'Unknown', closetLocation: closet?.location ?? '', closetFloor: closet?.floor ?? '',
          submittedBy: inspector, inspector, at, localDate: dayOf(at, zone), answers, notes, environment, requestHash: 'imported',
          reportStatus: 'ready', emailStatus: 'not_configured', pdfFileId, zipFileId, imported: true,
          searchText: [closet?.code, closet?.location, closet?.floor, inspector, notes, ...answers.flatMap((answer) => [answer.name, answer.label])].filter(Boolean).join(' ').toLowerCase().slice(0, 20_000),
        });
        for (const photo of photos) {
          await tx.insert(files).values({ orgId, kind: 'photo', inspectionId: id, name: photo.name, mime: mimeFor(photo.name), size: photo.content.length, content: photo.content, uploadedBy: 'V7 import' });
        }
        for (const fileId of [pdfFileId, zipFileId]) if (fileId) await tx.update(files).set({ inspectionId: id }).where(eq(files.id, fileId));
      });
    }
    if (counts['unfinished inspections left out']!) notes.push('Inspections that were started but never finished stay out: they have no report.');
    if (counts['PDF files missing']! + counts['ZIP files missing']! + counts['photos missing']! > 0) notes.push('Some PDF, ZIP or photo files were not in the copy: those inspections are imported without them.');
    if (apply) await audit(db, { orgId, actor: 'system', action: 'inspections.import', detail: counts, requestId: requestId ?? 'import' });
    return { applied: apply, counts, notes } satisfies ImportReport;
  },
};
