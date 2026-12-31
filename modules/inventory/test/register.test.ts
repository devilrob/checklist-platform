import { describe, expect, it } from 'vitest';
import { consolidate } from '../src/consolidate.js';
import { issuesOf } from '../src/issues.js';
import { DEFAULT_EXPECTATIONS, DEFAULT_SETTINGS, type SourceKey, type SourceRecord } from '../src/model.js';
import { missingRequired, noteItems } from '../src/notes.js';
import { changesOf, deviceSchema, linkSchema, type Registered } from '../src/register.js';
import { rulesFrom, type TemplateKind } from '../src/templates.js';
import { todayIn, warrantyEnds, warrantyState } from '../src/warranty.js';

const NOW = Date.parse('2026-12-15T12:00:00Z');
const record = (name: string, more: Partial<SourceRecord> = {}): SourceRecord => ({ name, display: name, fqdn: '', os: '', osVersion: '', ips: [], lastSeen: '', user: '', type: '', model: '', manufacturer: '', serial: '', assetTag: '', ...more });
const device = (name: string, kind: TemplateKind, more: Partial<Registered> = {}): Registered => ({ id: `id-${name}`, key: name, name, rules: { kind, inReport: true, ...rulesFrom(DEFAULT_EXPECTATIONS, kind) }, icon: 'box', addressed: true, out: false, model: '', serial: '', ips: [], ...more });
const run = (inputs: { source: SourceKey; records: SourceRecord[] }[], register: Registered[]) => consolidate(inputs, DEFAULT_SETTINGS, NOW, register);

describe('the warranty', () => {
  it('ends the same day years later, and on the 28th when that day does not exist', () => {
    expect(warrantyEnds('2024-06-15', 3)).toBe('2027-06-15');
    expect(warrantyEnds('2024-02-29', 1)).toBe('2025-02-28');
    expect(warrantyEnds('2024-02-29', 4)).toBe('2028-02-29');
    expect([warrantyEnds(null, 3), warrantyEnds('2024-06-15', null)]).toEqual([null, null]);
  });

  it('is near its end only inside the notice asked for, and over the day after', () => {
    expect(warrantyState('2027-01-14', 30, '2026-12-15')).toBe('soon');
    expect(warrantyState('2027-01-15', 30, '2026-12-15')).toBe('ok');
    expect(warrantyState('2026-12-16', null, '2026-12-15')).toBe('ok');
    expect(warrantyState('2026-12-15', 30, '2026-12-15')).toBe('soon');
    expect(warrantyState('2026-12-14', null, '2026-12-15')).toBe('over');
    expect(warrantyState(null, 30, '2026-12-15')).toBe('none');
  });

  it('uses the day the company is in', () => {
    const moment = new Date('2026-12-31T23:30:00Z');
    expect([todayIn('Etc/GMT+12', moment), todayIn('Pacific/Kiritimati', moment)]).toEqual(['2026-12-31', '2027-01-01']);
  });
});

describe('what a registered device may carry', () => {
  const least = { name: 'TV-1', template: '7b0f1e1c-3c55-4c8e-9d57-0f6f3c1d2a10', place: 'Lobby', category: 'none' };
  it('asks for a name, a template, a place and a category, and nothing else', () => {
    expect(deviceSchema.parse(least)).toMatchObject({ state: 'active', tag: '', ips: [], boughtOn: null });
    for (const field of Object.keys(least)) expect(deviceSchema.safeParse({ ...least, [field]: undefined }).success).toBe(false);
    expect(deviceSchema.safeParse({ ...least, name: '...' }).success).toBe(false);
  });

  it('refuses a warranty without its purchase, a notice without a warranty, and an address that is not one', () => {
    const valid = (more: object) => deviceSchema.safeParse({ ...least, ...more }).success;
    expect(valid({ boughtOn: '2026-01-31', warrantyYears: 3, noticeDays: 60 })).toBe(true);
    expect([valid({ warrantyYears: 3 }), valid({ boughtOn: '2026-01-31', noticeDays: 30 }), valid({ boughtOn: '2026-02-30' }), valid({ boughtOn: '0026-01-31' }), valid({ ips: ['192.0.2.300'] })]).toEqual([false, false, false, false, false]);
    expect(deviceSchema.parse({ ...least, ips: ['192.0.2.1', '192.0.2.1'] }).ips).toEqual(['192.0.2.1']);
  });

  it('takes only web links, and none that carries a user or a password', () => {
    const ok = (value: string) => linkSchema.safeParse(value).success;
    expect(ok('https://files.example.com/disposal/42')).toBe(true);
    expect(['javascript:alert(1)', 'file:///c:/x', 'data:text/html,x', 'files.example.com/42', 'https://ana:secret@files.example.com/42', 'https://ana@files.example.com/42', ''].filter(ok)).toEqual([]);
  });

  it('says what a save changes, and nothing when it changes nothing', () => {
    const before = deviceSchema.parse(least);
    expect(changesOf(before, { ...before })).toEqual([]);
    expect(changesOf(before, { ...before, place: 'Gym', ips: ['192.0.2.1'] })).toEqual([{ field: 'place', from: 'Lobby', to: 'Gym' }, { field: 'ips', from: [], to: ['192.0.2.1'] }]);
  });
});

describe('the list made from the register', () => {
  const windows = { os: 'Windows 11 Pro', lastSeen: '2026-12-14T00:00:00Z' };

  it('lists a registered device nobody reports, and never asks Location Logic for it', () => {
    const [asset] = run([{ source: 'locationLogic', records: [record('OTHER', { type: 'Laptop' })] }], [device('LPT-1', 'laptop', { ips: ['192.0.2.7'], serial: 'SN1' })]);
    expect(asset).toMatchObject({ key: 'LPT-1', deviceId: 'id-LPT-1', unregistered: false, assetClass: 'endpoint', matrixKey: 'laptop', ip: '192.0.2.7', ipValidation: 'From register', serial: 'SN1', presence: {} });
    expect(asset!.expected).toEqual(['register', 'ad', 'manageEngine', 'mdr']);
    expect(run([{ source: 'locationLogic', records: [record('OTHER', { type: 'Laptop' })] }], [device('LPT-1', 'laptop')])).toHaveLength(1);
  });

  it('does not hold the report back for Location Logic, even when the company asks for that note, and does for Intune', () => {
    const everything: SourceKey[] = ['ad', 'manageEngine', 'intune', 'sophos'];
    const policy = { ...DEFAULT_SETTINGS.notes, required: [...DEFAULT_SETTINGS.notes.required, 'Missing Location Logic' as const] };
    const inputs = (sources: SourceKey[]) => sources.map((source) => ({ source, records: [record('LPT-1', { ...windows, ips: ['192.0.2.7'] })] }));
    const held = (assets: ReturnType<typeof run>) => missingRequired(noteItems(assets, new Map(), policy, NOW)).map((item) => item.problem);
    expect(held(consolidate(inputs(everything), DEFAULT_SETTINGS, NOW))).toEqual(['LL']);
    expect(held(run(inputs(everything), [device('LPT-1', 'laptop')]))).toEqual([]);
    const noIntune = [...inputs(['ad', 'manageEngine', 'sophos']), { source: 'intune' as const, records: [record('LPT-2', windows)] }];
    expect(held(run(noIntune, [device('LPT-1', 'laptop')]))).toContain('Intune');
  });

  it('keeps showing what only the systems know, marked as not registered', () => {
    const assets = run([{ source: 'ad', records: [record('SRV-9', { os: 'Windows Server 2022' })] }], [device('LPT-1', 'laptop')]);
    expect(assets.map((asset) => [asset.name, asset.unregistered, asset.deviceId])).toEqual([['SRV-9', true, null], ['LPT-1', false, 'id-LPT-1']]);
    // This application is the inventory now, in the place of Location Logic: one more system that a device can be missing from.
    expect(assets.map((asset) => [asset.missing.includes('register'), asset.missing.includes('locationLogic')])).toEqual([[true, false], [false, false]]);
    expect(noteItems(assets, new Map(), { ...DEFAULT_SETTINGS.notes, required: ['Missing Location Logic'] }, NOW).filter((item) => item.required).map((item) => [item.asset.name, item.issues.includes('Missing Registration')])).toEqual([['SRV-9', true]]);
  });

  it('leaves out a device out of service, also while a system still reports it', () => {
    expect(run([{ source: 'ad', records: [record('LPT-1', windows)] }], [device('LPT-1', 'laptop', { out: true })])).toEqual([]);
    expect(run([], [device('LPT-1', 'laptop', { state: 'in_repair' })])).toHaveLength(1);
  });

  it('believes the person about the kind and the name, and never takes the directory description for a person', () => {
    const [asset] = run([
      { source: 'ad', records: [record('SRV-1', { os: 'Windows Server 2022', user: 'Room 4 kiosk', display: 'srv-1' })] },
      { source: 'intune', records: [record('SRV-1', { user: 'Ana Lopez' })] },
    ], [device('SRV-1', 'pos', { name: 'Srv-1 Front' })]);
    expect(asset).toMatchObject({ name: 'Srv-1 Front', matrixKey: 'pos', subClass: 'pos', confidence: 1, evidence: 'register', user: 'Ana Lopez' });
  });

  it('expects nothing of equipment no system manages, and asks no note for it', () => {
    const assets = run([], [device('TV-1', 'peripheral'), device('FW-1', 'network')]);
    expect(assets.map((asset) => [asset.network, asset.expected])).toEqual([[true, ['register']], [true, ['register']]]);
    // A computer is one whatever Location Logic takes it for; the other equipment stays with the network.
    const both = consolidate([{ source: 'locationLogic', records: [record('PC-9', { type: 'Laptop' }), record('LPT-1', { type: 'Switch' }), record('TV-1', { type: 'Switch' })] }], DEFAULT_SETTINGS, NOW, [device('LPT-1', 'laptop'), device('TV-1', 'peripheral')], false);
    expect(Object.fromEntries(both.map((asset) => [asset.key, asset.network]))).toEqual({ 'PC-9': false, 'LPT-1': false, 'TV-1': true });
    expect(noteItems(assets, new Map(), DEFAULT_SETTINGS.notes, NOW)).toEqual([]);
  });

  it('misses every device that is not registered, whatever its kind and whatever the matrix says', () => {
    const inputs = [{ source: 'ad' as const, records: [record('XX-1'), record('SRV-9', { os: 'Windows Server 2022' }), record('PC-1', windows)] }];
    const none = Object.fromEntries(Object.entries(DEFAULT_SETTINGS.expectations).map(([key, row]) => [key, { ...row, locationLogic: false }])) as typeof DEFAULT_SETTINGS.expectations;
    const missing = consolidate(inputs, { ...DEFAULT_SETTINGS, expectations: none }, NOW, [], true).map((asset) => [asset.key, asset.missing.includes('register')]);
    expect(missing).toEqual([['PC-1', true], ['SRV-9', true], ['XX-1', true]]);
  });

  it('marks what was deleted here while a system still reports it, unless it is registered again', () => {
    const inputs = [{ source: 'intune' as const, records: [record('LPT-1', windows), record('LPT-2', windows)] }];
    const list = consolidate(inputs, DEFAULT_SETTINGS, NOW, [device('LPT-2', 'laptop')], true, new Map([['LPT-1', '2026-12-30T00:00:00.000Z'], ['LPT-2', '2026-12-30T00:00:00.000Z']]));
    expect(list.map((asset) => [asset.key, asset.deletedAt])).toEqual([['LPT-1', '2026-12-30T00:00:00.000Z'], ['LPT-2', null]]);
  });

  it('changes nothing while no register is given', () => {
    const [asset] = consolidate([{ source: 'ad', records: [record('LPT-1', { user: 'Room 4 kiosk' })] }], DEFAULT_SETTINGS, NOW);
    expect(asset).toMatchObject({ unregistered: false, deviceId: null, user: 'Room 4 kiosk' });
  });
});

describe('the address', () => {
  it('is missed only by what has one: a monitor registered here does not lack it', () => {
    const wrong = (addressed: boolean) => issuesOf(run([], [device('MON-1', 'peripheral', { addressed })])[0]!);
    expect(wrong(true)).toContain('noIp');
    expect(wrong(false)).not.toContain('noIp');
  });
});
