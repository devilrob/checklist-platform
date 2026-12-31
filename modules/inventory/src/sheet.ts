import { addressesIn, COLUMNS, isPersonal, LISTS, mergeValues, personOf, personText, unwritten, wrongValues } from './known.js';
import { numberOf } from './duplicates.js';
import { nameOfKey } from './names.js';
import { normalizeName } from './normalize.js';
import { type Alike, type Answers, CATEGORIES, changesOf, type DeviceInput, deviceSchema, type Kept, linkSchema, type Person } from './register.js';
import { isTime, NO_TARGETS, type Targets, targetOf } from './recovery.js';
import { FIRST_STATE, States, stateWord } from './states.js';
import { type Datum, DATA, DATA_NAMES, type Definition, type FieldInput } from './templates.js';
import { en as registerEn, es as registerEs } from './web/register-texts.js';
import { en as templatesEn, es as templatesEs } from './web/template-texts.js';

/** Devices as rows of a sheet: what each column means, and what a row would do. Nothing here writes. Pure. */

export type Language = 'en' | 'es';
const WORDS = { en: { ...registerEn, data: templatesEn.data }, es: { ...registerEs, data: templatesEs.data } };
const LANGUAGES = Object.keys(WORDS) as Language[];

/** The columns that are not one more datum. */
const OWN = ['name', 'template', 'notice', 'dependsOn', 'note', 'disposal'] as const;
const ORDER: string[] = ['name', 'template', 'tag', 'serial', 'maker', 'model', 'place', 'state', 'category', 'owner', 'person', 'boughtOn', 'warranty', 'notice', 'ip'];
export const columnsFor = (own: FieldInputs): string[] => [...ORDER, ...DATA_NAMES.filter((field) => !ORDER.includes(field)), ...own.keys(), 'dependsOn', 'note', 'disposal'];
type FieldInputs = ReadonlyMap<string, FieldInput>;

export function headingOf(column: string, language: Language, own: FieldInputs): string {
  const { fields, data } = WORDS[language];
  if (column === 'warranty') return fields.warrantyYears;
  if ((OWN as readonly string[]).includes(column)) return { name: fields.name, template: fields.template, notice: fields.noticeDays, dependsOn: fields.dependsOn, note: fields.note, disposal: fields.disposalLink }[column]!;
  return own.get(column)?.name ?? data[column as Datum];
}

/** A datum of the company with one of these names would take the place of the column that has it, in one language or the other. */
export const isHeading = (name: string): boolean => LANGUAGES.some((language) => columnsFor(new Map()).some((column) => headingOf(column, language, new Map()).toLowerCase() === name.trim().toLowerCase()));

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
export interface SheetRow { line: number; cells: Cells; /** What was answered of the ones it looked like. */ answers?: Answers }
/** An apostrophe that the export put before what could run as a formula is not part of the value. */
const plain = (value: string) => value.replace(/^'(?=[=+\-@\t\r])/, '').replace(/^(\d{4}-\d\d-\d\d)T00:00:00\.000Z$/, '$1');
export const rowsFrom = (table: Record<string, string>[], columns: Map<string, string>): SheetRow[] =>
  table.map((row, index) => ({ line: index + 2, cells: Object.fromEntries([...columns].map(([heading, column]) => [column, plain(row[heading] ?? '').trim()]).filter(([, value]) => value)) as Cells })).filter((row) => Object.keys(row.cells).length);

/** On nothing, said; an empty cell says nothing. */
const NONE = 'none';
/** The words for a state, a category or a choice, in the language of whoever downloads. */
function say(column: string, value: string, language: Language, states: States): string {
  const { categories, choices, nothing } = WORDS[language];
  if (column === 'state') { const state = states.list.find((entry) => entry.id === value); return state ? stateWord(state, language) : value; }
  if (column === 'dependsOn') return value === NONE ? nothing : value;
  if (column === 'category') return categories[value as '1'] ?? value;
  return (choices as Record<string, Record<string, string>>)[column]?.[value] ?? value;
}
const CHOICES: Record<string, readonly string[]> = { category: CATEGORIES, form: Object.keys(registerEn.choices.form), backup: Object.keys(registerEn.choices.backup) };
/** What other lists say for the same. */
const SAID: Record<string, string> = { 'in service': 'active', deployed: 'active', 'in stock': 'spare', 'out for repair': 'in_repair', disposed: 'disposal', liquidated: 'disposal', liquidado: 'disposal', 'not applicable': 'none', 'n/a': 'none', 'no aplica': 'none' };
const valuesOf = (column: string, states: States): readonly string[] => (column === 'state' ? states.list.filter((state) => !state.hidden).map((state) => state.id) : CHOICES[column] ?? []);
export const acceptedWords = (column: string, language: Language, states: States): string[] => valuesOf(column, states).map((value) => say(column, value, language, states));
function understand(column: string, text: string, states: States, before?: string): string | null {
  const said = text.toLowerCase();
  // The state it is in may be one that is not offered any more.
  const values = [...valuesOf(column, states), ...(column === 'state' && before ? [before] : [])];
  const other = SAID[said];
  return values.find((value) => value === said || LANGUAGES.some((language) => say(column, value, language, states).toLowerCase() === said)) ?? (other && values.includes(other) ? other : null);
}

/** What is written in a device, by column. */
export const writtenIn = (device: Kept, person: Person | null, nameOf: (id: string) => string = (id) => id): Cells => Object.fromEntries(Object.entries({
  name: device.name, tag: device.tag, serial: device.serial, maker: device.maker, model: device.model, place: device.place, state: device.state, category: device.category, owner: device.owner, person: person ? personText(person) : '',
  boughtOn: device.boughtOn ?? '', warranty: String(device.warrantyYears ?? ''), notice: String(device.noticeDays ?? ''), ip: device.ips.join(', '), dependsOn: device.dependsOn ? device.dependsOn.map(nameOf).filter(Boolean).join('; ') || NONE : '', note: device.note, ...device.values,
}).filter(([, value]) => value !== ''));

export function exportRow(device: Kept, template: string, person: Person | null, columns: string[], language: Language, states = new States(), nameOf?: (id: string) => string): string[] {
  const cells = { ...writtenIn(device, person, nameOf), template };
  return columns.map((column) => (column in cells ? say(column, cells[column as 'template'], language, states) : ''));
}

export type Wrong = 'missing' | 'unknown' | 'invalid' | 'future' | 'taken' | 'trash' | 'repeated' | 'ambiguous';
export interface Problem { column: string; wrong: Wrong }
export interface Judged extends SheetRow {
  name: string;
  /** What bringing it in would do; `fix` when it cannot be until something is corrected. */
  action: 'create' | 'update' | 'same' | 'fix';
  problems: Problem[];
  /** The columns an update would change. */
  changes: string[];
  /** The registered device it is of. */
  device?: string;
  /** The name was made from the kind and the Tag Ref, because it had none or shared it with others. */
  proposed?: true;
  /** The ones it may be, under another name. */
  alike?: Alike[];
}
export interface Found { id: string; kept: Kept }
export interface Known {
  templates: (Definition & { id: string; archived: boolean })[];
  /** By key: of several with one name, only one has it whole. */
  devices: Map<string, Found>;
  /** The device each Tag Ref is of; the ones of the trash apart. */
  tags: Map<string, string>;
  /** The ones in the trash, by id: a sheet does not name them, so it does not take them off either. */
  gone?: ReadonlySet<string>;
  thrown?: ReadonlySet<string>;
  /** The other names of the ones registered, and the one each is registered with. */
  names?: ReadonlyMap<string, string>;
  alike?: (one: { key: string; serials: string[]; tags: string[] }) => Alike[];
  /** `byName` of the devices, worked out once for all the rows. */
  groups?: Map<string, Found[]>;
  people: Person[];
  own: FieldInputs;
  states?: States;
  targets?: Targets;
  /** Whoever brings the sheet may not see the people. */
  blind?: true;
  today: string;
}
export interface Ready { input: DeviceInput & { answers?: Answers }; disposalLink?: string }

/** The device that a row is of. With several of one name, or one that nobody uses, its numbers say which; when they say that it is none, it is a new one. */
export function deviceOf({ cells }: Pick<SheetRow, 'cells'>, { devices, states = new States() }: Pick<Known, 'devices' | 'states'>, groups = byName(devices)): Found | undefined {
  const all = groups.get(normalizeName(cells.name)) ?? [];
  const said = { serial: numberOf(cells.serial ?? ''), tag: (cells.tag ?? '').toLowerCase() };
  const first = devices.get(normalizeName(cells.name)) ?? all[0];
  // No two have one Tag Ref, but two may have been given one serial number: then it is the one whose Tag Ref is as empty as the row's, or who has the name.
  const tagged = said.tag && all.find(({ kept }) => kept.tag.toLowerCase() === said.tag);
  if (tagged) return tagged;
  const alike = said.serial ? all.filter(({ kept }) => numberOf(kept.serial) === said.serial) : [];
  if (alike.length) return alike.find(({ kept }) => kept.tag.toLowerCase() === said.tag) ?? alike.find((one) => one === first) ?? alike[0];
  const another = first && states.frees(first.kept.state) && said.serial && numberOf(first.kept.serial);
  return another ? undefined : first;
}
export function byName(devices: Known['devices']): Map<string, Found[]> {
  const groups = new Map<string, Found[]>();
  for (const [key, device] of devices) groups.set(nameOfKey(key), [...(groups.get(nameOfKey(key)) ?? []), device]);
  return groups;
}

/** What one row says of a device, and what is wrong with it. An empty cell says nothing: it never erases what there was. */
export function judgeRow(row: SheetRow, known: Known): { judged: Judged; ready: Ready | null; id: string | null } {
  const { cells } = row;
  const { states = new States(), targets = NO_TARGETS } = known;
  const problems: Problem[] = [];
  const wrong = (column: string, what: Wrong) => { if (!problems.some((entry) => entry.column === column)) problems.push({ column, wrong: what }); };
  const name = cells.name ?? '';
  const key = normalizeName(name);
  // Under another of its names it is already here, and what the row says of it is not what stays.
  const called = known.devices.get(known.names?.get(key) ?? '');
  if (called) return { judged: { ...row, name, action: 'same', problems: [], changes: [] }, ready: null, id: called.id };
  const found = key ? deviceOf(row, known, known.groups) : undefined;
  const before = found?.kept ?? null;
  if (!key) wrong('name', 'missing');

  const said = cells.template?.toLowerCase();
  const template = said ? known.templates.find((entry) => entry.name.toLowerCase() === said && (!entry.archived || entry.id === before?.template)) : known.templates.find((entry) => entry.id === before?.template);
  if (!template) wrong('template', said ? 'unknown' : 'missing');
  const pick = (column: 'state' | 'category') => {
    if (!cells[column]) return before?.[column] ?? (column === 'state' ? FIRST_STATE : '');
    const value = understand(column, cells[column], states, before?.[column]);
    if (!value) wrong(column, 'unknown');
    return value ?? '';
  };
  const state = pick('state');
  const category = pick('category');
  if (!category) wrong('category', 'missing');
  // Written with another case it is the same place, maker or area as before.
  const text = (column: 'tag' | 'serial' | 'maker' | 'model' | 'place' | 'owner' | 'note') => { const old = before?.[column] ?? ''; return !cells[column] || ((LISTS as readonly string[]).includes(column) && cells[column].toLowerCase() === old.toLowerCase()) ? old : cells[column]; };
  const place = text('place');
  if (!place) wrong('place', 'missing');
  const tag = text('tag');
  const holder = tag ? known.tags.get(tag.toLowerCase()) : undefined;
  if (holder && holder !== found?.id) wrong('tag', 'taken');
  else if (tag && known.thrown?.has(tag.toLowerCase())) wrong('tag', 'trash');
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
    if (!cell) continue;
    const old = before?.values[column] ?? '';
    const value = column in CHOICES ? understand(column, cell, states) ?? cell : cell;
    if (value !== old && value.toLowerCase() !== ((LISTS as readonly string[]).includes(column) ? old.toLowerCase() : null)) values[column] = value;
  }
  // The system gives it, or the template does not carry it: a sheet with a column for every kind has many of these, and they are wrong only when written.
  if (template) for (const column of wrongValues(values, template, known.own)) wrong(column, 'invalid');

  let person: DeviceInput['person'];
  let who = before?.person ?? null;
  if (cells.person && !states.frees(state)) {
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
  const disposing = states.asksDocument(state) && before?.state !== state;
  const link = cells.disposal ?? '';
  if (disposing && !linkSchema.safeParse(link).success) wrong('disposal', link ? 'invalid' : 'missing');

  let dependsOn = before?.dependsOn ?? null;
  if (cells.dependsOn) {
    const names = LANGUAGES.some((language) => WORDS[language].nothing === cells.dependsOn!.toLowerCase()) || cells.dependsOn.toLowerCase() === NONE ? [] : cells.dependsOn.split(/[;\r\n]+/).map(normalizeName).filter(Boolean);
    const ids = names.map((other) => known.devices.get(known.names?.get(other) ?? other)?.id);
    if (names.includes(key)) wrong('dependsOn', 'invalid');
    else if (ids.includes(undefined)) wrong('dependsOn', 'unknown');
    else dependsOn = [...new Set([...ids as string[], ...(before?.dependsOn ?? []).filter((id) => known.gone?.has(id))])].sort();
  }

  const years = whole('warranty', before?.warrantyYears);
  const days = whole('notice', before?.noticeDays);
  const parsed = deviceSchema.safeParse({
    name: before && normalizeName(before.name) === key ? before.name : name, template: template?.id ?? '', tag, serial: text('serial'), maker: text('maker'), model: text('model'), state, place, owner: text('owner'), category,
    boughtOn, warrantyYears: years, noticeDays: days, ips: addresses.ips.length ? addresses.ips : before?.ips ?? [], note: text('note'), dependsOn, values, ...(person !== undefined ? { person } : {}),
  });
  const COLUMN_OF: Record<string, string> = { warrantyYears: 'warranty', noticeDays: 'notice', ips: 'ip' };
  if (!parsed.success && !problems.length) for (const issue of parsed.error.issues) { const [top, inner] = issue.path.map(String); wrong(top === 'values' && inner ? inner : COLUMN_OF[top!] ?? top!, 'invalid'); }

  if (parsed.success && template && !problems.length) {
    const shows = (field: string) => !known.blind || !isPersonal(field, known.own);
    const lacks = (kept: Kept) => unwritten(template, { ...writtenIn(kept, null), person: kept.person ?? '' }, { frees: states.frees(kept.state), shows });
    const already = new Set(before?.template === template.id ? lacks(before) : []);
    for (const field of lacks({ ...parsed.data, person: who, partOf: null, dependsOn, values: mergeValues(before?.values ?? {}, values) })) {
      const usual = isTime(field) ? targetOf(targets, category, field) : '';
      if (already.has(field)) continue;
      if (usual) { values[field] = usual; parsed.data.values[field] = usual; } else wrong(field, 'missing');
    }
  }

  const alike = found || !key ? [] : known.alike?.({ key, serials: [cells.serial ?? ''], tags: [cells.tag ?? ''] }) ?? [];
  const judged: Judged = { ...row, name, ...(found ? { device: found.id } : {}), action: 'fix', problems, changes: [], ...(alike.length ? { alike } : {}) };
  if (problems.length || !parsed.success) return { judged, ready: null, id: found?.id ?? null };
  const ready: Ready = { input: { ...parsed.data, ...(row.answers ? { answers: row.answers } : {}) }, ...(disposing ? { disposalLink: link } : {}) };
  if (!before) return { judged: { ...judged, action: 'create' }, ready, id: null };
  const changes = changesOf(before, { ...parsed.data, person: states.frees(state) ? null : who, partOf: before.partOf, dependsOn, values: { ...before.values, ...values } }).map((change) => change.field.replace('values.', ''));
  return { judged: { ...judged, action: changes.length ? 'update' : 'same', changes: changes.map((column) => COLUMN_OF[column] ?? column) }, ready, id: found!.id };
}

/** The lines whose name or Tag Ref another line of the same list also has. */
export function repeated(rows: (SheetRow & { device?: string })[]): Map<number, 'name' | 'tag'> {
  const wrong = new Map<number, 'name' | 'tag'>();
  for (const column of ['tag', 'name'] as const) {
    const lines = new Map<string, number[]>();
    for (const { line, cells, device } of rows) {
      // Two devices of the register may have one name; a row of one that is not in it says only its name.
      const value = column === 'name' ? device ?? normalizeName(cells.name) : (cells.tag ?? '').toLowerCase();
      if (value) lines.set(value, [...(lines.get(value) ?? []), line]);
    }
    for (const same of lines.values()) if (same.length > 1) for (const line of same) wrong.set(line, column);
  }
  return wrong;
}

/** Many assets share a name, or have none, where the name was not what told them apart. Here it is: one is made from the kind and the Tag Ref, for a person to accept. */
export function proposeNames(rows: SheetRow[], known?: Pick<Known, 'devices' | 'states'>): { rows: SheetRow[]; proposed: Set<number> } {
  const shared = new Set([...repeated(rows.map(({ line, cells }) => ({ line, cells: { ...cells, tag: '' } })))].map(([line]) => line));
  const proposed = new Set<number>();
  const groups = known && byName(known.devices);
  return {
    proposed,
    rows: rows.map((row) => {
      const { name, tag, template } = row.cells;
      if ((name && !shared.has(row.line)) || !tag || (name && known && deviceOf(row, known, groups))) return row;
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
  for (const { line, cells, answers } of rows) {
    const row = { line, cells, ...(answers ? { answers } : {}) };
    const weight = new TextEncoder().encode(JSON.stringify(row)).length + 30;
    const last = requests.at(-1);
    if (last && last.length < MAX_ROWS_AT_ONCE && size + weight <= MAX_REQUEST) { last.push(row); size += weight; } else { requests.push([row]); size = weight; }
  }
  return requests;
}
