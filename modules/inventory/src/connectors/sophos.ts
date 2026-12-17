import type { ConnectorSettings } from '../connector-model.js';
import { ConnectorError, type Http, json, type Json, object, pick, type Reader } from './http.js';

const AUTH_URL = 'https://id.sophos.com/api/v2/oauth2/token';
const WHOAMI_URL = 'https://api.central.sophos.com/whoami/v1';
const MAX_PAGES = 1000;
const DAY = 86_400_000;

const explain = (status: number) => ({
  401: 'Sophos Central did not accept the Client ID and Client Secret.',
  403: 'The Sophos Central credential may not read endpoints of this tenant.',
  429: 'Sophos Central asked to wait: try again later.',
}[status] ?? '');

async function signIn(clientId: string, secret: string, http: Http): Promise<string> {
  const answer = object(await json(http, {
    url: AUTH_URL, method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
    body: new URLSearchParams({ grant_type: 'client_credentials', client_id: clientId, client_secret: secret, scope: 'token' }).toString(),
  }, 'Sophos Central', (status) => (status === 400 || status === 401 ? explain(401) : explain(status))));
  const token = pick(answer, 'access_token');
  if (!token) throw new ConnectorError('Sophos Central did not give an access token.');
  return token;
}

const lastSeen = (endpoint: Json) => pick(endpoint, 'lastSeenAt', 'lastSeen', 'lastActive');

function addresses(endpoint: Json): string {
  const list = [endpoint.ipv4Addresses, endpoint.ipAddresses].flatMap((value) => (Array.isArray(value) ? value.map(String) : []));
  return [pick(endpoint, 'ipv4Address', 'ipAddress', 'lastKnownIpAddress'), ...list].filter(Boolean).join(', ');
}

export const sophos: Reader<ConnectorSettings['sophos']> = async (settings, secret, http) => {
  if (!settings.clientId) throw new ConnectorError('The Sophos Client ID is missing.');
  const token = await signIn(settings.clientId, secret, http);
  const authorization = { authorization: `Bearer ${token}`, accept: 'application/json' };
  let { tenantId, apiHost } = settings;
  if (!tenantId || !apiHost) {
    const who = object(await json(http, { url: WHOAMI_URL, headers: authorization }, 'Sophos Central', explain));
    if (!tenantId && pick(who, 'idType') && !/tenant/i.test(pick(who, 'idType'))) throw new ConnectorError('This Sophos credential serves several tenants: set the Tenant ID.');
    tenantId ||= pick(who, 'id');
    apiHost ||= pick(object(who.apiHosts), 'dataRegion');
  }
  apiHost = apiHost.replace(/\/+$/, '');
  // The token is sent there, so it has to be Sophos.
  if (!tenantId || !/^https:\/\/([a-z0-9-]+\.)*sophos\.com$/i.test(apiHost)) throw new ConnectorError('Sophos Central did not say where this tenant is: set the Tenant ID and API host.');

  const endpoints: Json[] = [];
  const seen = new Set<string>();
  let next: { key?: string; page?: number } | null = { page: 1 };
  for (let pages = 0; next; pages += 1) {
    if (pages >= MAX_PAGES) throw new ConnectorError('Sophos Central sent more pages than expected.');
    const url = new URL(`${apiHost}/endpoint/v1/endpoints`);
    url.searchParams.set('pageSize', '500');
    if (next.key) url.searchParams.set('pageFromKey', next.key);
    else url.searchParams.set('page', String(next.page));
    const payload = object(await json(http, { url: url.toString(), headers: { ...authorization, 'x-tenant-id': tenantId } }, 'Sophos Central', explain));
    if (!Array.isArray(payload.items)) throw new ConnectorError('Sophos Central answered without the list of endpoints.');
    const items = payload.items.map(object);
    const ids = items.map((item) => pick(item, 'id')).filter(Boolean);
    // A page of devices already received means the paging does not move: the list would be incomplete.
    if (ids.length && ids.every((id) => seen.has(id))) throw new ConnectorError('Sophos Central repeated a page: the list is incomplete and was not used.');
    ids.forEach((id) => seen.add(id));
    endpoints.push(...items);
    const paging = object(payload.pages);
    const key = pick(paging, 'nextKey');
    const current: number = Number(paging.current ?? next.page ?? 1);
    next = key ? { key } : Number(paging.total ?? 0) > current ? { page: current + 1 } : null;
  }

  const cutoff = settings.lastSeenDays ? Date.now() - settings.lastSeenDays * DAY : 0;
  return endpoints.filter((endpoint) => {
    const type = pick(endpoint, 'type').toLowerCase();
    if (type === 'computer' ? !settings.includeComputers : type === 'server' ? !settings.includeServers : true) return false;
    if (cutoff && !(Date.parse(lastSeen(endpoint)) >= cutoff)) return false;
    const health = object(endpoint.health).overall ?? endpoint.health;
    return !settings.healthStatuses.length || settings.healthStatuses.includes(String(health) as never);
  }).map((endpoint) => ({
    Name: pick(endpoint, 'hostname', 'name'),
    'Operating System': pick(object(endpoint.os), 'name', 'platform') || pick(endpoint, 'os', 'operatingSystem'),
    'IP address': addresses(endpoint),
    'Last active': lastSeen(endpoint),
  }));
};
