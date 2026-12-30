import { type Json, object, pick } from './connectors/http.js';
import { type Definition, giversOf } from './templates.js';

/** What a computer is made of, as ManageEngine and Intune tell it one computer at a time. Pure. */

export const TECHNICAL_SOURCES = ['manageEngine', 'intune'] as const;
export type TechnicalSource = (typeof TECHNICAL_SOURCES)[number];
/** The data each of them gives when asked for one computer. */
export const TECHNICAL = { manageEngine: ['cpu', 'ram', 'disk', 'serial', 'maker', 'model', 'warranty'], intune: ['ram', 'disk', 'serial', 'maker', 'model', 'mac'] } as const;
export type TechnicalDatum = (typeof TECHNICAL)[TechnicalSource][number];
export type Technical = Partial<Record<TechnicalDatum, string>>;
/** `names`: the fields the answer had, never what they said. */
export interface Answer { data: Technical; names: string[] }
export type ReadOne = (ref: string) => Promise<Answer>;

/** One computer is asked about again after this long; one that failed, the next day. */
export const FRESH_MS = 30 * 86_400_000;
export const RETRY_MS = 20 * 3_600_000;
/** A system that could not even be asked is tried again after this long. */
export const DOWN_MS = 3_600_000;
/** What one read may take of a system: the rest is left for the next day. */
export const MAX_READ = 200;
export const MAX_TIME_MS = 2 * 60_000;
export const MAX_FAILED = 3;

const round = (value: number) => (value >= 1024 ? `${Number((value / 1024).toFixed(1))} TB` : `${Math.round(value)} GB`);
/** Gigabytes as a person says them; a memory of 15.9 is one of 16. */
const gigabytes = (value: number) => (Number.isFinite(value) && value > 0 ? (value < 1 ? `${Math.round(value * 1024)} MB` : round(value)) : '');
export const fromBytes = (value: string) => gigabytes(Number(value) / 1024 ** 3);
/** A number without its unit is counted in the one given; text that already says it is kept. */
const sized = (value: string, perGigabyte: number) => (/^\d+(\.\d+)?$/.test(value) ? gigabytes(Number(value) / perGigabyte) : value);
/** Endpoint Central writes "--" for what it does not know. */
const said = (record: Json, key: string) => pick(record, key).replace(/^(-+|n\/?a|unknown|not available)$/i, '').slice(0, 200);

function day(value: string): string {
  const at = value ? new Date(`${value} UTC`) : null;
  return at && !Number.isNaN(at.getTime()) ? at.toISOString().slice(0, 10) : '';
}

const only = (data: Technical): Technical => Object.fromEntries(Object.entries(data).filter(([, value]) => value));

/** The names of an answer, down to its second level. */
export function namesIn(answer: Json): string[] {
  return Object.entries(answer).flatMap(([name, value]) => { const inside = Object.keys(object(value)); return inside.length ? inside.map((key) => `${name}.${key}`) : [name]; }).map((name) => name.slice(0, 80)).slice(0, 80);
}

/** The summary of one computer. Its documentation gives no units: memory reads as megabytes and the disk as gigabytes. */
export function fromSummary(summary: Json): Answer {
  const [hardware, disk] = [object(summary.computer_hardware_summary), object(summary.computer_disk_summary)];
  return {
    names: namesIn(summary),
    data: only({
      cpu: said(hardware, 'processor'), ram: sized(said(hardware, 'memory'), 1024), disk: sized(said(disk, 'total_size'), 1), serial: said(hardware, 'serial_number'),
      maker: said(hardware, 'device_manufacturer'), model: said(hardware, 'device_model'), warranty: day(said(hardware, 'warranty_expiry_date')),
    }),
  };
}

export const INTUNE_FIELDS = 'id,physicalMemoryInBytes,totalStorageSpaceInBytes,ethernetMacAddress,wiFiMacAddress,manufacturer,model,serialNumber';
export const fromManagedDevice = (device: Json): Answer => ({
  names: Object.keys(device).filter((name) => !name.startsWith('@')),
  data: only({
    ram: fromBytes(pick(device, 'physicalMemoryInBytes')), disk: fromBytes(pick(device, 'totalStorageSpaceInBytes')), serial: said(device, 'serialNumber'), maker: said(device, 'manufacturer'), model: said(device, 'model'),
    mac: said(device, 'ethernetMacAddress') || said(device, 'wiFiMacAddress'),
  }),
});

/** Whether the template of a device expects any of this from that system. */
export const expects = (template: Pick<Definition, 'fields' | 'systems'>, source: TechnicalSource): boolean =>
  template.systems.includes(source) && template.fields.some(({ field, from }) => from !== 'each' && from !== 'once' && (TECHNICAL[source] as readonly string[]).includes(field) && giversOf(field).includes(source));

export interface Candidate { id: string; key: string; out: boolean; template: Pick<Definition, 'fields' | 'systems'>; fact: { ref: string; readAt: Date | null; triedAt: Date } | null }
/** The computers to ask about now, the ones that have waited longest first. */
export function dueOf(candidates: Candidate[], refs: ReadonlyMap<string, string>, source: TechnicalSource, now: Date, again = false): { id: string; ref: string }[] {
  return candidates.flatMap(({ id, key, out, template, fact }) => {
    const ref = refs.get(key);
    if (!ref || out || !expects(template, source)) return [];
    // Enrolled again under another number: what was known is of the old one.
    if (!fact || fact.ref !== ref) return [{ id, ref, waited: Infinity }];
    const [sinceRead, sinceTried] = [fact.readAt ? now.getTime() - fact.readAt.getTime() : Infinity, now.getTime() - fact.triedAt.getTime()];
    return sinceRead > FRESH_MS && (again || sinceTried > RETRY_MS) ? [{ id, ref, waited: sinceTried }] : [];
  }).sort((one, other) => (one.waited === other.waited ? 0 : other.waited - one.waited)).map(({ id, ref }) => ({ id, ref }));
}
