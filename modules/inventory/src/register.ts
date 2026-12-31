import { z } from 'zod';
import type { AssetClass, ExpectedColumn, MatrixKey, SourceKey } from './model.js';
import { isIPv4, normalizeName } from './normalize.js';
import type { Reason } from './duplicates.js';
import type { Given, ListName } from './known.js';
import type { PaperView } from './papers.js';
import type { Recovery, Support, Targets } from './recovery.js';
import { type DeviceState, FIRST_STATE, type StateView } from './states.js';
import type { TechnicalSource } from './technical.js';
import type { Definition, Rules } from './templates.js';
import type { WarrantyState } from './warranty.js';

/** The devices registered here: what one carries and the rules every change follows. Pure. */

/** Where the list of devices comes from: worked out from what the systems report, or kept here. */
export const ORIGINS = ['systems', 'register'] as const;
export type Origin = (typeof ORIGINS)[number];
export interface OriginAnswer { origin: Origin; registered: number }
export const ORIGIN_KEY = 'inventory.origin';

/** How much the company would lose with it; also its classification for ISO 27001. */
export const CATEGORIES = ['1', '2', '3', 'none'] as const;
export type Category = (typeof CATEGORIES)[number];

/** What the kind a person chose means to the rules, which otherwise guess it from the type, the OS or the name. */
export const CLASS_OF: Record<MatrixKey, { assetClass: AssetClass; subClass: string }> = {
  laptop: { assetClass: 'endpoint', subClass: 'laptop' },
  workstation: { assetClass: 'endpoint', subClass: 'workstation' },
  pos: { assetClass: 'endpoint', subClass: 'pos' },
  physical_server: { assetClass: 'server', subClass: 'physical_server' },
  virtual_server: { assetClass: 'server', subClass: 'virtual_server' },
  esxi_appliance: { assetClass: 'server', subClass: 'esxi' },
  network: { assetClass: 'network', subClass: 'network_appliance' },
  ups_pdu: { assetClass: 'network', subClass: 'ups_pdu' },
  peripheral: { assetClass: 'peripheral', subClass: 'peripheral' },
  unknown: { assetClass: 'unknown', subClass: 'other' },
};
/** Kinds listed on the network sheet of the report. */
export const isNetworkKind = (kind: MatrixKey): boolean => CLASS_OF[kind].assetClass === 'network';

const text = (max: number) => z.string().trim().max(max).default('');
export const deviceSchema = z.object({
  name: z.string().trim().min(1).max(200).refine((value) => normalizeName(value) !== '', 'invalid_name'),
  /** What it is, by the template that says what is asked of it. */
  template: z.uuid(),
  /** The sticker on the device. */
  tag: text(100),
  serial: text(200),
  maker: text(200),
  model: text(200),
  /** Whether it is one of the company's is checked when saving. */
  state: z.string().trim().min(1).max(100).default(FIRST_STATE),
  place: z.string().trim().min(1).max(200),
  /** The team that answers for it. */
  owner: text(200),
  category: z.enum(CATEGORIES),
  boughtOn: z.iso.date().refine((value) => value >= '1980-01-01', 'invalid_date').nullable().default(null),
  warrantyYears: z.number().int().min(1).max(30).nullable().default(null),
  noticeDays: z.union([z.literal(30), z.literal(60), z.literal(90)]).nullable().default(null),
  ips: z.array(z.string().trim().refine(isIPv4, 'invalid_address')).max(50).transform((list) => [...new Set(list)]).default([]),
  note: text(5000),
  /** One already known, or a new one by writing it. Not sent: it stays as it was. */
  person: z.union([z.object({ id: z.uuid() }), z.object({ name: z.string().trim().min(1).max(200), email: z.union([z.literal(''), z.email().max(200)]).default('') })]).nullable().optional(),
  /** The devices it needs to work; an empty list says that none, and null that nobody has said. Not sent: it stays as it was. */
  dependsOn: z.array(z.uuid()).max(50).transform((list) => [...new Set(list)].sort()).nullable().optional(),
  /** What is sent is written and an empty one is taken away; the rest stays as it was. */
  values: z.record(z.string().max(100), z.string().trim().max(2000)).default({}),
}).refine((device) => device.boughtOn || !device.warrantyYears, { path: ['boughtOn'], message: 'purchase_date_required' })
  .refine((device) => device.warrantyYears || !device.noticeDays, { path: ['warrantyYears'], message: 'warranty_required' });
export type DeviceInput = z.infer<typeof deviceSchema>;
/** A device as it is kept: its person by id. */
export type Kept = Omit<DeviceInput, 'person' | 'dependsOn'> & { person: string | null; partOf: string | null; dependsOn: string[] | null };
/** Another device, as much of it as is needed to name it and go to it. */
export interface Near { id: string; name: string; template: string }
export interface Person { id: string; name: string; email: string }

/** An address a person can open. One that carries a user or a password is refused: it would be kept and shown to everyone. */
export const linkSchema = z.string().trim().max(2000).refine((value) => {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return (url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password;
}, 'invalid_link');

export const FIELDS = ['name', 'template', 'tag', 'serial', 'maker', 'model', 'state', 'place', 'owner', 'category', 'boughtOn', 'warrantyYears', 'noticeDays', 'ips', 'note', 'person', 'partOf', 'dependsOn'] as const satisfies readonly (keyof Kept)[];
export type DeviceField = (typeof FIELDS)[number];
/** `joined`: from what another registration of the same device said to what stays. */
export type DeviceAction = 'created' | 'edited' | 'undone' | 'joined' | 'deleted' | 'recovered';
/** `hidden`: personal data that whoever asks may not see. */
export interface Change { field: DeviceField | 'alsoCalled' | 'reason' | 'disposalLink' | 'document' | 'credential' | `values.${string}`; from: unknown; to: unknown; hidden?: true }

/** What a save really changes, field by field, for the history. */
export const changesOf = (before: Kept, after: Kept): Change[] => [
  ...FIELDS.filter((field) => JSON.stringify(before[field]) !== JSON.stringify(after[field])).map((field) => ({ field, from: before[field], to: after[field] })),
  ...[...new Set([...Object.keys(before.values), ...Object.keys(after.values)])].filter((key) => before.values[key] !== after.values[key])
    .map((key): Change => ({ field: `values.${key}`, from: before.values[key] ?? '', to: after.values[key] ?? '' })),
];

/** The device with those changes taken back, and nothing else touched. */
export function undoing(now: Kept, changes: Change[]): Kept {
  const back = { ...now, values: { ...now.values } };
  for (const { field, from, hidden } of changes) {
    // Erased since: there is nothing to go back to.
    if (hidden) continue;
    if (field.startsWith('values.')) back.values[field.slice('values.'.length)] = String(from);
    else if ((FIELDS as readonly string[]).includes(field)) Object.assign(back, { [field]: from });
  }
  back.values = Object.fromEntries(Object.entries(back.values).filter(([, value]) => value !== ''));
  return back;
}

/** A registered device as the consolidated list reads it. */
export interface Registered {
  id: string;
  key: string;
  name: string;
  /** The other names a person said are its own. */
  names?: string[];
  rules: Rules;
  /** The picture of its template. */
  icon: Definition['icon'];
  /** Its template has an address among its data: one without it lacks something. */
  addressed: boolean;
  /** Out of service. */
  out: boolean;
  model: string;
  serial: string;
  ips: string[];
  /** Who has it, for the lists made from the register. */
  person: string;
}

export interface DeviceView extends Omit<DeviceInput, 'person'> {
  person: Person | null;
  id: string;
  key: string;
  out: boolean;
  /** In no one's hands: spare, or out of service. */
  idle: boolean;
  warrantyEnds: string | null;
  /** Nothing is said about the warranty of a device out of service. */
  warranty: WarrantyState;
  /** Out of service, yet these systems still report it: an account or an agent nobody removed. */
  stillIn: SourceKey[];
  version: number;
  updatedBy: string;
  updatedAt: string;
}

/** In the list, with what it needs: the systems it should be in, and the data its standards ask for. */
/** `about`: typed or, failing that, what a system says. */
export interface DeviceLine extends DeviceView { about: { model: string; serial: string }; missing: ExpectedColumn[]; lacking: string[]; recovery: Recovery }
export interface DevicePage {
  items: DeviceLine[];
  /** All there are, whatever the filters. */
  registered: number;
  views: Record<'in' | 'needs' | 'out', number>;
  total: number;
  page: number;
  pageSize: number;
  byState: Record<DeviceState, number>;
  /** How many of each template the other filters leave. */
  byKind: Record<string, number>;
  /** Deleted here, and still in some system: they are among what needs something. */
  lingering: Lingering[];
}

export interface DeviceDetail {
  device: DeviceView;
  /** The other names a person said are its own. */
  names: string[];
  /** What the systems of its template know of it. */
  given: Given;
  /** The systems it is in that have not yet said what it is made of; `reason` only for who manages the connections. */
  asking: { system: TechnicalSource; failed: boolean; reason: string }[];
  /** The systems it should be in and is not. */
  missing: ExpectedColumn[];
  papers: PaperView[];
  /** Where credentials are kept, that whoever asks may not see. */
  hiddenCredentials: number;
  /** The device it is connected to, and the ones connected to it. */
  partOf: Near | null;
  parts: Near[];
  /** What it needs to work, or null when nobody has said, and what stops without it. */
  dependsOn: Support[] | null;
  affected: Near[];
  recovery: Recovery;
  /** The devices the history names. */
  near: Near[];
  history: { at: string; by: string; action: DeviceAction; changes: Change[]; requestId: string }[];
  /** The people the history names, for who may see them. */
  people: Person[];
}

/** What a save of several devices did, enough to take it back. */
export interface Done { changed: number; undo: string; devices: { id: string; version: number }[] }

/** What is known of a name before registering it. */
export interface Look {
  name: string;
  /** The device in service already registered with that name, which may be one of its other names. */
  taken: string;
  /** One that nobody uses has that name: both may have it. */
  namesake: { id: string; state: string } | null;
  /** The device in the trash whose Tag Ref was written. */
  tagOf: { id: string; version: number; name: string } | null;
  given: Given;
  missing: ExpectedColumn[];
  seen: boolean;
  /** Every system with that very name, Location Logic too, and what they say of it. */
  sources: SourceKey[];
  says: Side['about'];
  /** The ones it may be, under another name. */
  alike: Alike[];
}
/** A device beside another, to compare them. Nobody's data goes in it. */
export interface Side {
  /** Null: only the systems know it. */
  id: string | null;
  version: number;
  key: string;
  name: string;
  sources: SourceKey[];
  template: string;
  state: string;
  about: Record<(typeof ABOUT)[number], string>;
}
export const ABOUT = ['serial', 'tag', 'maker', 'model', 'place'] as const;
export interface Alike extends Side { reasons: Reason[] }
export interface Duplicates { total: number; pairs: { device: Side; other: Side; reasons: Reason[] }[] }
/** A device in the trash: which one it is, and who put it there and why. */
export interface Trashed { id: string; version: number; name: string; template: string; serial: string; tag: string; place: string; state: string; by: string; at: string; note: string; /** When it goes for good; null: never. */ until: string | null }
/** One in the trash that systems still report. */
export interface Lingering { id: string; version: number; name: string; template: string; by: string; at: string; note: string; stillIn: SourceKey[] }
export interface Trash { items: Trashed[]; total: number; page: number; pageSize: number }
/** How far the company is from not needing Location Logic. */
export interface Leaving {
  /** The devices it had the last time it was read, or null when it never was. */
  listed: number | null;
  /** Of them, the ones not registered here. */
  pending: number;
  duplicates: number;
}
/** What is answered of a name while registering a device. */
export const answersSchema = z.array(z.object({ name: z.string().trim().min(1).max(200).refine((value) => normalizeName(value) !== '', 'invalid_name'), same: z.boolean() })).max(50).optional();
export type Answers = z.infer<typeof answersSchema>;
export interface Lists { lists: Record<ListName, string[]>; people: Person[]; states: StateView[]; targets: Targets }
