import { SOURCE_COLUMNS, type SnapshotInfo, type SourceKey, type SourceRecord, TECHNICAL_COLUMNS } from './model.js';
import { cleanOs, extractIps, isoOf, normalizeName, timeOf } from './normalize.js';
import { type Row, Refused } from './readers.js';

const lowered = (row: Row) => new Map(Object.entries(row).map(([key, value]) => [key.toLowerCase().trim(), value]));

/** The headers a file must have for a source, as the screen shows them. */
export const requiredColumns = (source: SourceKey): string[] => SOURCE_COLUMNS[source].host ?? [];

export interface Parsed {
  records: SourceRecord[];
  /** Devices with a name: what the upload is said to hold. */
  named: number;
  rowsRead: number;
  dropped: number;
  repeated: number;
  warnings: SnapshotInfo['warnings'];
}

const domainOf = (record: SourceRecord) => record.fqdn.toLowerCase().split('.').slice(1).join('.');

/**
 * Turns the rows of an export into one record per device. Nothing is dropped silently: rows without a
 * usable name are counted, repeated devices are counted, and a file with rows but no devices is refused.
 */
export function parseRows(source: SourceKey, rows: Row[]): Parsed {
  const map = SOURCE_COLUMNS[source];
  // An empty export cannot even show its columns, so it is not accepted as an upload.
  if (!rows.length) throw new Refused('no_devices');
  const headers = new Set(rows.flatMap((row) => Object.keys(row).map((key) => key.toLowerCase().trim())));
  if (!(map.host ?? []).some((alias) => headers.has(alias))) throw new Refused('wrong_columns');

  const records = new Map<string, SourceRecord>();
  const warnings = new Set<string>();
  // Every domain seen for a name, whichever row ends up kept.
  const domains = new Map<string, Set<string>>();
  // Location Logic rows with an address and no name still belong to the list of network equipment.
  const nameless: SourceRecord[] = [];
  let dropped = 0;
  let repeated = 0;
  for (const row of rows) {
    const cells = lowered(row);
    const pick = (field: keyof typeof map) => {
      for (const alias of map[field] ?? []) {
        const value = cells.get(alias);
        if (value) return value;
      }
      return '';
    };
    const host = pick('host');
    const name = normalizeName(host);
    if (!name) {
      if ([...cells.values()].some((value) => value.trim())) dropped += 1;
      const ips = extractIps(pick('ip'));
      if (source === 'locationLogic' && ips.length) nameless.push({ name: '', display: '', fqdn: '', os: '', osVersion: '', ips, lastSeen: '', user: '', type: pick('type'), model: '', manufacturer: '', serial: '', assetTag: '' });
      continue;
    }
    const record: SourceRecord = {
      name, display: name, fqdn: pick('fqdn') || (/^[^.]+\.[^.]/.test(host) && !/^\d{1,3}(\.\d{1,3}){3}$/.test(host) ? host : ''), os: cleanOs(pick('os')), osVersion: pick('osVersion'), ips: extractIps(pick('ip')), lastSeen: isoOf(pick('lastSeen')),
      user: pick('user'), type: pick('type'), model: pick('model'), manufacturer: pick('manufacturer'), serial: pick('serial'), assetTag: pick('assetTag'),
    };
    const extra = TECHNICAL_COLUMNS[source];
    if (extra) {
      const read = (aliases: string[]) => aliases.map((alias) => cells.get(alias)?.trim()).find(Boolean) ?? '';
      const ref = read(extra.ref);
      const technical = Object.fromEntries(Object.entries(extra.technical).map(([datum, aliases]) => [datum, read(aliases)]).filter(([, value]) => value));
      if (ref) record.ref = ref;
      if (Object.keys(technical).length) record.technical = technical;
    }
    if (domainOf(record)) domains.set(name, (domains.get(name) ?? new Set<string>()).add(domainOf(record)));
    if ((domains.get(name)?.size ?? 0) > 1) warnings.add('different_domains');
    const current = records.get(name);
    if (current) {
      repeated += 1;
      // Location Logic rows of one name can be different units: what is left out is kept beside the winner.
      const row = (item: SourceRecord) => ({ type: item.type, ip: item.ips[0] ?? '' });
      // The row that says it was active later wins; without dates the later row in the file does.
      const later = timeOf(record.lastSeen);
      const earlier = timeOf(current.lastSeen);
      if (Number.isFinite(later) && Number.isFinite(earlier) && later < earlier) {
        warnings.add('older_row_kept_out');
        // Appended in place: a file may repeat one name thousands of times.
        if (source === 'locationLogic') (current.also ??= []).push(row(record));
        continue;
      }
      if (source === 'locationLogic') {
        record.also = current.also ?? [];
        record.also.push(row(current));
      }
    }
    records.set(name, record);
  }
  if (!records.size) throw new Refused('no_devices');
  if (dropped) warnings.add('rows_without_name');
  if (repeated) warnings.add('repeated_devices');
  return { records: [...records.values(), ...nameless], named: records.size, rowsRead: rows.length, dropped, repeated, warnings: [...warnings] };
}
