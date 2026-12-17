/** Reads the people file of an older HP tool (CSV, JSON or a ZIP holding one) into records, saying why a row is refused. */
import { parse } from 'csv-parse/sync';
import JSZip from 'jszip';
import { basename, extname } from 'node:path';
import { CSV_NAME, startsAsFormula, userSchema } from './pin.js';

export const MAX_IMPORT_BYTES = 8 * 1024 * 1024;

export class LegacyFileError extends Error {
  constructor(readonly code: 'file_missing' | 'unsupported_file' | 'invalid_json' | 'unrecognized_json' | 'invalid_zip' | 'zip_without_file' | 'no_rows') {
    super(code);
  }
}

type Row = Record<string, unknown>;
export interface Parsed { kind: 'csv' | 'json'; rows: Row[] }
export interface Record7 {
  firstName: string; lastName: string; email: string; department: string; domain: string; username: string; pin: string;
  status: 'active' | 'inactive'; notes: string;
}

const isObject = (value: unknown): value is Row => !!value && typeof value === 'object' && !Array.isArray(value);

/** Headers are matched without case; the first line is the header. */
function parseCsv(text: string): Row[] {
  const rows = parse(text.replace(/^\uFEFF/, ''), { columns: (header: string[]) => header.map((name) => name.trim().toLowerCase()), skip_empty_lines: true, relax_column_count: true, trim: true }) as Row[];
  return rows.filter((row) => Object.values(row).some((cell) => String(cell ?? '').trim()));
}

/** The shapes older tools wrote: a list, `{ users: [...] }`, or maps keyed by username (optionally under a domain). */
export function rowsOfJson(value: unknown): Row[] | null {
  if (Array.isArray(value)) return value.filter(isObject);
  if (!isObject(value)) return null;
  for (const key of ['users', 'data', 'records', 'items']) {
    const found = value[key];
    if (Array.isArray(found)) return found.filter(isObject);
  }
  const rows: Row[] = [];
  let nested = false;
  for (const [domain, child] of Object.entries(value)) {
    if (!isObject(child)) continue;
    const entries = Object.entries(child);
    if (entries.length && entries.every(([, payload]) => isObject(payload))) {
      nested = true;
      for (const [username, payload] of entries as [string, Row][]) rows.push({ ...payload, username: payload.username || payload.networkname || username, domain: payload.domain || domain });
    }
  }
  if (nested) return rows;
  const keys = Object.keys(value);
  if (keys.length && keys.every((key) => isObject(value[key]))) {
    return keys.map((key) => ({ ...(value[key] as Row), username: (value[key] as Row).username || (value[key] as Row).networkname || key }));
  }
  return null;
}

export async function parseUpload(name: string, content: Buffer): Promise<Parsed> {
  if (!name || !content.length) throw new LegacyFileError('file_missing');
  const extension = extname(name).toLowerCase();
  if (extension === '.csv') return { kind: 'csv', rows: parseCsv(content.toString('utf8')) };
  if (extension === '.json') {
    let json: unknown;
    try {
      json = JSON.parse(content.toString('utf8'));
    } catch {
      throw new LegacyFileError('invalid_json');
    }
    const rows = rowsOfJson(json);
    if (!rows) throw new LegacyFileError('unrecognized_json');
    return { kind: 'json', rows };
  }
  if (extension !== '.zip') throw new LegacyFileError('unsupported_file');
  const zip = await JSZip.loadAsync(content).catch(() => { throw new LegacyFileError('invalid_zip'); });
  const rank = (entry: string) => (basename(entry).toLowerCase() === CSV_NAME.toLowerCase() ? 0 : entry.toLowerCase().endsWith('.csv') ? 1 : 2);
  const candidates = Object.values(zip.files).filter((entry) => !entry.dir && /\.(csv|json)$/i.test(entry.name)).sort((a, b) => rank(a.name) - rank(b.name));
  for (const candidate of candidates) {
    try {
      return await parseUpload(basename(candidate.name), await candidate.async('nodebuffer'));
    } catch {
      // The next file may be the usable one.
    }
  }
  throw new LegacyFileError('zip_without_file');
}

const first = (row: Row, keys: string[]) => {
  for (const key of keys) {
    const value = row[key];
    if (value !== null && value !== undefined && String(value).trim()) return String(value).trim();
  }
  return '';
};
const domainOf = (raw: string) => raw.trim().toLowerCase().replace(/\\+$/, '');

/** One row as a record; the message is what the person sees for a refused row. */
export function recordOf(row: Row, defaultDomain: string, defaultDepartment: string): Record7 | { refused: string } {
  const email = first(row, ['email', 'emailaddress', 'mail', 'userprincipalname']);
  const network = first(row, ['networkname', 'username', 'login', 'samaccountname']);
  const domain = domainOf(first(row, ['domain', 'tenant', 'fqdn']) || (network.includes('\\') ? network.split('\\')[0]! : '') || (email.includes('@') ? email.split('@')[1]! : '') || defaultDomain);
  let username = network.includes('\\') ? (network.split('\\')[1] ?? '').trim().toLowerCase() : '';
  if (!username) username = first(row, ['username', 'samaccountname', 'login', 'userid']).toLowerCase();
  if (!username && email.includes('@')) username = email.split('@')[0]!.trim().toLowerCase();
  if (!username) return { refused: 'missing_username' };
  if (startsAsFormula(username)) return { refused: 'formula_value' };
  const full = first(row, ['name', 'full_name', 'fullname', 'displayname', 'display_name']);
  const parts = full.split(/\s+/).filter(Boolean);
  const firstName = full ? (parts.shift() ?? '') : first(row, ['first_name', 'firstname', 'givenname', 'given_name']) || username;
  const lastName = full ? parts.join(' ') : first(row, ['last_name', 'lastname', 'surname', 'sn', 'family_name']);
  const pin = first(row, ['pin', 'pin_code', 'pincode']);
  if (!pin) return { refused: 'missing_pin' };
  if (!/^\d{4,8}$/.test(pin)) return { refused: 'invalid_pin' };
  const department = first(row, ['department', 'dept']) || defaultDepartment.trim();
  if (!department) return { refused: 'missing_department' };
  const status = first(row, ['status']).toLowerCase() === 'inactive' ? 'inactive' : 'active';
  const record = { firstName, lastName, email: (email || `${username}@${domain}`).toLowerCase(), department, domain, username, pin, status, notes: first(row, ['notes', 'comment']) || 'Imported from a legacy HP file' } as const;
  const check = userSchema.omit({ departmentId: true }).safeParse({ ...record, lastName: record.lastName || '-' });
  if (!check.success) return { refused: check.error.issues[0]?.path[0] === 'domain' ? 'invalid_domain' : check.error.issues[0]?.path[0] === 'email' ? 'invalid_email' : 'invalid_value' };
  return record;
}
