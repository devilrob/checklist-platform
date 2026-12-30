import { addressesIn, COLUMNS, isPersonal, LISTS, personOf, personText, wrongValues } from './known.js';
import { normalizeName } from './normalize.js';
import { CATEGORIES, changesOf, type DeviceInput, deviceSchema, type DeviceState, freesPerson, type Kept, linkSchema, type Person, STATES } from './register.js';
import { type Datum, DATA, DATA_NAMES, type Definition, type FieldInput } from './templates.js';
import { en as registerEn, es as registerEs } from './web/register-texts.js';
import { en as templatesEn, es as templatesEs } from './web/template-texts.js';

/** Devices as rows of a sheet: what each column means, and what a row would do. Nothing here writes. Pure. */

export type Language = 'en' | 'es';
const WORDS = { en: { ...registerEn, data: templatesEn.data }, es: { ...registerEs, data: templatesEs.data } };
const LANGUAGES = Object.keys(WORDS) as Language[];

/** The columns that are not one more datum. */
const OWN = ['name', 'template', 'notice', 'note', 'disposal'] as const;
const ORDER: string[] = ['name', 'template', 'tag', 'serial', 'maker', 'model', 'place', 'state', 'category', 'owner', 'person', 'boughtOn', 'warranty', 'notice', 'ip'];
export const columnsFor = (own: FieldInputs): string[] => [...ORDER, ...DATA_NAMES.filter((field) => !ORDER.includes(field)), ...own.keys(), 'note', 'disposal'];
type FieldInputs = ReadonlyMap<string, FieldInput>;

export function headingOf(column: string, language: Language, own: FieldInputs): string {
  const { fields, data } = WORDS[language];
  if (column === 'warranty') return fields.warrantyYears;
  if ((OWN as readonly string[]).includes(column)) return { name: fields.name, template: fields.template, notice: fields.noticeDays, note: fields.note, disposal: fields.disposalLink }[column]!;
  return own.get(column)?.name ?? data[column as Datum];
}

/** How other lists of assets name the same columns, Location Logic's among them. */
const ALIASES: Record<string, string> = {
  'asset / device name': 'name', 'asset name': 'name', 'device name': 'name', hostname: 'name', 'computer name': 'name', type: 'template', 'device type': 'template', 'asset type': 'template', 'asset tag': 'tag', 'service / tag ref': 'tag', 'tag number': 'tag',
  'serial no': 'serial', serial: 'serial', manufacturer: 'maker', brand: 'maker', site: 'place', room: 'place', status: 'state', department: 'owner', employee: 'person', 'employee full name': 'person', 'assigned user': 'person', owner: 'person',
  'purchase date': 'boughtOn', 'date purchased': 'boughtOn', 'ip address 1': 'ip', ip: 'ip', os: 'os', comments: 'note', vendor: 'supplier', 'po number': 'order',
};
/** Which column each heading is, and the ones that are none. The first of two that mean the same is the one read. */
export function readHead(headings: string[], own: FieldInputs): { columns: Map<string, string>; ignored: string[] } {
  const known = new Map(Object.entries(ALIASES));
  for (const language of LANGUAGES) for (const column of columnsFor(own)) known.set(headingOf(column, language, own).toLowerCase(), column);
  const columns = new Map<string, string>();
  const ignored: string[] = [];
  const used = new Set<string>();
  for (const heading of headings) {
    const column = known.get(heading.trim().toLowerCase());
    if (!column || used.has(column)) ignored.push(heading);
    else { used.add(column); columns.set(heading, column); }
  }
  return { columns, ignored };
}

export type Cells = Record<string, string>;
export interface SheetRow { line: number; cells: Cells }
/** An apostrophe that the export put before what could run as a formula is not part of the value. */
const plain = (value: string) => value.replace(/^'(?=[=+\-@\t\r])/, '').replace(/^(\d{4}-\d\d-\d\d)T00:00:00\.000Z$/, '$1');
export const rowsFrom = (table: Record<string, string>[], columns: Map<string, string>): SheetRow[] =>
  table.map((row, index) => ({ line: index + 2, cells: Object.fromEntries([...columns].map(([heading, column]) => [column, plain(row[heading] ?? '').trim()]).filter(([, value]) => value)) as Cells })).filter((row) => Object.keys(row.cells).length);

/** The words for a state, a category or a choice, in the language of whoever downloads. */
function say(column: string, value: string, language: Language): string {
  const { states, categories, choices } = WORDS[language];
  if (column === 'state') return states[value as DeviceState] ?? value;
  if (column === 'category') return categories[value as '1'] ?? value;
  return (choices as Record<string, Record<string, string>>)[column]?.[value] ?? value;
}
const CHOICES: Record<string, readonly string[]> = { state: STATES, category: CATEGORIES, form: Object.keys(registerEn.choices.form), backup: Object.keys(registerEn.choices.backup) };
/** What other lists say for the same. */
const SAID: Record<string, string> = { 'in service': 'active', deployed: 'active', 'in stock': 'spare', 'out for repair': 'in_repair', disposed: 'disposal', 'not applicable': 'none', 'n/a': 'none', 'no aplica': 'none' };
export const acceptedWords = (column: string, language: Language): string[] => (CHOICES[column] ?? []).map((value) => say(column, value, language));
function understand(column: string, text: string): string | null {
  const said = text.toLowerCase();
  const values = CHOICES[column]!;
  const other = SAID[said];
  return values.find((value) => value === said || LANGUAGES.some((language) => say(column, value, language).toLowerCase() === said)) ?? (other && values.includes(other) ? other : null);
}

/** What is written in a device, by column. */
export const writtenIn = (device: Kept, person: Person | null): Cells => Object.fromEntries(Object.entries({
  name: device.name, tag: device.tag, serial: device.serial, maker: device.maker, model: device.model, place: device.place, state: device.state, category: device.category, owner: device.owner, person: person ? personText(person) : '',
  boughtOn: device.boughtOn ?? '', warranty: String(device.warrantyYears ?? ''), notice: String(device.noticeDays ?? ''), ip: device.ips.join(', '), note: device.note, ...device.values,
}).filter(([, value]) => value !== ''));

export function exportRow(device: Kept, template: string, person: Person | null, columns: string[], language: Language): string[] {
  const cells = { ...writtenIn(device, person), template };
  return columns.map((column) => (column in cells ? say(column, cells[column as 'template'], language) : ''));
}

export type Wrong = 'missing' | 'unknown' | 'invalid' | 'future' | 'taken' | 'repeated' | 'ambiguous';
export interface Problem { column: string; wrong: Wrong }
export interface Judged extends SheetRow {
  name: string;
  /** What bringing it in would do; `fix` when it cannot be until something is corrected. */
  action: 'create' | 'update' | 'same' | 'fix';
  problems: Problem[];
  /** The columns an update would change. */
  changes: string[];
  /** The name was made from the kind and the Tag Ref, because it had none or shared it with others. */
  proposed?: true;
}
export interface Known {
  templates: (Definition & { id: string; archived: boolean })[];
  /** By `normalizeName`. */
  devices: Map<string, { id: string; kept: Kept }>;
  tags: Map<string, string>;
  people: Person[];
  own: FieldInputs;
  today: string;
}
export interface Ready { input: DeviceInput; disposalLink?: string }

/** What one row says of a device, and what is wrong with it. An empty cell says nothing: it never erases what there was. */
export function judgeRow(row: SheetRow, known: Known): { judged: Judged; ready: Ready | null; id: string | null } {
  const { cells } = row;
  const problems: Problem[] = [];
  const wrong = (column: string, what: Wrong) => { if (!problems.some((entry) => entry.column === column)) problems.push({ column, wrong: what }); };
  const name = cells.name ?? '';
  const key = normalizeName(name);
  const found = key ? known.devices.get(key) : undefined;
  const before = found?.kept ?? null;
  if (!key) wrong('name', 'missing');

  const said = cells.template?.toLowerCase();
  const template = said ? known.templates.find((entry) => entry.name.toLowerCase() === said && (!entry.archived || entry.id === before?.template)) : known.templates.find((entry) => entry.id === before?.template);
  if (!template) wrong('template', said ? 'unknown' : 'missing');
  const pick = (column: 'state' | 'category') => {
    if (!cells[column]) return before?.[column] ?? (column === 'state' ? 'active' : '');
    const value = understand(column, cells[column]);
    if (!value) wrong(column, 'unknown');
    return value ?? '';
  };
  const state = pick('state') as DeviceState;
  const category = pick('category');
  if (!category) wrong('category', 'missing');
  // Written with another case it is the same place, maker or area as before.
  const text = (column: 'tag' | 'serial' | 'maker' | 'model' | 'place' | 'owner' | 'note') => { const old = before?.[column] ?? ''; return !cells[column] || ((LISTS as readonly string[]).includes(column) && cells[column].toLowerCase() === old.toLowerCase()) ? old : cells[column]; };
  const place = text('place');
  if (!place) wrong('place', 'missing');
  const tag = text('tag');
  const holder = tag ? known.tags.get(tag.toLowerCase()) : undefined;
  if (holder && holder !== key) wrong('tag', 'taken');
  const whole = (column: 'warranty' | 'notice', old: number | null | undefined) => {
    if (!cells[column]) return old ?? null;
    if (!/^\d{1,3}$/.test(cells[column])) wrong(column, 'invalid');
    return Number(cells[column]) || null;
  };
  const boughtOn = cells.boughtOn || before?.boughtOn || null;
  if (boughtOn && !deviceSchema.shape.boughtOn.safeParse(boughtOn).success) wrong('boughtOn', 'invalid');
  else if (boughtOn && boughtOn > known.today && boughtOn !== before?.boughtOn) wrong('boughtOn', 'future');
  const addresses = addressesIn(cells.ip ?? '');
  if (addresses.wrong.length) wrong('ip', 'invalid');

  const values: Record<string, string> = {};
  for (const [column, cell] of Object.entries(cells)) {
    if ((COLUMNS as readonly string[]).includes(column) || (OWN as readonly string[]).includes(column)) continue;
    const old = before?.values[column] ?? '';
    const value = column in CHOICES ? understand(column, cell) ?? cell : cell;
    if (value !== old && value.toLowerCase() !== ((LISTS as readonly string[]).includes(column) ? old.toLowerCase() : null)) values[column] = value;
  }
  // The system gives it, or the template does not carry it: a sheet with a column for every kind has many of these, and they are wrong only when written.
  if (template) for (const column of wrongValues(values, template, known.own)) wrong(column, 'invalid');

  let person: DeviceInput['person'];
  let who = before?.person ?? null;
  if (cells.person && !freesPerson(state)) {
    const typed = personOf(cells.person);
    const old = known.people.find((entry) => entry.id === who);
    const isOld = old && (typed.email ? old.email.toLowerCase() === typed.email : old.name.toLowerCase() === typed.name.toLowerCase());
    if (!isOld) {
      const same = known.people.filter((entry) => (typed.email ? entry.email.toLowerCase() === typed.email : entry.name.toLowerCase() === typed.name.toLowerCase()));
      if (same.length > 1) wrong('person', 'ambiguous');
      person = same[0] ? { id: same[0].id } : typed;
      who = same[0]?.id ?? cells.person;
    }
  }
  const disposing = state === 'disposal' && before?.state !== 'disposal';
  const link = cells.disposal ?? '';
  if (disposing && !linkSchema.safeParse(link).success) wrong('disposal', link ? 'invalid' : 'missing');

  const years = whole('warranty', before?.warrantyYears);
  const days = whole('notice', before?.noticeDays);
  const parsed = deviceSchema.safeParse({
    name: before && normalizeName(before.name) === key ? before.name : name, template: template?.id ?? '', tag, serial: text('serial'), maker: text('maker'), model: text('model'), state, place, owner: text('owner'), category,
    boughtOn, warrantyYears: years, noticeDays: days, ips: addresses.ips.length ? addresses.ips : before?.ips ?? [], note: text('note'), values, ...(person !== undefined ? { person } : {}),
  });
  const COLUMN_OF: Record<string, string> = { warrantyYears: 'warranty', noticeDays: 'notice', ips: 'ip' };
  if (!parsed.success && !problems.length) for (const issue of parsed.error.issues) { const [top, inner] = issue.path.map(String); wrong(top === 'values' && inner ? inner : COLUMN_OF[top!] ?? top!, 'invalid'); }

  const judged: Judged = { ...row, name, action: 'fix', problems, changes: [] };
  if (problems.length || !parsed.success) return { judged, ready: null, id: found?.id ?? null };
  const ready: Ready = { input: parsed.data, ...(disposing ? { disposalLink: link } : {}) };
  if (!before) return { judged: { ...judged, action: 'create' }, ready, id: null };
  const changes = changesOf(before, { ...parsed.data, person: freesPerson(state) ? null : who, partOf: before.partOf, values: { ...before.values, ...values } }).map((change) => change.field.replace('values.', ''));
  return { judged: { ...judged, action: changes.length ? 'update' : 'same', changes: changes.map((column) => COLUMN_OF[column] ?? column) }, ready, id: found!.id };
}

/** The lines whose name or Tag Ref another line of the same list also has. */
export function repeated(rows: SheetRow[]): Map<number, 'name' | 'tag'> {
  const wrong = new Map<number, 'name' | 'tag'>();
  for (const column of ['tag', 'name'] as const) {
    const lines = new Map<string, number[]>();
    for (const { line, cells } of rows) {
      const value = column === 'name' ? normalizeName(cells.name) : (cells.tag ?? '').toLowerCase();
      if (value) lines.set(value, [...(lines.get(value) ?? []), line]);
    }
    for (const same of lines.values()) if (same.length > 1) for (const line of same) wrong.set(line, column);
  }
  return wrong;
}

/** Many assets share a name, or have none, where the name was not what told them apart. Here it is: one is made from the kind and the Tag Ref, for a person to accept. */
export function proposeNames(rows: SheetRow[]): { rows: SheetRow[]; proposed: Set<number> } {
  const shared = new Set([...repeated(rows.map(({ line, cells }) => ({ line, cells: { ...cells, tag: '' } })))].map(([line]) => line));
  const proposed = new Set<number>();
  return {
    proposed,
    rows: rows.map((row) => {
      const { name, tag, template } = row.cells;
      if ((name && !shared.has(row.line)) || !tag) return row;
      proposed.add(row.line);
      return { ...row, cells: { ...row.cells, name: `${(template ?? name ?? '').trim()} ${tag}`.trim() } };
    }),
  };
}

/** Location Logic answers a serial number where an asset has no tag; here the Tag Ref is the sticker and nothing else. */
export const withoutFalseTag = (row: SheetRow): SheetRow => {
  const { tag, ...rest } = row.cells;
  return tag && tag.toLowerCase() === rest.serial?.toLowerCase() ? { ...row, cells: rest } : row;
};
export const personalColumns = (own: FieldInputs) => columnsFor(own).filter((column) => column in DATA || own.has(column)).filter((column) => isPersonal(column, own));

/** More than this in one sheet is not a list a person can look over. */
export const MAX_SHEET_ROWS = 5000;
/** A request carries this many; the screen sends the rest in the ones that follow. */
export const MAX_ROWS_AT_ONCE = 250;
export interface Preview { rows: Judged[]; /** Headings that mean nothing here, or that whoever brings the sheet may not write. */ ignored: string[] }
/** `undo` and `devices` take back this request, as any other change. */
export interface Imported { created: number; updated: number; same: number; undo: string; devices: { id: string; version: number }[] }

const MAX_REQUEST = 700_000;
/** The rows in requests that the server takes, however long their notes are. */
export function inRequests(rows: SheetRow[]): SheetRow[][] {
  const requests: SheetRow[][] = [];
  let size = 0;
  for (const { line, cells } of rows) {
    const weight = new TextEncoder().encode(JSON.stringify(cells)).length + 30;
    const last = requests.at(-1);
    if (last && last.length < MAX_ROWS_AT_ONCE && size + weight <= MAX_REQUEST) { last.push({ line, cells }); size += weight; } else { requests.push([{ line, cells }]); size = weight; }
  }
  return requests;
}
