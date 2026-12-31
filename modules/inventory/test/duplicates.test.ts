import { describe, expect, it } from 'vitest';
import { consolidate } from '../src/consolidate.js';
import { everyDevice, matcher, numberOf, underTheirNames } from '../src/duplicates.js';
import { together } from '../src/duplicates-api.js';
import { DEFAULT_EXPECTATIONS, DEFAULT_SETTINGS, type SourceRecord } from '../src/model.js';
import { matchHost, respellings } from '../src/reconcile.js';
import type { Kept, Registered } from '../src/register.js';
import { type Judged, judgeRow, type Known } from '../src/sheet.js';
import { States } from '../src/states.js';
import { rulesFrom } from '../src/templates.js';

const record = (name: string, more: Partial<SourceRecord> = {}): SourceRecord => ({ name, display: name, fqdn: '', os: '', osVersion: '', ips: [], lastSeen: '', user: '', type: '', model: '', manufacturer: '', serial: '', assetTag: '', ...more });
const here = (key: string, serial = '', tag = '') => ({ id: `id-${key}`, key, name: key, serial, tag });
const found = (register: ReturnType<typeof here>[], records: SourceRecord[], one: { key: string; serials?: string[]; tags?: string[] }) =>
  matcher(everyDevice(register, [{ source: 'locationLogic', records }]))({ serials: [], tags: [], ...one }).map(({ other, reasons }) => [other.key, reasons.join('+')]);

describe('two names that may be one device', () => {
  it('finds it by its serial number or its Tag Ref, however they are written', () => {
    const records = [record('OLD-PC', { serial: 'abc-12345' }), record('BOX', { assetTag: 'TR 0042' }), record('FAR', { serial: 'ZZ99887' })];
    expect(found([], records, { key: 'LPT-77', serials: ['ABC12345'], tags: ['tr-0042'] })).toEqual([['OLD-PC', 'serial'], ['BOX', 'tag']]);
    expect(found([], records, { key: 'LPT-77' })).toEqual([]);
  });

  it('takes nothing for a number that is not one, is too short, or that many devices have', () => {
    expect(['To be filled by O.E.M.', 'Default string', 'N/A', '00000000', 'xxxx', '-', ''].map(numberOf)).toEqual(['', '', '', '', '', '', '']);
    expect(found([], [record('A-1', { serial: 'None' }), record('A-2', { serial: '12' })], { key: 'B-9', serials: ['None', '12'] })).toEqual([]);
    const cloned = Array.from({ length: 5 }, (_, index) => record(`VM-${index}`, { serial: 'CLONE-777' }));
    expect(found([], cloned, { key: 'B-9', serials: ['CLONE-777'] })).toEqual([]);
  });

  it('finds the serial number also where a list writes it as the tag', () => {
    expect(found([], [record('OLD-PC', { assetTag: 'SN-55555' })], { key: 'B-9', serials: ['SN-55555'] })).toEqual([['OLD-PC', 'serial']]);
    expect(found([], [record('OLD-PC', { serial: 'SN-55555', assetTag: 'SN-55555' })], { key: 'B-9', tags: ['SN-55555'] })).toEqual([['OLD-PC', 'serial']]);
  });

  it('finds almost the same name, but never another number, nor two serial numbers that differ', () => {
    const records = [record('SRV-DB1'), record('SRV-DB2'), record('PC-07'), record('OFFICE-LPT-15', { serial: 'SERIAL-A1' })];
    expect(found([], records, { key: 'SRVDB1' })).toEqual([['SRV-DB1', 'name']]);
    expect(found([], records, { key: 'PC7' })).toEqual([['PC-07', 'name']]);
    expect(found([], records, { key: 'SRV-DB3' })).toEqual([]);
    expect(found([], records, { key: 'OFFICE-LPT15', serials: ['SERIAL-B2'] })).toEqual([]);
    expect(found([], records, { key: 'OFFICE-LPT15', serials: ['SERIAL-A1'] })).toEqual([['OFFICE-LPT-15', 'serial+name']]);
    expect(found([], [record('PC-12')], { key: 'PC-1-2' })).toEqual([]);
  });

  it('knows a registered device also by what the systems say of it, and never matches one with itself', () => {
    expect(found([here('NEW-PC')], [record('NEW-PC', { serial: 'SN-90909' })], { key: 'OLD-PC', serials: ['SN-90909'] })).toEqual([['NEW-PC', 'serial']]);
    expect(found([here('NEW-PC', 'SN-90909')], [], { key: 'NEW-PC', serials: ['SN-90909'] })).toEqual([]);
  });
});

describe('a device with another name', () => {
  const names = new Map([['OLD-PC', 'NEW-PC']]);
  const device: Registered = { id: 'x', key: 'NEW-PC', name: 'NEW-PC', names: ['OLD-PC'], rules: { kind: 'laptop', inReport: true, ...rulesFrom(DEFAULT_EXPECTATIONS, 'laptop') }, icon: 'laptop', addressed: true, out: false, model: '', serial: '', ips: [], person: '' };

  it('is one in the list, with what each system says under either name', () => {
    const inputs = [{ source: 'locationLogic' as const, records: underTheirNames([record('OLD-PC', { model: 'Model 1' })], names) }, { source: 'intune' as const, records: [record('NEW-PC')] }];
    const list = consolidate(inputs, DEFAULT_SETTINGS, Date.now(), [device], false);
    expect(list.map((asset) => [asset.key, Object.keys(asset.presence).sort(), asset.model])).toEqual([['NEW-PC', ['intune', 'locationLogic'], 'Model 1']]);
  });

  it('keeps what a system says under the name it is registered with when it has both', () => {
    expect(underTheirNames([record('OLD-PC', { model: 'old' }), record('NEW-PC', { model: 'new' })], names).map((row) => [row.name, row.model])).toEqual([['NEW-PC', 'new']]);
  });

  it('is found by the scans under both', () => {
    const assets = [{ key: 'NEW-PC', ip: '10.0.0.1', names: ['OLD-PC'] }];
    expect(matchHost(assets)('10.9.9.9', 'old-pc.example.com')).toEqual({ key: 'NEW-PC', method: 'name' });
    expect(respellings(assets)('OLD-PC')).toBe('NEW-PC');
  });
});

describe('two registrations that become one', () => {
  const kept = (more: Partial<Kept>): Kept => ({ name: 'A', template: 't', tag: '', serial: '', maker: '', model: '', state: 'active', place: 'Office', owner: '', category: '2', boughtOn: null, warrantyYears: null, noticeDays: null, ips: [], note: '', person: null, partOf: null, dependsOn: null, values: {}, ...more });
  const ids = { stays: 'a', goes: 'b' };

  it('keeps what the one that stays says, and fills in the rest', () => {
    const one = together(kept({ serial: 'S1', note: 'One', values: { os: 'X' } }), kept({ name: 'B', serial: 'S2', tag: 'T2', boughtOn: '2026-01-01', warrantyYears: 3, note: 'Two', person: 'p', ips: ['10.0.0.2'], values: { os: 'Y', use: 'Sales' } }), ids, new States());
    expect(one).toMatchObject({ name: 'A', serial: 'S1', tag: 'T2', boughtOn: '2026-01-01', warrantyYears: 3, note: 'One\nTwo', person: 'p', ips: ['10.0.0.2'], values: { os: 'X', use: 'Sales' } });
  });

  it('does not mix two purchases, depend on itself, or give a spare one to a person', () => {
    const one = together(kept({ state: 'spare', boughtOn: '2025-01-01', dependsOn: ['b', 'c'], partOf: 'b' }), kept({ boughtOn: '2026-01-01', warrantyYears: 3, person: 'p' }), ids, new States());
    expect(one).toMatchObject({ boughtOn: '2025-01-01', warrantyYears: null, dependsOn: ['c'], partOf: null, person: null });
  });
});

describe('a row of a sheet', () => {
  const known: Known = { templates: [], devices: new Map([['NEW-PC', { id: 'x', kept: {} as Kept }]]), names: new Map([['OLD-PC', 'NEW-PC']]), tags: new Map(), people: [], own: new Map(), today: '2026-12-31', alike: () => [{ name: 'SEEN' }] as Judged['alike'] & object };

  it('under another name of a registered device changes nothing', () => {
    expect(judgeRow({ line: 2, cells: { name: 'old-pc', serial: 'OTHER' } }, known).judged).toMatchObject({ action: 'same', problems: [] });
  });

  it('says which ones it may be, unless it is registered', () => {
    expect(judgeRow({ line: 2, cells: { name: 'THIRD' } }, known).judged.alike).toEqual([{ name: 'SEEN' }]);
  });
});
