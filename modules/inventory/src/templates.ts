import { z } from 'zod';
import { adRowOf, isWindowsClient, matrixKeyOf } from './classify.js';
import { type Expectations, type ExpectedColumn, EXPECTED_COLUMNS, type MatrixKey, type SourceKey } from './model.js';
import { CLASS_OF } from './register.js';

/** A template says, for a kind of device: the systems it must be in, the data it carries and who gives each, and what it must comply with. Pure. */

/** Location Logic is not one of them: a device registered here is not asked to be there. */
export const SYSTEMS = ['ad', 'intune', 'manageEngine', 'sophos', 'defender'] as const satisfies readonly SourceKey[];
export type System = (typeof SYSTEMS)[number];

/** Pictures a person tells apart, with the words, in both languages, that suggest each from the name of the template. */
export const ICONS = {
  laptop: 'laptop portátil notebook', desktop: 'desktop escritorio computadora', tablet: 'tablet ipad', phone: 'celular móvil smartphone', server: 'server servidor', vm: 'virtual vm', rack: 'rack gabinete', pdu: 'pdu regleta', ups: 'ups batería',
  drive: 'almacenamiento storage nas disco', switch: 'switch', firewall: 'firewall cortafuegos', ap: 'access point wifi wireless', wlc: 'controller controlador', deskphone: 'phone teléfono', voip: 'gateway voip voz', register: 'pos caja', postablet: 'postablet',
  card: 'cc tarjeta terminal datáfono', tv: 'television televisor tv', workstation: 'monitor pantalla', sign: 'sign cartel signage', cast: 'chromecast', speaker: 'audio bocina speaker sonido', projector: 'projector proyector', encoder: 'encoder decoder',
  sliders: 'control', reader: 'reader lector', camera: 'camera cámara cctv', lock: 'lock cerradura', clock: 'clock reloj timeclock', printer: 'printer impresora', receipt: 'recibos receipt', dock: 'dock docking', chip: 'iot sensor', fridge: 'minibar nevera fridge',
  gym: 'gym gimnasio', car: 'vehículo carro car vehicle', box: '',
} as const;
export type DeviceIcon = keyof typeof ICONS;
export const ICON_NAMES = Object.keys(ICONS) as [DeviceIcon, ...DeviceIcon[]];

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
/** The picture one of whose words begins like a word of the name; a box when none does. The last word that fits decides: in "POS Printer" the thing is the printer. */
export function suggestIcon(name: string): DeviceIcon {
  const words = plain(name).split(/[^\p{L}\p{N}]+/u).filter((word) => word.length > 1);
  const search = (fits: (own: string) => boolean) => ICON_NAMES.find((icon) => plain(ICONS[icon]).split(' ').some((own) => own && fits(own)));
  for (const word of words.reverse()) {
    const found = search((own) => own === word) ?? search((own) => (word.length > 2 && own.startsWith(word)) || (own.length > 2 && word.startsWith(own)));
    if (found) return found;
  }
  return 'box';
}

/** The data every company may use, with the systems that can give it. The rest a company makes for itself. */
export const DATA = {
  tag: {}, serial: { from: ['intune', 'manageEngine'] }, maker: { from: ['intune', 'manageEngine'] }, model: { from: ['manageEngine', 'intune'] }, place: {}, state: {}, category: {}, owner: {}, use: {},
  person: { from: ['intune'], personal: true }, boughtOn: {}, warranty: { from: ['manageEngine'] }, supplier: {}, order: {}, cost: {},
  os: { from: ['intune', 'manageEngine', 'ad', 'sophos', 'defender'] }, osVersion: { from: ['intune', 'manageEngine', 'defender'] }, cpu: { from: ['manageEngine'] }, ram: { from: ['manageEngine', 'intune'] }, disk: { from: ['manageEngine', 'intune'] },
  firmware: {}, rto: {}, rpo: {}, ip: { from: ['manageEngine', 'sophos', 'defender'] }, mac: { from: ['manageEngine', 'intune'] }, port: {}, form: {}, database: {}, backup: {}, host: {}, rackUnits: {}, battery: {}, license: {}, extension: {}, terminal: {},
} as const satisfies Record<string, { from?: readonly System[]; personal?: true }>;
export type Datum = keyof typeof DATA;
export const DATA_NAMES = Object.keys(DATA) as Datum[];
/** Which systems can give a datum; none for one a company made. */
export const giversOf = (field: string): readonly System[] => (DATA as Record<string, { from?: readonly System[] }>)[field]?.from ?? [];

/** These are of one device only: writing them once for many would repeat them. */
export const ONE_EACH: Datum[] = ['tag', 'serial', 'ip', 'mac'];
/** No device is kept without these, so no template can drop them. */
export const ALWAYS: Datum[] = ['place', 'state', 'category'];

export const TOOLS = ['links', 'depends', 'ips', 'documents', 'credentials', 'note'] as const;
export const NORMS = ['iso', 'nis', 'pci', 'sox', 'pii'] as const;
export type Norm = (typeof NORMS)[number];
/** The data each standard asks to be kept of a device. */
export const NORM_DATA: Record<Norm, Datum[]> = { iso: ['owner', 'category'], nis: ['use'], pci: ['use', 'maker', 'model', 'serial', 'place'], sox: [], pii: [] };

export const FIELD_TYPES = ['text', 'number', 'date', 'choice'] as const;
export const fieldSchema = z.object({
  name: z.string().trim().min(1).max(100),
  type: z.enum(FIELD_TYPES),
  options: z.array(z.string().trim().min(1).max(100)).max(100).default([]),
  /** About a person: seen only by who may see people. */
  personal: z.boolean().default(false),
}).refine((field) => (field.type === 'choice' ? new Set(field.options.map(plain)).size === field.options.length && field.options.length > 1 : field.options.length === 0), { path: ['options'], message: 'options_invalid' });
export type FieldInput = z.infer<typeof fieldSchema>;
export interface OwnField extends FieldInput { id: string; inUse: number }

/** What a template can count as. "Unknown" is for what nobody has said. */
export const TEMPLATE_KINDS = ['laptop', 'workstation', 'pos', 'physical_server', 'virtual_server', 'esxi_appliance', 'network', 'ups_pdu', 'peripheral'] as const satisfies readonly MatrixKey[];
export type TemplateKind = (typeof TEMPLATE_KINDS)[number];
/** The kinds as a person looks for them. */
export const FAMILIES = { computers: ['laptop', 'workstation', 'pos'], servers: ['physical_server', 'virtual_server', 'esxi_appliance'], network: ['network', 'ups_pdu'], others: ['peripheral'] } as const satisfies Record<string, readonly TemplateKind[]>;
export type Family = keyof typeof FAMILIES;
export const FAMILY_NAMES = Object.keys(FAMILIES) as Family[];

const systems = z.array(z.enum(SYSTEMS)).max(SYSTEMS.length).transform((list) => SYSTEMS.filter((system) => list.includes(system)));
export const definitionSchema = z.object({
  name: z.string().trim().min(1).max(100),
  icon: z.enum(ICON_NAMES),
  /** What it counts as for the report, the scans and the rules that depend on the OS. */
  kind: z.enum(TEMPLATE_KINDS),
  /** Counts in the monthly report, in its notes and in the coverage of the scans. */
  inReport: z.boolean(),
  systems,
  /** The systems a computer or server of this kind must be in when it runs Linux, Unix or ESXi, or is an appliance; null: the same. */
  otherSystems: systems.nullable(),
  /** Sophos or Defender: either is enough. */
  mdrEither: z.boolean(),
  /** Nothing is asked of a device until one of the systems reports it. */
  whenKnown: z.boolean(),
  /** What it carries: typed for each device, typed once for all the ones added together, or given by a system. */
  fields: z.array(z.object({ field: z.string().min(1).max(100), from: z.enum(['each', 'once', ...SYSTEMS]), /** No device is registered without it. Only what a person writes: a new device is not in the systems yet. */ required: z.boolean().optional() })).max(100),
  tools: z.array(z.enum(TOOLS)).transform((list) => TOOLS.filter((tool) => list.includes(tool))),
  norms: z.array(z.enum(NORMS)).transform((list) => NORMS.filter((norm) => list.includes(norm))),
});
export type Definition = z.infer<typeof definitionSchema>;

/** Why a template cannot be saved, or null. */
export function problemOf(definition: Definition, own: ReadonlySet<string>): { error: string; fields: string[] } | null {
  const names = definition.fields.map((entry) => entry.field);
  const unknown = names.filter((name) => !(name in DATA) && !own.has(name));
  if (unknown.length) return { error: 'template_field_unknown', fields: unknown };
  const repeated = names.filter((name, index) => names.indexOf(name) !== index);
  if (repeated.length) return { error: 'template_field_repeated', fields: repeated };
  const lacking = [...new Set([...ALWAYS, ...definition.norms.flatMap((norm) => NORM_DATA[norm])])].filter((name) => !names.includes(name));
  if (lacking.length) return { error: 'template_field_required', fields: lacking };
  const given = definition.fields.filter(({ from, required }) => required && from !== 'each' && from !== 'once');
  if (given.length) return { error: 'template_required_given', fields: given.map((entry) => entry.field) };
  const wrong = definition.fields.filter(({ field, from }) => (from === 'once' ? (ONE_EACH as string[]).includes(field) : from !== 'each' && !(giversOf(field).includes(from) && definition.systems.includes(from))));
  return wrong.length ? { error: 'template_source_invalid', fields: wrong.map((entry) => entry.field) } : null;
}

export const PARTS = ['name', 'icon', 'kind', 'inReport', 'systems', 'otherSystems', 'mdrEither', 'whenKnown', 'fields', 'tools', 'norms'] as const satisfies readonly (keyof Definition)[];
export type Part = (typeof PARTS)[number];
export const partsChanged = (before: Definition, after: Definition): Part[] => PARTS.filter((part) => written(before, part) !== written(after, part));
/** The database gives back the keys of an object in an order of its own. */
const written = (definition: Definition, part: Part) => JSON.stringify(part === 'fields' ? definition.fields.map(({ field, from, required }) => [field, from, required ?? false]) : definition[part]);

/** SOX asks that who changes a control is not who approves it; taking SOX away is such a change too. */
export const needsApproval = (before: Definition, after: Definition): boolean => before.norms.includes('sox') || after.norms.includes('sox');

export interface TemplateView extends Definition {
  id: string;
  archived: boolean;
  /** Devices that use it, out of service included. */
  inUse: number;
  version: number;
  updatedBy: string;
  updatedAt: string;
  /** A change that waits for someone else's yes; the rest of the template is what applies meanwhile. */
  pending: { by: string; at: string; parts: Part[]; definition: Definition } | null;
}
export interface TemplatesAnswer { templates: TemplateView[]; fields: OwnField[] }

/** What of a template decides where a device must be. */
export type Rules = Pick<Definition, 'kind' | 'systems' | 'otherSystems' | 'mdrEither' | 'whenKnown' | 'inReport'>;
const COLUMN: Record<System, ExpectedColumn> = { ad: 'ad', intune: 'intune', manageEngine: 'manageEngine', sophos: 'mdr', defender: 'mdr' };
export const isComputer = (kind: MatrixKey): boolean => ['endpoint', 'server'].includes(CLASS_OF[kind].assetClass);

/**
 * Where a device must be and where it lacks. For a computer or a server the system it runs still counts, as it did in the matrix: another list
 * for Linux, ESXi and appliances, and Intune only for Windows 10 and 11. For the rest, a tick is a tick.
 */
export function judge(rules: Rules, device: { os: string; name: string }, present: (system: System) => boolean, intuneLoaded: boolean): { expected: ExpectedColumn[]; missing: ExpectedColumn[] } {
  if (rules.whenKnown && !SYSTEMS.some(present)) return { expected: [], missing: [] };
  const computer = isComputer(rules.kind);
  const other = rules.otherSystems ?? rules.systems;
  // The directory is also not asked for a device whose name says appliance; the other systems go by the OS alone.
  const byName = computer && adRowOf(rules.kind, { type: '', ...device }) === 'esxi_appliance';
  const byOs = computer && matrixKeyOf('server', '', device.os) === 'esxi_appliance';
  const asked = SYSTEMS.filter((system) => {
    if (!((system === 'ad' ? byName : byOs) ? other : rules.systems).includes(system)) return false;
    return system !== 'intune' || (intuneLoaded && (!computer || isWindowsClient(device.os)));
  });
  const lacks = (column: ExpectedColumn) => {
    const wanted = asked.filter((system) => COLUMN[system] === column);
    return column === 'mdr' && rules.mdrEither ? !wanted.some(present) : !wanted.every(present);
  };
  const expected = EXPECTED_COLUMNS.filter((column) => asked.some((system) => COLUMN[system] === column));
  return { expected, missing: expected.filter(lacks) };
}

type Seed = [name: string, icon: DeviceIcon, kind: TemplateKind, inReport: boolean, more?: { fields?: Partial<Record<Datum, 'each' | 'once' | System | null>>; norms?: Norm[]; tools?: Definition['tools'] }];
const PC = { person: 'each', os: 'intune', serial: 'intune', maker: null, model: 'manageEngine', cpu: 'manageEngine', ram: 'manageEngine', disk: 'manageEngine', firmware: 'each' } as const;
const SERVER = { database: 'each', backup: 'each', os: 'manageEngine', ip: 'manageEngine', cpu: 'manageEngine', ram: 'manageEngine', disk: 'manageEngine', serial: null, maker: null, model: null, use: 'once', category: 'each', rto: 'each', rpo: 'each' } as const;
const NET = { ip: 'each', mac: 'each', firmware: 'each' } as const;
const USED = { ...NET, use: 'once' } as const;
const SMALL: Definition['tools'] = ['links', 'documents', 'note'];
const USUAL = TOOLS.filter((tool) => tool !== 'depends');
/** Every kind carries these; `null` in a seed takes one away. */
const COMMON = { tag: 'each', place: 'each', state: 'each', serial: 'each', maker: 'once', model: 'once', owner: 'once', category: 'once', boughtOn: 'once', warranty: 'once' } as const;

const SEEDS: Seed[] = [
  ['Laptop', 'laptop', 'laptop', true, { fields: PC, norms: ['iso', 'pii'] }],
  ['Desktop', 'desktop', 'workstation', true, { fields: PC, norms: ['iso', 'pii'] }],
  ['iPad', 'tablet', 'peripheral', false, { fields: { person: 'each', os: 'intune', serial: 'intune', maker: null, model: 'intune', mac: 'intune' }, norms: ['iso', 'pii'] }],
  ['Server', 'server', 'physical_server', true, { fields: { form: 'each', ...SERVER }, tools: [...TOOLS], norms: ['iso', 'nis', 'sox'] }],
  ['VM Server', 'vm', 'virtual_server', true, { fields: { host: 'each', ...SERVER, tag: null, boughtOn: null, warranty: null }, tools: [...TOOLS], norms: ['iso', 'nis', 'sox'] }],
  ['Network Rack', 'rack', 'peripheral', false, { fields: { rackUnits: 'each', serial: null } }],
  ['PDU', 'pdu', 'ups_pdu', true, { fields: NET }],
  ['UPS', 'ups', 'ups_pdu', true, { fields: { ...NET, battery: 'each' } }],
  ['Ethernet Switch', 'switch', 'network', true, { fields: { ip: 'each', firmware: 'each', use: 'once' }, norms: ['iso', 'nis'] }],
  ['Firewall', 'firewall', 'network', true, { fields: { ...USED, license: 'once' }, norms: ['iso', 'nis'] }],
  ['Wireless Access Point', 'ap', 'network', true, { fields: NET }],
  ['Wireless LAN Controller', 'wlc', 'network', true, { fields: USED, norms: ['iso', 'nis'] }],
  ['Phone (IP)', 'deskphone', 'peripheral', false, { fields: { extension: 'each', ip: 'each', mac: 'each' } }],
  ['VoIP Gateway', 'voip', 'peripheral', false, { fields: USED, norms: ['iso', 'nis'] }],
  ['POS Windows', 'register', 'pos', true, { fields: { os: 'manageEngine', ip: 'manageEngine', serial: 'manageEngine', maker: 'manageEngine', model: 'manageEngine', use: 'once' }, norms: ['iso', 'pci'] }],
  ['POS Tablet', 'postablet', 'pos', true, { fields: { os: 'each', use: 'once' }, norms: ['iso', 'pci'] }],
  ['POS Printer', 'receipt', 'pos', true, { fields: { ip: 'each' } }],
  ['CC Machine', 'card', 'peripheral', false, { fields: { terminal: 'each', use: 'once' }, norms: ['iso', 'pci'] }],
  ['Television', 'tv', 'peripheral', false, { fields: { ip: 'each' } }],
  ['Monitor', 'workstation', 'peripheral', false, { tools: SMALL }],
  ['Digital Sign', 'sign', 'peripheral', false, { fields: { ip: 'each' } }],
  ['Chromecast', 'cast', 'peripheral', false, { fields: { mac: 'each' } }],
  ['Audio & Visual', 'speaker', 'peripheral', false],
  ['Encoders and Decoders', 'encoder', 'peripheral', false, { fields: { ip: 'each' } }],
  ['In-Room Control', 'sliders', 'peripheral', false, { fields: { ip: 'each' } }],
  ['Access Control Card Reader', 'reader', 'peripheral', false, { fields: { ip: 'each' } }],
  ['CCTV Camera (IP)', 'camera', 'peripheral', false, { fields: NET }],
  ['Door Lock', 'lock', 'peripheral', false, { fields: { firmware: 'each', battery: 'each' } }],
  ['Timeclock', 'clock', 'peripheral', false, { fields: { ip: 'each' } }],
  ['Printer', 'printer', 'peripheral', false, { fields: { ip: 'each', mac: 'each' } }],
  ['Docking station', 'dock', 'peripheral', false, { tools: SMALL }],
  ['IoT', 'chip', 'peripheral', false, { fields: NET }],
  ['Minibar', 'fridge', 'peripheral', false],
  ['GYM Equipment', 'gym', 'peripheral', false],
];

const inRow = (row: Expectations[MatrixKey]): System[] => SYSTEMS.filter((system) => row[COLUMN[system]]);
/**
 * What the matrix of a company asks of a kind of device, as a template says it: nobody is asked for more, or for less, than the day before.
 * `type` is what Location Logic calls it: "Wireless LAN Controller" and "PDU" are asked for in the directory only as an appliance is.
 */
export function rulesFrom(expectations: Expectations, kind: TemplateKind, type = ''): Omit<Rules, 'kind' | 'inReport'> {
  const appliance = adRowOf(kind, { type, os: '', name: '' });
  if (!isComputer(kind)) {
    // Intune was only ever asked of Windows 10 and 11, and nothing of equipment that no system reports.
    const asked = inRow({ ...expectations[kind], ad: expectations[appliance].ad, intune: false });
    return { systems: asked, otherSystems: null, mdrEither: asked.includes('sophos'), whenKnown: asked.length > 0 };
  }
  const asked = inRow(expectations[kind]);
  const other = kind === 'physical_server' ? inRow(expectations.esxi_appliance) : inRow({ ...expectations[kind], ad: expectations.esxi_appliance.ad });
  return { systems: asked, otherSystems: other.join() !== asked.join() ? other : null, mdrEither: asked.includes('sophos') || other.includes('sophos'), whenKnown: false };
}

/** A datum given by a system the template does not ask for is typed instead. */
const giver = (from: Definition['fields'][number]['from'], asked: System[]) => (from === 'each' || from === 'once' || asked.includes(from) ? from : 'each');

/** The templates a company starts with, asking for what its matrix asks today. */
export const factoryTemplates = (expectations: Expectations): Definition[] => SEEDS.map(([name, icon, kind, inReport, { fields = {}, norms = ['iso'] as Norm[], tools = [...USUAL] } = {}]) => {
  const rules = rulesFrom(expectations, kind, name);
  const carried = Object.entries({ ...COMMON, ...fields }).flatMap(([field, from]) => (from ? [{ field, from: giver(from, rules.systems) }] : []));
  return { name, icon, kind, inReport, ...rules, fields: carried, tools, norms };
});

/** A new template: a name and a picture. The common data and ISO 27001 to begin with; the rest is chosen after. */
export const blankTemplate = (name: string, icon: DeviceIcon): Definition => ({
  name, icon, kind: 'peripheral', inReport: false, systems: [], otherSystems: null, mdrEither: false, whenKnown: false, fields: Object.entries(COMMON).map(([field, from]) => ({ field, from })), tools: [...USUAL], norms: ['iso'],
});
