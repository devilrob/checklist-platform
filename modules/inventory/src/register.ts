import { z } from 'zod';
import { type AssetClass, MATRIX_KEYS, type MatrixKey, type SourceKey } from './model.js';
import { isIPv4, normalizeName } from './normalize.js';
import type { WarrantyState } from './warranty.js';

/** The devices registered here: what one carries and the rules every change follows. Pure. */

/** Where the list of devices comes from: worked out from what the systems report, or kept here. */
export const ORIGINS = ['systems', 'register'] as const;
export type Origin = (typeof ORIGINS)[number];
export const ORIGIN_KEY = 'inventory.origin';

export const IN_SERVICE = ['active', 'spare', 'loaned', 'needs_repair', 'in_repair'] as const;
/** Nothing is expected of a device in one of these, and it leaves the list of devices, never the register. */
export const OUT_OF_SERVICE = ['retired', 'donated', 'liquidated', 'disposal', 'historical'] as const;
export const STATES = [...IN_SERVICE, ...OUT_OF_SERVICE] as const;
export type DeviceState = (typeof STATES)[number];
export const isOut = (state: DeviceState): boolean => (OUT_OF_SERVICE as readonly string[]).includes(state);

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
/** Kinds no system is asked to know: with none reporting them, they are listed and nothing more. */
export const isUnmanagedKind = (kind: MatrixKey): boolean => ['network', 'peripheral', 'unknown'].includes(CLASS_OF[kind].assetClass);

const text = (max: number) => z.string().trim().max(max).default('');
export const deviceSchema = z.object({
  name: z.string().trim().min(1).max(200).refine((value) => normalizeName(value) !== '', 'invalid_name'),
  kind: z.enum(MATRIX_KEYS),
  /** The sticker on the device. */
  tag: text(100),
  serial: text(200),
  maker: text(200),
  model: text(200),
  state: z.enum(STATES).default('active'),
  place: z.string().trim().min(1).max(200),
  /** The team that answers for it. */
  owner: text(200),
  category: z.enum(CATEGORIES),
  boughtOn: z.iso.date().refine((value) => value >= '1980-01-01', 'invalid_date').nullable().default(null),
  warrantyYears: z.number().int().min(1).max(30).nullable().default(null),
  noticeDays: z.union([z.literal(30), z.literal(60), z.literal(90)]).nullable().default(null),
  ips: z.array(z.string().trim().refine(isIPv4, 'invalid_address')).max(50).transform((list) => [...new Set(list)]).default([]),
  note: text(5000),
}).refine((device) => device.boughtOn || !device.warrantyYears, { path: ['boughtOn'], message: 'purchase_date_required' })
  .refine((device) => device.warrantyYears || !device.noticeDays, { path: ['warrantyYears'], message: 'warranty_required' });
export type DeviceInput = z.infer<typeof deviceSchema>;

/** An address a person can open. One that carries a user or a password is refused: it would be kept and shown to everyone. */
export const linkSchema = z.string().trim().max(2000).refine((value) => {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return (url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password;
}, 'invalid_link');

export const FIELDS = ['name', 'kind', 'tag', 'serial', 'maker', 'model', 'state', 'place', 'owner', 'category', 'boughtOn', 'warrantyYears', 'noticeDays', 'ips', 'note'] as const satisfies readonly (keyof DeviceInput)[];
export type DeviceField = (typeof FIELDS)[number];
export interface Change { field: DeviceField | 'disposalLink'; from: unknown; to: unknown }

/** What a save really changes, field by field, for the history. */
export const changesOf = (before: DeviceInput, after: DeviceInput): Change[] =>
  FIELDS.filter((field) => JSON.stringify(before[field]) !== JSON.stringify(after[field])).map((field) => ({ field, from: before[field], to: after[field] }));

/** A registered device as the consolidated list reads it. */
export interface Registered {
  id: string;
  key: string;
  name: string;
  kind: MatrixKey;
  state: DeviceState;
  model: string;
  serial: string;
  ips: string[];
}

export interface DeviceView extends DeviceInput {
  id: string;
  key: string;
  out: boolean;
  warrantyEnds: string | null;
  /** Nothing is said about the warranty of a device out of service. */
  warranty: WarrantyState;
  /** Out of service, yet these systems still report it: an account or an agent nobody removed. */
  stillIn: SourceKey[];
  version: number;
  updatedBy: string;
  updatedAt: string;
}

export interface DevicePage {
  items: DeviceView[];
  total: number;
  page: number;
  pageSize: number;
  byState: Record<DeviceState, number>;
}

export interface DeviceDetail {
  device: DeviceView;
  disposal: { url: string; by: string; at: string }[];
  history: { at: string; by: string; action: 'created' | 'edited'; changes: Change[]; requestId: string }[];
}
