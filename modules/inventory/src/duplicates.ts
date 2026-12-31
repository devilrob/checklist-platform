import type { SourceKey, SourceRecord } from './model.js';
import { holds } from './names.js';
import { lookalikes, sameSpelling } from './similar.js';

/** Which devices may be the same one under two names, and why. Only ever a question for a person: nothing is joined by it. Pure. */

export const REASONS = ['serial', 'tag', 'name'] as const;
export type Reason = (typeof REASONS)[number];

/** A device as it is known, registered here or only by the systems. */
export interface Known {
  /** Null: only the systems know it. */
  id: string | null;
  key: string;
  name: string;
  serials: string[];
  tags: string[];
  sources: SourceKey[];
}
export interface Match { other: Known; reasons: Reason[] }

/** What makers and virtual machines leave written where nobody put a number. */
const NOTHING = new Set([
  'NONE', 'NA', 'NULL', 'UNKNOWN', 'EMPTY', 'DEFAULT', 'DEFAULTSTRING', 'INVALID', 'NOTAVAILABLE', 'NOTAPPLICABLE', 'NOTSPECIFIED', 'NOASSETTAG', 'NOASSETINFORMATION', 'NOTASSETTAG', 'ASSETTAG', 'CHASSISASSETTAG',
  'TOBEFILLEDBYOEM', 'OEM', 'SYSTEMSERIALNUMBER', 'SERIALNUMBER', 'CHASSISSERIALNUMBER', '123456789', '0123456789', '1234567890',
]);
/** The same number however it was written; empty when it is not one. */
export function numberOf(value: string): string {
  const plain = value.toUpperCase().replace(/[^\p{L}\p{N}]/gu, '');
  return NOTHING.has(plain) || /^(.)\1*$/u.test(plain) ? '' : plain;
}
/** Shorter than this, two machines have the same one by chance. */
const SHORTEST_SERIAL = 5;
const serialOf = (value: string) => { const serial = numberOf(value); return serial.length < SHORTEST_SERIAL ? '' : serial; };
/** A number that more devices than these have is not of any of them: a cloned machine, or a maker that writes the same in all. */
const SHARED = 4;

const numbers = (values: string[], read: (value: string) => string) => [...new Set(values.map(read).filter(Boolean))];

/** What the systems say of each name, joined with what is registered. */
export function everyDevice(register: { id: string; key: string; name: string; serial: string; tag: string }[], systems: { source: SourceKey; records: SourceRecord[] }[]): Known[] {
  const all = new Map<string, Known>(register.map(({ id, key, name, serial, tag }) => [key, { id, key, name, serials: [serial], tags: [tag], sources: [] }]));
  for (const { source, records } of systems) {
    for (const record of records) {
      if (!record.name) continue;
      const known = all.get(record.name) ?? { id: null, key: record.name, name: record.display || record.name, serials: [], tags: [], sources: [] };
      known.serials.push(record.serial);
      // Location Logic answers a serial number where an asset has no tag.
      if (record.assetTag.toLowerCase() !== record.serial.toLowerCase()) known.tags.push(record.assetTag);
      known.sources.push(source);
      all.set(record.name, known);
    }
  }
  return [...all.values()];
}

/** Among the devices given, the ones that may be this one. A name alone says nothing when the serial numbers of both are known and differ. */
export function matcher(devices: Known[]): (one: Pick<Known, 'key' | 'serials' | 'tags'>) => Match[] {
  const byKey = new Map(devices.map((device) => [device.key, device]));
  const holders = (read: (device: Known) => string[]) => {
    const map = new Map<string, Known[]>();
    for (const device of devices) for (const value of read(device)) map.set(value, [...(map.get(value) ?? []), device]);
    return (values: string[]) => values.flatMap((value) => { const found = map.get(value) ?? []; return found.length > SHARED ? [] : found; });
  };
  const serialsOf = (one: Pick<Known, 'serials'>) => numbers(one.serials, serialOf);
  const tagsOf = (one: Pick<Known, 'tags'>) => numbers(one.tags, numberOf);
  // Some lists write the serial number, or the service tag of its maker, where the Tag Ref goes.
  const eitherOf = (one: Pick<Known, 'serials' | 'tags'>) => numbers([...one.serials, ...one.tags], serialOf);
  const withSerial = holders(serialsOf);
  const withEither = holders(eitherOf);
  const withTag = holders(tagsOf);
  // Two that share a name may do so, and say nothing by it.
  const keys = devices.map((device) => device.key).filter(holds);
  const alike = lookalikes(keys, true);
  const spelled = sameSpelling(keys);
  return (one) => {
    const found = new Map<string, Reason[]>();
    const add = (other: Known | undefined, reason: Reason) => { if (other && other.key !== one.key && !found.get(other.key)?.includes(reason)) found.set(other.key, [...(found.get(other.key) ?? []), reason]); };
    const serials = serialsOf(one);
    for (const other of [...withEither(serials), ...withSerial(eitherOf(one))]) add(other, 'serial');
    for (const other of withTag(tagsOf(one))) add(other, 'tag');
    if (holds(one.key)) for (const key of [...spelled(one.key), alike(one.key)]) {
      const other = byKey.get(key);
      if (!other) continue;
      const theirs = serialsOf(other);
      if (serials.length && theirs.length && !serials.some((serial) => theirs.includes(serial))) continue;
      add(other, 'name');
    }
    return [...found].map(([key, reasons]) => ({ other: byKey.get(key)!, reasons })).sort((a, b) => REASONS.indexOf(a.reasons[0]!) - REASONS.indexOf(b.reasons[0]!) || a.other.name.localeCompare(b.other.name));
  };
}

/** What a system says of a device goes to the name a person said it has. Where it already had one there, that one stays. */
export function underTheirNames(records: SourceRecord[], names: ReadonlyMap<string, string>): SourceRecord[] {
  if (!names.size) return records;
  const direct = new Set(records.map((record) => record.name).filter((name) => !names.has(name)));
  const kept: SourceRecord[] = [];
  for (const record of records) {
    const name = names.get(record.name);
    if (!name) { kept.push(record); continue; }
    if (direct.has(name)) continue;
    direct.add(name);
    kept.push({ ...record, name });
  }
  return kept;
}
