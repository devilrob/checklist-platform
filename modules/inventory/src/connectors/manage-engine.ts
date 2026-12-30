import type { ConnectorSettings } from '../connector-model.js';
import { normalizeName } from '../normalize.js';
import { type Answer, fromSummary } from '../technical.js';
import { ConnectorError, type Http, json, type Json, object, type Reader } from './http.js';

const PAGE = 1000;
const MAX_PAGES = 500;

/** A field by its name, whatever its capitals. */
const field = (record: unknown, name: string): unknown => {
  const entry = Object.entries(object(record)).find(([key]) => key.toLowerCase() === name.toLowerCase());
  return entry?.[1];
};
const first = (record: Json, ...keys: string[]) => {
  for (const key of keys) {
    const value = record[key];
    if (value !== undefined && value !== null && value !== '') return String(value).trim();
  }
  return '';
};

/** Endpoint Central says why it refused. Its code and words are kept, never the token. */
function reason(payload: unknown, token: string): string {
  const clean = (value: unknown, limit: number) => String(value ?? '').split(token).join('[redacted]').replace(/[\p{Cc}\s]+/gu, ' ').trim().slice(0, limit).replace(/\.+$/, '');
  const code = clean(field(payload, 'error_code'), 20);
  return [code && `error ${code}`, clean(field(payload, 'error_description'), 200)].filter(Boolean).join(', ');
}

async function all(http: Http, settings: ConnectorSettings['manageEngine'], token: string, path: string, list: string): Promise<Json[]> {
  const rows: Json[] = [];
  const base = new URL(settings.baseUrl).origin;
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const payload = await json(http, {
      url: `${base}${path}?installstatusfilter=22&pagelimit=${PAGE}&page=${page}`, headers: { authorization: token, accept: 'application/json' },
      verifyTls: settings.verifyTls, ca: settings.trustedCa,
    }, 'ManageEngine', (status, answer) => `ManageEngine refused ${list} (HTTP ${status})${reason(answer, token) ? `: ${reason(answer, token)}` : ''}.`);
    const status = field(payload, 'status');
    if (status !== undefined && String(status).toLowerCase() !== 'success') throw new ConnectorError(`ManageEngine refused ${list}${reason(payload, token) ? `: ${reason(payload, token)}` : ''}.`);
    const container = field(payload, 'message_response') ?? field(payload, 'MessageResponse') ?? payload;
    const found = field(container, list);
    // An answer without the list is not an empty list.
    if (!Array.isArray(found)) throw new ConnectorError(`ManageEngine answered without the ${list} list.`);
    const items = found.map(object);
    rows.push(...items);
    const total = Number(field(container, 'total'));
    if (items.length < PAGE || (Number.isFinite(total) && rows.length >= total)) return rows;
  }
  throw new ConnectorError('ManageEngine sent more pages than expected.');
}

/** Seconds, milliseconds or text, as one date. */
function time(value: string): string {
  if (!value || Number(value) < 0) return '';
  const number = Number(value);
  const date = Number.isFinite(number) ? new Date(number < 1e11 ? number * 1000 : number) : new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toISOString();
}

const keyOf = (row: Json) => {
  const id = first(row, 'resource_id', 'resourceId');
  return id ? `id:${id}` : `name:${normalizeName(first(row, 'resource_name', 'name', 'full_name', 'computer_name'))}`;
};

export const manageEngine: Reader<ConnectorSettings['manageEngine']> = async (settings, token, http) => {
  if (!settings.baseUrl) throw new ConnectorError('The ManageEngine address is needed.');
  // Both lists are needed: with only one the inventory would be missing devices.
  const [managed, scanned] = [
    await all(http, settings, token, '/api/1.4/som/computers', 'computers'),
    await all(http, settings, token, '/api/1.4/inventory/scancomputers', 'scancomputers'),
  ];
  const merged = new Map<string, { som: Json; scan: Json }>(managed.map((row) => [keyOf(row), { som: row, scan: {} }]));
  for (const row of scanned) merged.set(keyOf(row), { som: merged.get(keyOf(row))?.som ?? {}, scan: row });
  return [...merged.values()].map(({ som, scan }) => {
    const fqdn = first(scan, 'computer_fqdn', 'fqdn') || first(som, 'computer_fqdn', 'fqdn', 'full_name');
    return {
      'Resource ID': first(scan, 'resource_id', 'resourceId') || first(som, 'resource_id', 'resourceId'),
      'MAC Address': first(som, 'mac_address').split(',')[0]!.trim(),
      'Computer Name': first(scan, 'resource_name', 'computer_name', 'name') || first(som, 'resource_name', 'name', 'full_name', 'computer_name'),
      'Computer FQDN': fqdn.includes('.') ? fqdn : '',
      'Operating System': first(scan, 'software_name', 'os_name', 'operating_system') || first(som, 'os_name', 'software_name', 'operating_system'),
      'OS Version': first(scan, 'os_version') || first(som, 'os_version'),
      'IP Address': first(scan, 'ip_address') || first(som, 'ip_address'),
      'Device Model': first(scan, 'device_model', 'model') || first(som, 'device_model', 'model'),
      'Last Successful Scan': time(first(scan, 'last_successful_scan', 'agent_last_contact_time', 'last_sync_time') || first(som, 'last_contact_time', 'last_sync_time')),
    };
  });
};

/** What Endpoint Central knows of the hardware of one computer. */
export async function manageEngineComputer(settings: ConnectorSettings['manageEngine'], token: string, http: Http, ref: string): Promise<Answer> {
  const payload = await json(http, {
    url: `${new URL(settings.baseUrl).origin}/api/1.4/inventory/compdetailssummary?resid=${encodeURIComponent(ref)}`, headers: { authorization: token, accept: 'application/json' }, verifyTls: settings.verifyTls, ca: settings.trustedCa,
  }, 'ManageEngine', (status, answer) => `ManageEngine refused the summary of a computer (HTTP ${status})${reason(answer, token) ? `: ${reason(answer, token)}` : ''}.`);
  const status = field(payload, 'status');
  if (status !== undefined && String(status).toLowerCase() !== 'success') throw new ConnectorError(`ManageEngine refused the summary of a computer${reason(payload, token) ? `: ${reason(payload, token)}` : ''}.`);
  const container = field(payload, 'message_response') ?? payload;
  return fromSummary(object(field(container, 'compdetailssummary') ?? container));
}
