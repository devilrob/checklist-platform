import { describe, expect, it } from 'vitest';
import { consolidate, type SourceInput } from '../src/consolidate.js';
import { DEFAULT_EXPECTATIONS, DEFAULT_SETTINGS, type Expectations, EXPECTED_COLUMNS, MATRIX_KEYS, type SourceKey, type SourceRecord } from '../src/model.js';
import type { Registered } from '../src/register.js';
import {
  blankTemplate, type Definition, definitionSchema, factoryTemplates, fieldSchema, ICON_NAMES, judge, needsApproval, NORM_DATA, partsChanged, problemOf, type Rules, rulesFrom, suggestIcon, type System, type TemplateKind,
} from '../src/templates.js';
import { en, es } from '../src/web/template-texts.js';

const NOW = Date.parse('2026-12-15T12:00:00Z');
const record = (name: string, more: Partial<SourceRecord> = {}): SourceRecord => ({ name, display: name, fqdn: '', os: '', osVersion: '', ips: [], lastSeen: '', user: '', type: '', model: '', manufacturer: '', serial: '', assetTag: '', ...more });
const matrix = (seed: number): Expectations => {
  let state = seed;
  const flip = () => { state = (state * 1103515245 + 12345) % 2147483648; return state > 1073741824; };
  return Object.fromEntries(MATRIX_KEYS.map((key) => [key, Object.fromEntries(EXPECTED_COLUMNS.map((column) => [column, flip()]))])) as Expectations;
};

describe('the templates a company starts with', () => {
  /** What Location Logic calls each kind, and the systems it may run. */
  const KINDS: [string, TemplateKind, string[]][] = [
    ['Laptop', 'laptop', ['Windows 11 Pro', 'Ubuntu 24.04', '']], ['Desktop', 'workstation', ['Windows 10 Pro', 'macOS 15', '']], ['POS', 'pos', ['Windows 10 IoT', 'Linux', '']],
    ['Server', 'physical_server', ['Windows Server 2022', 'VMware ESXi 8', 'Red Hat Enterprise Linux 9', 'Synology NAS', '']], ['VM Server', 'virtual_server', ['Windows Server 2022', 'Ubuntu 24.04', '']],
    ['Ethernet Switch', 'network', ['']], ['Firewall', 'network', ['']], ['Wireless LAN Controller', 'network', ['']], ['PDU', 'ups_pdu', ['']], ['UPS', 'ups_pdu', ['']],
  ];
  const SYSTEM_SETS = Array.from({ length: 32 }, (_, bits) => (['ad', 'manageEngine', 'intune', 'sophos', 'defender'] as const).filter((_name, index) => bits & (1 << index)));

  it.each([['the factory one', DEFAULT_EXPECTATIONS], ...Array.from({ length: 24 }, (_, index) => [`number ${index + 1}`, matrix(index * 7919 + 3)] as [string, Expectations])])(
    'expect of every device what the matrix did, except Location Logic: %s', (_name, expectations) => {
      const settings = { ...DEFAULT_SETTINGS, expectations };
      for (const withIntune of [true, false]) {
        const inputs = new Map<SourceKey, SourceRecord[]>([['locationLogic', []], ...(withIntune ? [['intune', [record('ONLY-INTUNE')]] as [SourceKey, SourceRecord[]]] : [])]);
        const register: Registered[] = [];
        KINDS.forEach(([type, kind, systems], at) => systems.forEach((os, row) => SYSTEM_SETS.forEach((sources, set) => {
          for (const prefix of ['DEV', 'NAS']) {
            // Network equipment that a system also reports loses its type today, and is judged as unknown: the test below says what its template does.
            if (['network', 'ups_pdu'].includes(kind) && (prefix === 'NAS' || sources.length)) continue;
            const known = sources.filter((source) => withIntune || source !== 'intune');
            const name = `${prefix}-${at}-${row}-${set}`;
            inputs.get('locationLogic')!.push(record(name, { type, os }));
            for (const source of known) inputs.set(source, [...(inputs.get(source) ?? []), record(name, { os })]);
            register.push({ id: name, key: name, name, out: false, model: '', serial: '', ips: [], rules: { kind, inReport: true, ...rulesFrom(expectations, kind, type) } });
          }
        })));
        const list: SourceInput[] = [...inputs].map(([source, records]) => ({ source, records }));
        const before = new Map(consolidate(list, settings, NOW).map((asset) => [asset.key, asset]));
        // Without Location Logic to say it, the OS of a device no system reports is not known.
        const after = consolidate(list, settings, NOW, register).filter((asset) => asset.deviceId && (asset.os || !before.get(asset.key)!.os));
        expect(after.length).toBeGreaterThan(700);
        const wrong = after.filter((asset) => {
          const was = before.get(asset.key)!;
          const rest = (columns: string[]) => columns.filter((column) => column !== 'locationLogic' && column !== 'register').join();
          return rest(was.expected) !== rest(asset.expected) || rest(was.missing) !== rest(asset.missing);
        });
        expect(wrong.map((asset) => [asset.key, before.get(asset.key)!.expected, asset.expected])).toEqual([]);
      }
    },
  );

  it('ask of network equipment, once a system reports it, what its row of the matrix says', () => {
    const all = { locationLogic: true, ad: false, manageEngine: true, intune: true, mdr: false };
    const expectations = { ...DEFAULT_EXPECTATIONS, network: all, ups_pdu: all, esxi_appliance: { ...all, ad: true } };
    const asked = (kind: TemplateKind, type: string, present: System[]) => judge({ kind, inReport: true, ...rulesFrom(expectations, kind, type) }, { os: '', name: 'X-1' }, (system) => present.includes(system), true).missing;
    expect([asked('network', 'Ethernet Switch', []), asked('network', 'Ethernet Switch', ['ad'])]).toEqual([[], ['manageEngine']]);
    expect(asked('ups_pdu', 'PDU', ['manageEngine'])).toEqual(['ad']);
  });

  it('are 34, each one valid, whatever the matrix asks', () => {
    for (const expectations of [DEFAULT_EXPECTATIONS, matrix(3), matrix(91)]) {
      const list = factoryTemplates(expectations);
      expect(list).toHaveLength(34);
      expect(new Set(list.map((template) => template.name.toLowerCase())).size).toBe(34);
      for (const template of list) {
        expect(definitionSchema.parse(template), template.name).toEqual(template);
        expect(problemOf(template, new Set()), template.name).toBeNull();
      }
    }
  });

  it('never put a system in a server that the company does not ask for, and type what that system would give', () => {
    const server = factoryTemplates(DEFAULT_EXPECTATIONS).find((template) => template.name === 'Server')!;
    expect([server.systems, server.otherSystems]).toEqual([['ad'], []]);
    expect(server.fields.find((entry) => entry.field === 'cpu')).toEqual({ field: 'cpu', from: 'each' });
    const asked = factoryTemplates({ ...DEFAULT_EXPECTATIONS, physical_server: { ...DEFAULT_EXPECTATIONS.physical_server, manageEngine: true } }).find((template) => template.name === 'Server')!;
    expect(asked.fields.find((entry) => entry.field === 'cpu')).toEqual({ field: 'cpu', from: 'manageEngine' });
  });
});

it('a template cannot require what a system gives, nor lose what it requires when it is read again', () => {
  const server = factoryTemplates(DEFAULT_EXPECTATIONS).find((template) => template.name === 'Server')!;
  const requiring = (from: 'each' | 'ad') => ({ ...server, fields: server.fields.map((entry) => (entry.field === 'os' ? { field: 'os', from, required: true } : entry)) });
  expect(problemOf(requiring('ad'), new Set())).toEqual({ error: 'template_required_given', fields: ['os'] });
  expect(problemOf(requiring('each'), new Set())).toBeNull();
  expect(definitionSchema.parse(requiring('each')).fields.find((entry) => entry.field === 'os')).toEqual({ field: 'os', from: 'each', required: true });
});

it('only the servers say how soon they are back and what they depend on', () => {
  const list = factoryTemplates(DEFAULT_EXPECTATIONS);
  const with_ = (test: (template: (typeof list)[number]) => boolean) => list.filter(test).map((template) => template.name);
  expect(with_((template) => template.tools.includes('depends'))).toEqual(['Server', 'VM Server']);
  expect(with_((template) => template.fields.some((entry) => entry.field === 'rto'))).toEqual(['Server', 'VM Server']);
});

describe('what a template asks for', () => {
  const rules = (more: Partial<Rules>): Rules => ({ kind: 'peripheral', systems: [], otherSystems: null, mdrEither: false, whenKnown: false, inReport: true, ...more });
  const missing = (one: Rules, present: System[], os = '', intune = true) => judge(one, { os, name: 'X-1' }, (system) => present.includes(system), intune).missing;

  it('is a tick, also for a device that is not a computer and that nobody reports', () => {
    expect(missing(rules({ systems: ['intune'] }), [])).toEqual(['intune']);
    expect(missing(rules({ systems: ['intune'] }), ['intune'])).toEqual([]);
    expect(missing(rules({ systems: ['intune', 'manageEngine'], whenKnown: true }), [])).toEqual([]);
    expect(missing(rules({ systems: ['intune', 'manageEngine'], whenKnown: true }), ['intune'])).toEqual(['manageEngine']);
    expect(missing(rules({ systems: ['intune'] }), [], '', false)).toEqual([]);
  });

  it('is Intune for a computer only when it runs Windows 10 or 11', () => {
    const laptop = rules({ kind: 'laptop', systems: ['intune'] });
    expect([missing(laptop, [], 'Windows 11 Pro'), missing(laptop, [], 'macOS 15'), missing(laptop, [])]).toEqual([['intune'], [], []]);
  });

  it('is Sophos or Defender, or both, as the company says', () => {
    const both = rules({ systems: ['sophos', 'defender'] });
    expect([missing(both, ['sophos']), missing(both, ['sophos', 'defender'])]).toEqual([['mdr'], []]);
    expect([missing({ ...both, mdrEither: true }, ['defender']), missing({ ...both, mdrEither: true }, [])]).toEqual([[], ['mdr']]);
    expect(missing(rules({ systems: ['sophos'] }), ['defender'])).toEqual(['mdr']);
  });

  it('counts in the report unless it says no, and is listed either way', () => {
    const device = (name: string, inReport: boolean): Registered => ({ id: name, key: name, name, out: false, model: '', serial: '', ips: [], rules: rules({ inReport }) });
    expect(consolidate([], DEFAULT_SETTINGS, NOW, [device('TV-1', false), device('TV-2', true)]).map((asset) => [asset.name, asset.counted])).toEqual([['TV-1', false], ['TV-2', true]]);
  });
});

describe('changing a template', () => {
  const start = blankTemplate('Projector', 'projector');
  const problem = (changes: Partial<Definition>, own: string[] = []) => problemOf({ ...start, ...changes }, new Set(own));

  it('starts valid from a name and a picture, asks for no system and stays out of the report', () => {
    expect(problem({})).toBeNull();
    expect(start).toMatchObject({ systems: [], inReport: false, norms: ['iso'] });
  });

  it('keeps the data every device has and the data its standards ask for', () => {
    expect(problem({ fields: start.fields.filter((entry) => entry.field !== 'state') })).toEqual({ error: 'template_field_required', fields: ['state'] });
    expect(problem({ norms: ['iso', 'nis'] })).toEqual({ error: 'template_field_required', fields: ['use'] });
    expect(problem({ norms: ['nis'], fields: [...start.fields, { field: 'use', from: 'once' }] })).toBeNull();
    expect(NORM_DATA.pci).toEqual(expect.arrayContaining(['maker', 'model', 'serial', 'place']));
  });

  it('refuses data nobody knows, data twice, and a system that cannot give it or is not asked for', () => {
    const plus = (field: string, from: Definition['fields'][number]['from']) => ({ fields: [...start.fields, { field, from }] });
    expect(problem(plus('own-1', 'each'))!.error).toBe('template_field_unknown');
    expect(problem(plus('own-1', 'each'), ['own-1'])).toBeNull();
    expect(problem(plus('serial', 'each'))!.error).toBe('template_field_repeated');
    expect(problem(plus('cpu', 'manageEngine'))!.error).toBe('template_source_invalid');
    expect(problem({ ...plus('cpu', 'manageEngine'), systems: ['manageEngine'] })).toBeNull();
    expect(problem({ ...plus('cpu', 'intune'), systems: ['intune'] })!.error).toBe('template_source_invalid');
    // One address or serial number typed for many devices would be the same in all of them.
    expect(problem(plus('ip', 'once'))!.error).toBe('template_source_invalid');
  });

  it('does not offer Location Logic', () => {
    expect(definitionSchema.safeParse({ ...start, systems: ['locationLogic'] }).success).toBe(false);
    expect(definitionSchema.parse({ ...start, systems: ['defender', 'ad', 'ad'] }).systems).toEqual(['ad', 'defender']);
  });

  it('asks for another person when SOX is there, comes or goes', () => {
    const sox = { ...start, norms: ['iso', 'sox'] as Definition['norms'] };
    expect([needsApproval(start, start), needsApproval(start, sox), needsApproval(sox, start), needsApproval(sox, { ...sox, name: 'Other' })]).toEqual([false, true, true, true]);
    expect(partsChanged(start, { ...sox, name: 'Other' })).toEqual(['name', 'norms']);
  });

  it('takes options only for data to choose from, two or more and all different', () => {
    const ok = (field: object) => fieldSchema.safeParse({ name: 'Colour', ...field }).success;
    expect([ok({ type: 'text' }), ok({ type: 'choice', options: ['Red', 'Blue'] })]).toEqual([true, true]);
    expect([ok({ type: 'text', options: ['Red'] }), ok({ type: 'choice' }), ok({ type: 'choice', options: ['Red'] }), ok({ type: 'choice', options: ['Red', 'red'] })]).toEqual([false, false, false, false]);
  });
});

describe('the pictures', () => {
  it('are suggested from the name, in English and in Spanish', () => {
    const cases = { Projector: 'projector', 'Proyector de sala': 'projector', 'POS Printer': 'printer', 'In-Room Control': 'sliders', 'Wireless LAN Controller': 'wlc', 'Phone (IP)': 'deskphone', Cámara: 'camera', TV: 'tv', 'Network Rack': 'rack', Something: 'box', '': 'box' };
    expect(Object.fromEntries(Object.keys(cases).map((name) => [name, suggestIcon(name)]))).toEqual(cases);
  });

  it('each have a name a screen reader says, in both languages', () => {
    for (const texts of [en, es]) {
      expect(Object.keys(texts.icons).sort()).toEqual([...ICON_NAMES].sort());
      expect(new Set(Object.values(texts.icons)).size).toBe(ICON_NAMES.length);
    }
  });
});

it('a template that comes back from the database with its keys in another order has not changed', () => {
  const before = factoryTemplates(DEFAULT_EXPECTATIONS)[0]!;
  expect(partsChanged(before, { ...before, fields: before.fields.map(({ field, from }) => ({ from, field })) })).toEqual([]);
  expect(partsChanged(before, { ...before, fields: before.fields.slice(1) })).toEqual(['fields']);
});
