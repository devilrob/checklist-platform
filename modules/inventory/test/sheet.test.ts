import { describe, expect, it } from 'vitest';
import { filterSchema, lackingIn, needsSomething, passes, type Facts } from '../src/device-list.js';
import { exampleSheet, exportSheet, toCsv } from '../src/device-sheets.js';
import type { Kept } from '../src/register.js';
import { readTable } from '../src/readers.js';
import { columnsFor, exportRow, headingOf, inRequests, judgeRow, type Known, type Language, MAX_ROWS_AT_ONCE, proposeNames, readHead, repeated, rowsFrom, withoutFalseTag } from '../src/sheet.js';
import type { FieldInput } from '../src/templates.js';

const own = new Map<string, FieldInput>([['lamp', { name: 'Lamp type', type: 'choice', options: ['LED', 'Laser'], personal: false }]]);
const LAPTOP = '00000000-0000-4000-8000-000000000001';
const template = { id: LAPTOP, name: 'Laptop', icon: 'laptop', systems: [], norms: ['pci'], archived: false, fields: ['place', 'state', 'category', 'tag', 'serial', 'maker', 'model', 'person', 'use', 'form', 'cost', 'lamp'].map((field) => ({ field, from: 'each' })) } as unknown as Known['templates'][number];
const ana = { id: '00000000-0000-4000-8000-0000000000a1', name: 'Ana Lopez', email: 'ana@example.com' };
const kept: Kept = {
  name: 'PC-1', template: LAPTOP, tag: 'TR-001', serial: '=1+1', maker: 'Maker', model: 'M1', state: 'spare', place: 'Office 1', owner: '-Area', category: '2', boughtOn: '2025-01-31', warrantyYears: 3, noticeDays: 60, ips: ['192.0.2.1', '192.0.2.2'], note: 'One\nTwo, "three"',
  person: null, partOf: null, values: { use: '@home', form: 'tower', cost: '-12,50', lamp: 'LED' },
};
const known = (more: Partial<Known> = {}): Known => ({ templates: [template], devices: new Map([['PC-1', { id: 'id-1', kept }]]), tags: new Map([['tr-001', 'PC-1']]), people: [ana], own, today: '2026-12-29', ...more });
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
    const all = known({ devices: new Map([['PC-1', { id: 'id-1', kept }], ['PC-2', { id: 'id-2', kept: { ...person, name: 'PC-2', tag: '0002' } }]]), tags: new Map([['tr-001', 'PC-1'], ['0002', 'PC-2']]) });
    expect(rowsFrom(table, found).map((row) => judgeRow(row, all).judged).map(({ name, action, problems, changes }) => ({ name, action, problems, changes }))).toEqual(['PC-1', 'PC-2'].map((name) => ({ name, action: 'same', problems: [], changes: [] })));
  });

  it('has nothing that could run as a formula', () => {
    expect(toCsv(['Name'], [['=1+1'], ['-2'], ['@x']]).toString()).toContain(`"'=1+1"\r\n"'-2"\r\n"'@x"`);
  });
});

describe('what a row would do', () => {
  it('never erases with an empty cell, and says which columns change', () => {
    expect(judge({ name: 'pc-1' })).toMatchObject({ action: 'same', problems: [] });
    const { judged, ready, id } = judgeRow({ line: 2, cells: { name: 'PC-1', place: 'Office 2', use: 'Store' } }, known());
    expect(judged).toMatchObject({ action: 'update' });
    expect([...judged.changes].sort()).toEqual(['place', 'use']);
    expect(id).toBe('id-1');
    expect(ready!.input).toMatchObject({ tag: 'TR-001', serial: '=1+1', place: 'Office 2', values: { use: 'Store' } });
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
  const content = await exampleSheet({ language: 'es', kinds: ['Laptop', 'Monitor'], places: ['Office 1'], own, sees: false });
  expect(await readTable(content, 'example.xlsx')).toEqual([]);
});

it('splits the rows in requests the server takes', () => {
  const rows = Array.from({ length: 600 }, (_, line) => ({ line, cells: { name: `PC-${line}`, note: line < 300 ? 'x'.repeat(5000) : '' } }));
  const requests = inRequests(rows);
  expect(requests.flat()).toEqual(rows);
  for (const request of requests) { expect(request.length).toBeLessThanOrEqual(MAX_ROWS_AT_ONCE); expect(JSON.stringify(request).length).toBeLessThan(900_000); }
});

describe('the list', () => {
  const facts = (more: Partial<Facts> = {}, device: Partial<Kept> = {}): Facts => ({ device: { ...kept, state: 'active', ...device }, cells: { name: 'PC-1', person: 'Ana Lopez <ana@example.com>', ip: '192.0.2.1, 192.0.2.2' }, warranty: 'ok', missing: [], lacking: [], ...more });
  const shown = (value: Facts, filter: Record<string, string>) => passes(value, filterSchema.parse(filter), '2026-12-29');

  it('is searched by name, person and address, and filtered by what was chosen', () => {
    for (const q of ['pc-', 'ANA@', '2.2']) expect(shown(facts(), { q })).toBe(true);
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
      expect(needsSomething(facts(more, { state: 'donated' }))).toBe(false);
    }
    expect(needsSomething(facts({ warranty: 'over' }))).toBe(false);
  });

  it('asks only for the data of the standards of its template that nobody gives', () => {
    expect(lackingIn({ norms: ['pci'] }, { maker: 'M', place: 'O' }, { serial: { value: 'S', system: 'intune' } })).toEqual(['use', 'model']);
    expect(lackingIn({ norms: [] }, {}, {})).toEqual([]);
  });
});
