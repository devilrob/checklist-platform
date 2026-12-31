import type { ConnectorSettings } from '../connector-model.js';
import { ConnectorError, type Http, json, object, pick, type Reader } from './http.js';
import { clean } from '../normalize.js';

const quoted = (value: string) => `"${value.replaceAll('"', '')}"`;
const clause = (field: string, values: string[]) => {
  if (!values.length) return '';
  return values.length === 1 ? `[${field}]=${quoted(values[0]!)}` : `In([${field}], ${values.map(quoted).join(', ')})`;
};

/** The request. The key travels inside the address, so this address is never written or shown anywhere. */
export function requestUrl(settings: ConnectorSettings['locationLogic'], key: string): string {
  const path = `/secure/api/v2/${encodeURIComponent(settings.accountId)}/${encodeURIComponent(key)}/${encodeURIComponent(settings.appName)}/${settings.operationPath.replace(/^\/+/, '')}`;
  const url = new URL(path, settings.baseUrl);
  // The path is what the account asked for, not another one reached with "..".
  if (!url.pathname.startsWith(`/secure/api/v2/${encodeURIComponent(settings.accountId)}/`)) throw new ConnectorError('The Location Logic operation path is not valid.');
  const filter = [clause('Type', settings.typeFilters), clause('Status', settings.statusFilters)].filter(Boolean).join(' and ');
  if (filter) url.searchParams.set('filter', filter);
  return url.toString();
}

async function records(settings: ConnectorSettings['locationLogic'], secret: string, http: Http): Promise<Record<string, unknown>[]> {
  if (!settings.baseUrl || !settings.accountId) throw new ConnectorError('The Location Logic address and account ID are needed.');
  const payload = await json(http, { url: requestUrl(settings, secret), headers: { accept: 'application/json' } }, 'Location Logic',
    (status) => (status === 401 || status === 403 ? 'Location Logic did not accept the account ID and API key.' : ''));
  const list = Array.isArray(payload) ? payload : ['records', 'data', 'rows', 'result'].map((name) => object(payload)[name]).find(Array.isArray);
  // An unknown shape fails instead of being taken as an empty list.
  if (!list) throw new ConnectorError('Location Logic answered in a way that is not recognised.');
  return list.map(object);
}

export const locationLogic: Reader<ConnectorSettings['locationLogic']> = async (settings, secret, http) =>
  (await records(settings, secret, http)).map((record) => ({
    'Asset / Device Name': pick(record, 'Name', 'Hostname', 'Computer Name', 'Device Name', 'Asset Name', 'Asset / Device Name'),
    Type: pick(record, 'Type', 'Device Type', 'Asset Type'),
    'Operating System': pick(record, 'Operating System', 'OS'),
    'IP Address 1': pick(record, 'IP Address', 'IP Address 1', 'IP'),
    Manufacturer: pick(record, 'Manufacturer'),
    Model: pick(record, 'Model'),
    'Employee Full Name': pick(record, 'Owner', 'Employee Full Name', 'Assigned User'),
    'Service / Tag Ref': pick(record, 'Asset Tag', 'Serial Number', 'Service / Tag Ref'), 'Serial Number': pick(record, 'Serial Number'),
  }));


/** The whole answer, whatever the kinds and states chosen for the daily read: here nothing is left out without saying it. */
export const locationLogicAssets = async (settings: ConnectorSettings['locationLogic'], secret: string, http: Http): Promise<Record<string, string>[]> =>
  (await records({ ...settings, typeFilters: [], statusFilters: [] }, secret, http)).map((record) => Object.fromEntries(Object.entries(record).map(([name, value]) => [name, typeof value === 'object' ? '' : clean(value)])));
