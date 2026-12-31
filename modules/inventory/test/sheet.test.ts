import { describe, expect, it } from 'vitest';
import { filterSchema, lackingIn, needsSomething, passes, type Facts } from '../src/device-list.js';
import { exampleSheet, exportSheet, toCsv } from '../src/device-sheets.js';
import type { Kept } from '../src/register.js';
import { readTable } from '../src/readers.js';
import { columnsFor, exportRow, headingOf, inRequests, judgeRow, type Known, type Language, MAX_ROWS_AT_ONCE, proposeNames, readHead, repeated, rowsFrom, withoutFalseTag } from '../src/sheet.js';
import { DEFAULT_STATES, States } from '../src/states.js';
import type { FieldInput } from '../src/templates.js';

const own = new Map<string, FieldInput>([['lamp', { name: 'Lamp type', type: 'choice', options: ['LED', 'Laser'], personal: false }]]);
const LAPTOP = '00000000-0000-4000-8000-000000000001';
const SERVER = '00000000-0000-4000-8000-000000000002';
const SUPPORT = '00000000-0000-4000-8000-0000000000d1';
const quiet = { rto: null, rpo: null, by: [], unknown: [], stopped: [] };
const template = { id: LAPTOP, name: 'Laptop', icon: 'laptop', systems: [], tools: [], norms: ['pci'], archived: false, fields: ['place', 'state', 'category', 'tag', 'serial', 'maker', 'model', 'person', 'use', 'form', 'cost', 'lamp'].map((field) => ({ field, from: 'each' })) } as unknown as Known['templates'][number];
const ana = { id: '00000000-0000-4000-8000-0000000000a1', name: 'Ana Lopez', email: 'ana@example.com' };
const kept: Kept = {
  name: 'PC-1', template: LAPTOP, tag: 'TR-001', serial: '=1+1', maker: 'Maker', model: 'M1', state: 'spare', place: 'Office 1', owner: '-Area', category: '2', boughtOn: '2025-01-31', warrantyYears: 3, noticeDays: 60, ips: ['192.0.2.1', '192.0.2.2'], note: 'One\nTwo, "three"',
  person: null, partOf: null, dependsOn: null, values: { use: '@home', form: 'tower', cost: '-12,50', lamp: 'LED' },
};
const known = (more: Partial<Known> = {}): Known => ({ templates: [template], devices: new Map([['PC-1', { id: 'id-1', kept }]]), tags: new Map([['tr-001', 'id-1']]), people: [ana], own, today: '2026-12-29', ...more });
const judge = (cells: Record<string, string>, more: Partial<Known> = {}) => judgeRow({ line: 2, cells }, known(more)).judged;
const fresh = { name: 'PC-9', template: 'laptop', place: 'Office 1', category: '2' };

describe('a sheet that was exported', () => {
  it.each([['en', 'xlsx'], ['es', 'xlsx'], ['en', 'csv'], ['es', 'csv']] as [Language, string][])('comes back in %s as %s with nothing to change', async (language, format) => {
    const person = { ...kept, state: 'active' as const, person: ana.id };
    const columns = columnsFor(own);
    const heads = columns.map((column) => headingOf(column, language, own));
    const lines = [exportRow(kept, 'Laptop', null, columns, language), exportRow({ ...person, name: 'PC-2', tag: '0002' }, 'Laptop', ana, columns, language)];
    const table = await readTable(format === 'csv' ? toCsv(heads, lines) : await exportSheet(heads, lines), `devices.${format}`);
    const { columns: found, ignored } = readHead(Object.keys(table[0]!), own);
    expect(ignored).toEqual([]);
    const all = known({ devices: new Map([['PC-1', { id: 'id-1', kept }], ['PC-2', { id: 'id-2', kept: { ...person, name: 'PC-2', tag: '0002' } }]]), tags: new Map([['tr-001', 'id-1'], ['0002', 'id-2']]) });
    expect(rowsFrom(table, found).map((row) => judgeRow(row, all).judged).map(({ name, action, problems, changes }) => ({ name, action, problems, changes }))).toEqual(['PC-1', 'PC-2'].map((name) => ({ name, action: 'same', problems: [], changes: [] })));
  });

  it('has nothing that could run as a formula', () => {
    expect(toCsv(['Name'], [['=1+1'], ['-2'], ['@x']]).toString()).toContain(`"'=1+1"\r\n"'-2"\r\n"'@x"`);
  });
});

describe('what a row would do', () => {
  it('never erases with an empty cell, and says which columns change', () => {
    expect(judge({ name: 'pc-1' })).toMatchObject({ action: 'same', problems: [] });
    // Emptied on the screen that corrects the rows, it arrives as an empty cell.
    const emptied = judgeRow({ line: 2, cells: { name: 'PC-1', cost: '', maker: '', ip: '', place: 'Office 2' } }, known());
    expect([emptied.judged.changes, emptied.ready?.input.values]).toEqual([['place'], {}]);
    const { judged, ready, id } = judgeRow({ line: 2, cells: { name: 'PC-1', place: 'Office 2', use: 'Store' } }, known());
    expect(judged).toMatchObject({ action: 'update' });
    expect([...judged.changes].sort()).toEqual(['place', 'use']);
    expect(id).toBe('id-1');
    expect(ready!.input).toMatchObject({ tag: 'TR-001', serial: '=1+1', place: 'Office 2', values: { use: 'Store' } });
  });

  it('is of the device that its numbers say, when several have one name', () => {
    const stored = { ...kept, tag: 'TR-001', serial: 'SN-OLD-1' };
    const working = { ...kept, tag: 'TR-002', serial: 'SN-NEW-1', state: 'active' as const };
    const two = { devices: new Map([['PC-1 id-1', { id: 'id-1', kept: stored }], ['PC-1', { id: 'id-2', kept: working }]]), tags: new Map([['tr-001', 'id-1'], ['tr-002', 'id-2']]) };
    const of = (cells: Record<string, string>, more: Partial<Known> = two) => judge({ name: 'PC-1', place: 'Office 1', template: 'laptop', category: '2', ...cells }, more);
    expect(of({}).device).toBe('id-2');
    expect(of({ tag: 'TR-001' })).toMatchObject({ device: 'id-1', action: 'same' });
    expect(of({ serial: 'sn old 1' }).device).toBe('id-1');
    // Two with one serial number: the Tag Ref says which, and without it the one that has none, or who has the name.
    const twins = (tag: string) => ({ devices: new Map([['PC-1 id-1', { id: 'id-1', kept: { ...stored, tag, serial: 'SN-1' } }], ['PC-1', { id: 'id-2', kept: { ...working, serial: 'SN-1' } }]]), tags: new Map([...(tag ? [[tag.toLowerCase(), 'id-1'] as const] : []), ['tr-002', 'id-2'] as const]) });
    expect(of({ tag: 'TR-002', serial: 'SN-1' }, twins('TR-001'))).toMatchObject({ device: 'id-2', action: 'same' });
    expect(of({ tag: 'TR-001', serial: 'SN-1' }, twins('TR-001'))).toMatchObject({ device: 'id-1', action: 'same' });
    expect(of({ serial: 'SN-1' }, twins('')).device).toBe('id-1');
    expect(of({ serial: 'SN-1' }, twins('TR-001')).device).toBe('id-2');
    // One that nobody uses lends its name to a machine with another serial number; one in service does not.
    const only = (one: Kept) => ({ devices: new Map([['PC-1', { id: 'id-1', kept: one }]]), tags: new Map([['tr-001', 'id-1']]) });
    expect(of({ serial: 'SN-NEW-2', state: 'active' }, only(stored))).toMatchObject({ action: 'create' });
    expect(of({ serial: 'SN-NEW-2' }, only(working)).device).toBe('id-1');
    // Each row is of another device, so the name is not written twice.
    expect(repeated([of({ tag: 'TR-001' }), { ...of({ tag: 'TR-002' }), line: 3 }]).size).toBe(0);
  });

  it('leaves what it depends on in the trash, which no sheet names', () => {
    const devices = new Map([['PC-1', { id: 'id-1', kept: { ...kept, dependsOn: [SERVER, SUPPORT] } }], ['SRV-2', { id: SERVER, kept: { ...kept, name: 'SRV-2', tag: '' } }]]);
    expect(judge({ name: 'PC-1', dependsOn: 'SRV-2' }, { devices, gone: new Set([SUPPORT]) })).toMatchObject({ action: 'same', changes: [] });
    expect(judge({ name: 'PC-1', dependsOn: 'SRV-2' }, { devices })).toMatchObject({ action: 'update', changes: ['dependsOn'] });
  });

  it('does not take the Tag Ref of one in the trash', () => {
    expect(judge({ ...fresh, tag: 'TR-9' }, { thrown: new Set(['tr-9']) }).problems).toContainEqual({ column: 'tag', wrong: 'trash' });
  });

  it('does not take another case of the same word as a change', () => {
    expect(judge({ name: 'PC-1', place: 'OFFICE 1', maker: 'maker' }).action).toBe('same');
  });

  it('is refused by column, all of them at once', () => {
    expect(judge({ name: 'PC-9', template: 'Toaster', state: 'broken', tag: 'tr-001', boughtOn: '2030-01-01', ip: 'nope', warranty: 'three' }).problems).toEqual(expect.arrayContaining([
      { column: 'template', wrong: 'unknown' }, { column: 'state', wrong: 'unknown' }, { column: 'category', wrong: 'missing' }, { column: 'place', wrong: 'missing' }, { column: 'tag', wrong: 'taken' },
      { column: 'boughtOn', wrong: 'future' }, { column: 'ip', wrong: 'invalid' }, { column: 'warranty', wrong: 'invalid' },
    ]));
    expect(judge({ ...fresh, lamp: 'Gas' })).toMatchObject({ action: 'fix', problems: [{ column: 'lamp', wrong: 'invalid' }] });
    expect(judge({ ...fresh, notice: '45' })).toMatchObject({ action: 'fix', problems: [{ column: 'notice', wrong: 'invalid' }] });
    expect(judge({ template: 'Laptop', place: 'Office 1', category: '2' }).problems).toEqual([{ column: 'name', wrong: 'missing' }]);
  });

  it('asks for the document of a disposal, unless it was already disposed of', () => {
    expect(judge({ ...fresh, state: 'Disposal' }).problems).toEqual([{ column: 'disposal', wrong: 'missing' }]);
    expect(judge({ ...fresh, state: 'disposal', disposal: 'javascript:alert(1)' }).problems).toEqual([{ column: 'disposal', wrong: 'invalid' }]);
    expect(judge({ ...fresh, state: 'disposal', disposal: 'https://example.com/a' }).action).toBe('create');
    const gone = { ...kept, state: 'disposal' as const };
    expect(judge({ name: 'PC-1', state: 'disposal' }, { devices: new Map([['PC-1', { id: 'id-1', kept: gone }]]) }).action).toBe('same');
  });

  it('understands the states of the company, the hidden ones only for who is in them', () => {
    const states = new States([...DEFAULT_STATES.map((state) => (state.id === 'spare' ? { ...state, hidden: true } : state)), { id: SUPPORT, name: 'In transit', meaning: 'in', document: true, hidden: false }]);
    expect(judge({ ...fresh, state: 'in TRANSIT', disposal: 'https://example.com/a' }, { states })).toMatchObject({ action: 'create' });
    expect(judge({ ...fresh, state: 'In transit' }, { states }).problems).toEqual([{ column: 'disposal', wrong: 'missing' }]);
    expect(judge({ ...fresh, state: 'Spare' }, { states }).problems).toEqual([{ column: 'state', wrong: 'unknown' }]);
    expect(judge({ name: 'PC-1', state: 'Spare' }, { states }).action).toBe('same');
    // The word of before: it was the same as disposal.
    expect(judge({ ...fresh, state: 'Liquidado' }).problems).toEqual([{ column: 'disposal', wrong: 'missing' }]);
  });

  it('does not add a device without what its kind requires, and does not hold back one that was already without it', () => {
    const asking = { ...template, fields: template.fields.map((entry) => (entry.field === 'form' || entry.field === 'model' ? { ...entry, required: true } : entry)) };
    expect(judge({ ...fresh, model: 'M1' }, { templates: [asking] }).problems).toEqual([{ column: 'form', wrong: 'missing' }]);
    const without = new Map([['PC-1', { id: 'id-1', kept: { ...kept, values: {} } }]]);
    expect(judge({ name: 'PC-1', place: 'Office 2' }, { templates: [asking], devices: without }).action).toBe('update');
  });

  it('asks a critical server how soon it is back, with what the company says of its category', () => {
    const server = { ...template, id: SERVER, name: 'Server', tools: ['depends'], fields: [...template.fields, { field: 'rto', from: 'each' }, { field: 'rpo', from: 'each' }] } as Known['templates'][number];
    const targets = { 1: { rto: 4, rpo: 1 }, 2: { rto: 8, rpo: null }, 3: { rto: null, rpo: null } };
    const one = (cells: Record<string, string>) => judgeRow({ line: 2, cells: { ...fresh, template: 'Server', ...cells } }, known({ templates: [template, server], targets }));
    expect(one({ category: '2' }).judged.problems).toEqual([{ column: 'rpo', wrong: 'missing' }]);
    expect(one({ category: 'none' }).judged.action).toBe('create');
    expect(one({ category: '1' }).ready?.input.values).toMatchObject({ rto: '4', rpo: '1' });
    expect(one({ category: '1', rto: '2' }).ready?.input.values).toMatchObject({ rto: '2', rpo: '1' });
    expect(one({ category: '1', rto: 'soon' }).judged.problems).toEqual([{ column: 'rto', wrong: 'invalid' }]);
  });

  it('reads what a device depends on by name', () => {
    const devices = new Map([['PC-1', { id: SUPPORT, kept }]]);
    const row = (dependsOn: string) => judgeRow({ line: 2, cells: { ...fresh, dependsOn } }, known({ devices }));
    expect(row('pc-1; PC-1').ready?.input.dependsOn).toEqual([SUPPORT]);
    expect(row('Ninguno').ready?.input.dependsOn).toEqual([]);
    expect(row('').ready?.input.dependsOn).toBeNull();
    expect(row('PC-1; PC-8').judged.problems).toEqual([{ column: 'dependsOn', wrong: 'unknown' }]);
    expect(row('PC-9').judged.problems).toEqual([{ column: 'dependsOn', wrong: 'invalid' }]);
    const back = { ...kept, name: 'PC-2', tag: '', dependsOn: [SUPPORT] };
    const [cell] = exportRow(back, 'Laptop', null, ['dependsOn'], 'en', new States(), () => 'PC-1');
    expect(cell).toBe('PC-1');
    expect(judge({ name: 'PC-2', dependsOn: cell! }, { devices: new Map([...devices, ['PC-2', { id: 'id-2', kept: back }]]) }).action).toBe('same');
  });

  it('finds the person by address or by name, and asks when two share it', () => {
    const personOf = (person: string, people = [ana]) => judgeRow({ line: 2, cells: { ...fresh, person } }, known({ people }));
    expect(personOf('ana lopez').ready!.input.person).toEqual({ id: ana.id });
    expect(personOf('Other name <ANA@example.com>').ready!.input.person).toEqual({ id: ana.id });
    expect(personOf('Luis Perez').ready!.input.person).toEqual({ name: 'Luis Perez', email: '' });
    expect(personOf('Ana Lopez', [ana, { ...ana, id: '00000000-0000-4000-8000-0000000000a2', email: 'other@example.com' }]).judged.problems).toEqual([{ column: 'person', wrong: 'ambiguous' }]);
  });

  it('does not give a new device a kind that was archived', () => {
    const archived = { templates: [{ ...template, archived: true }] };
    expect(judge(fresh, archived).problems).toEqual([{ column: 'template', wrong: 'unknown' }]);
    expect(judge({ name: 'PC-1', template: 'Laptop' }, archived).action).toBe('same');
  });
});

describe('a list where the name does not tell the devices apart', () => {
  const rows = [
    ...Array.from({ length: 300 }, (_, index) => ({ line: index + 2, cells: { name: 'MONITOR', template: 'Monitor', tag: `TR-${index}` } as Record<string, string> })),
    { line: 400, cells: { template: 'Monitor', tag: 'TR-900' } }, { line: 401, cells: { name: 'PC-1', tag: 'TR-901' } }, { line: 402, cells: { template: 'Monitor' } },
  ];

  it('proposes one from the kind and the Tag Ref, and leaves the good ones alone', () => {
    const { rows: named, proposed } = proposeNames(rows);
    expect(proposed.size).toBe(301);
    expect(named[0]!.cells.name).toBe('Monitor TR-0');
    expect(named.at(-3)!.cells.name).toBe('Monitor TR-900');
    expect(named.at(-2)!.cells.name).toBe('PC-1');
    expect(named.at(-1)!.cells.name).toBeUndefined();
    expect(repeated(named).size).toBe(0);
  });

  it('says which lines share a Tag Ref or a name', () => {
    expect([...repeated([{ line: 2, cells: { name: 'A', tag: 'T-1' } }, { line: 3, cells: { name: 'B', tag: 't-1' } }, { line: 4, cells: { name: 'c.example.com' } }, { line: 5, cells: { name: 'C' } }])]).toEqual([[2, 'tag'], [3, 'tag'], [4, 'name'], [5, 'name']]);
  });

  it('does not take a serial number for a Tag Ref', () => {
    expect(withoutFalseTag({ line: 2, cells: { tag: 'sn-1', serial: 'SN-1' } }).cells).toEqual({ serial: 'SN-1' });
    expect(withoutFalseTag({ line: 2, cells: { tag: 'TR-1', serial: 'SN-1' } }).cells).toEqual({ tag: 'TR-1', serial: 'SN-1' });
  });
});

it('reads the headings of either language and of other lists, and says which mean nothing', () => {
  const { columns, ignored } = readHead(['Asset Name', 'Service / Tag Ref', 'Manufacturer', headingOf('place', 'es', own), 'lamp TYPE', 'Colour', 'Hostname'], own);
  expect(Object.fromEntries(columns)).toEqual({ 'Asset Name': 'name', 'Service / Tag Ref': 'tag', Manufacturer: 'maker', [headingOf('place', 'es', own)]: 'place', 'lamp TYPE': 'lamp' });
  expect(ignored).toEqual(['Colour', 'Hostname']);
});

it.each(['en', 'es'] as const)('no two columns share a heading in %s', (language) => {
  const heads = columnsFor(own).map((column) => headingOf(column, language, own).toLowerCase());
  expect(new Set(heads).size).toBe(heads.length);
});

it('makes an example that holds no device until someone fills it in', async () => {
  const content = await exampleSheet({ language: 'es', kinds: ['Laptop', 'Monitor'], places: ['Office 1'], own, sees: false, states: new States() });
  expect(await readTable(content, 'example.xlsx')).toEqual([]);
});

it('splits the rows in requests the server takes', () => {
  const rows = Array.from({ length: 600 }, (_, line) => ({ line, cells: { name: `PC-${line}`, note: line < 300 ? 'x'.repeat(5000) : '' } }));
  const requests = inRequests(rows);
  expect(requests.flat()).toEqual(rows);
  for (const request of requests) { expect(request.length).toBeLessThanOrEqual(MAX_ROWS_AT_ONCE); expect(JSON.stringify(request).length).toBeLessThan(900_000); }
});

describe('the list', () => {
  const facts = (more: Partial<Facts> = {}, device: Partial<Kept> = {}): Facts => ({ device: { ...kept, state: 'active', ...device }, cells: { name: 'PC-1', person: 'Ana Lopez <ana@example.com>', ip: '192.0.2.1, 192.0.2.2' }, given: { serial: { value: 'SN-9', system: 'intune' } }, warranty: 'ok', missing: [], lacking: [], out: false, stillIn: [], recovery: quiet, ...more });
  const shown = (value: Facts, filter: Record<string, string>) => passes(value, filterSchema.parse(filter), '2026-12-29');

  it('is searched by name, person and address, and filtered by what was chosen', () => {
    for (const q of ['pc-', 'ANA@', '2.2', 'sn-9']) expect(shown(facts(), { q })).toBe(true);
    expect(shown(facts(), { q: 'other' })).toBe(false);
    expect(shown(facts(), { place: 'office 1', maker: 'MAKER', warranty: 'ok', template: LAPTOP, state: 'active' })).toBe(true);
    expect(shown(facts(), { place: 'Office 2' })).toBe(false);
    expect(shown(facts(), { missing: 'intune' })).toBe(false);
  });

  it('counts the age by the day, and a device without a date has none', () => {
    expect(shown(facts({}, { boughtOn: '2023-12-29' }), { age: '3' })).toBe(true);
    expect(shown(facts({}, { boughtOn: '2023-12-30' }), { age: '3' })).toBe(false);
    expect(shown(facts({}, { boughtOn: null }), { age: '3' })).toBe(false);
  });

  it('says a device needs something when a system, a datum or its warranty is short, and never one put away', () => {
    expect(needsSomething(facts())).toBe(false);
    for (const more of [{ missing: ['intune'] }, { lacking: ['use'] }, { warranty: 'soon' }] as Partial<Facts>[]) {
      expect(needsSomething(facts(more))).toBe(true);
      expect(needsSomething(facts({ ...more, out: true }))).toBe(false);
    }
    expect(needsSomething(facts({ warranty: 'over' }))).toBe(false);
    expect(needsSomething(facts({ out: true, stillIn: ['intune'] }))).toBe(true);
    expect(needsSomething(facts({ recovery: { ...quiet, by: ['SRV-1'] } }))).toBe(true);
  });

  it('asks only for the data of the standards of its template that nobody gives', () => {
    const asked = { frees: false };
    const plain = { norms: [], fields: [], tools: [] } as Parameters<typeof lackingIn>[0];
    expect(lackingIn({ ...plain, norms: ['pci'] }, { maker: 'M', place: 'O' }, { serial: { value: 'S', system: 'intune' } }, asked)).toEqual(['use', 'model']);
    expect(lackingIn(plain, {}, {}, asked)).toEqual([]);
    const server: typeof plain = { ...plain, tools: ['depends'], fields: [{ field: 'rto', from: 'each' }, { field: 'person', from: 'each', required: true }] };
    expect(lackingIn(server, { category: '1' }, {}, asked)).toEqual(['rto', 'person', 'dependsOn']);
    expect(lackingIn(server, { category: '1', rto: '4', dependsOn: 'none' }, {}, { frees: true })).toEqual([]);
    expect(lackingIn(server, { category: 'none', person: 'A' }, {}, asked)).toEqual([]);
  });
});
