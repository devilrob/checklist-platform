import type { ConnectorSettings } from '../connector-model.js';
import { ConnectorError, type Http, json, type Json, object, pick, type Reader } from './http.js';

const AUTH_URL = 'https://id.sophos.com/api/v2/oauth2/token';
const WHOAMI_URL = 'https://api.central.sophos.com/whoami/v1';
const MAX_PAGES = 1000;
const DAY = 86_400_000;

const explain = (status: number) => ({
  401: 'Sophos Central did not accept the Client ID and Client Secret.',
  403: 'The Sophos Central credential may not read endpoints of this tenant. It needs read access to endpoint devices.',
  429: 'Sophos Central asked to wait: try again later.',
}[status] ?? '');

async function signIn(clientId: string, secret: string, http: Http): Promise<string> {
  const answer = object(await json(http, {
    url: AUTH_URL, method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
    body: new URLSearchParams({ grant_type: 'client_credentials', client_id: clientId, client_secret: secret, scope: 'token' }).toString(),
  }, 'Sophos Central', (status) => (status === 400 || status === 401 ? explain(401) : explain(status))));
  const token = pick(answer, 'access_token', 'accessToken');
  if (!token) throw new ConnectorError('Sophos Central did not give an access token.');
  return token;
}

/** The list inside an answer, whichever name it travels under. */
const listOf = (payload: unknown): unknown[] | null => {
  if (Array.isArray(payload)) return payload;
  const found = ['items', 'endpoints', 'devices', 'value', 'data', 'results'].map((name) => object(payload)[name]).find(Array.isArray);
  return (found as unknown[] | undefined) ?? null;
};

const lastSeen = (endpoint: Json) => pick(endpoint, 'lastSeenAt', 'lastSeen', 'lastActive', 'lastActiveAt');
const typeOf = (endpoint: Json) => pick(endpoint, 'type', 'endpointType').toLowerCase();
/** Sophos sends the health as an object with an `overall` value; older answers send the text itself. */
const healthOf = (endpoint: Json) => {
  const health = endpoint.health ?? endpoint.healthStatus ?? endpoint.overallHealth;
  return typeof health === 'object' && health ? pick(object(health), 'overall') : String(health ?? '').trim();
};

function addresses(endpoint: Json): string {
  const text = [pick(endpoint, 'ipv4Address', 'ipAddress', 'lastKnownIpAddress'), ...[endpoint.ipAddresses, endpoint.ipv4Addresses].flatMap((value) => (Array.isArray(value) ? value.map(String) : []))].join(' ');
  return [...new Set(text.match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g) ?? [])].join(', ');
}

/** The tenant and the address to ask, from the settings or from Sophos itself. */
async function whereTo(settings: ConnectorSettings['sophos'], authorization: Record<string, string>, http: Http): Promise<{ tenantId: string; apiHost: string }> {
  let { tenantId, apiHost } = settings;
  if (!tenantId || !apiHost) {
    const who = object(await json(http, { url: WHOAMI_URL, headers: authorization }, 'Sophos Central', explain));
    if (!tenantId && pick(who, 'idType') && !/tenant/i.test(pick(who, 'idType'))) throw new ConnectorError('This Sophos credential serves several tenants: set the Tenant ID.');
    tenantId ||= pick(who, 'id', 'tenantId');
    apiHost ||= pick(object(who.apiHosts), 'dataRegion', 'endpoint');
  }
  apiHost = apiHost.replace(/\/+$/, '');
  // The token is sent there, so it has to be Sophos.
  if (!tenantId || !/^https:\/\/([a-z0-9-]+\.)*sophos\.com$/i.test(apiHost)) throw new ConnectorError('Sophos Central did not say where this tenant is: set the Tenant ID and API host.');
  return { tenantId, apiHost };
}

export const sophos: Reader<ConnectorSettings['sophos']> = async (settings, secret, http, context) => {
  if (!settings.clientId) throw new ConnectorError('The Sophos Client ID is missing.');
  const token = await signIn(settings.clientId, secret, http);
  const authorization = { authorization: `Bearer ${token}`, accept: 'application/json' };
  const { tenantId, apiHost } = await whereTo(settings, authorization, http);

  const endpoints: Json[] = [];
  const seen = new Set<string>();
  const keys = new Set<string>();
  let next: { key?: string; page?: number } | null = { page: 1 };
  let pages = 0;
  try {
    while (next) {
      if (pages >= MAX_PAGES) throw new ConnectorError('Sophos Central sent more pages than expected.');
      const url = new URL(`${apiHost}/endpoint/v1/endpoints`);
      url.searchParams.set('pageSize', '500');
      if (next.key) url.searchParams.set('pageFromKey', next.key);
      else url.searchParams.set('page', String(next.page));
      const payload = await json(http, { url: url.toString(), headers: { ...authorization, 'x-tenant-id': tenantId } }, 'Sophos Central', explain);
      const list = listOf(payload);
      if (!list) throw new ConnectorError('Sophos Central answered without the list of endpoints.');
      const items = list.map(object);
      const ids = items.map((item) => pick(item, 'id', 'endpointId')).filter(Boolean);
      // A page of devices already received means the paging does not move: the list would be incomplete.
      if (ids.length && ids.every((id) => seen.has(id))) throw new ConnectorError('Sophos Central repeated a page: the list is incomplete and was not used.');
      ids.forEach((id) => seen.add(id));
      endpoints.push(...items);
      pages += 1;
      const paging = object(object(payload).pages);
      const key = pick(paging, 'nextKey') || pick(object(payload), 'nextKey', 'nextPageKey');
      const current: number = Number(paging.current ?? object(payload).page ?? next.page ?? pages);
      if (key && keys.has(key)) throw new ConnectorError('Sophos Central returned the same next-page key twice: the list is incomplete and was not used.');
      if (key) keys.add(key);
      next = context?.firstPageOnly ? null : key ? { key } : Number(paging.total ?? 0) > current ? { page: current + 1 } : null;
    }
  } catch (error) {
    // What was read before the failure is real but incomplete: it is not used, and the message says so.
    if (pages > 0 && error instanceof ConnectorError) throw new ConnectorError(`${error.message} ${endpoints.length} devices over ${pages} page(s) were discarded.`);
    throw error;
  }

  const cutoff = settings.lastSeenDays ? Date.now() - settings.lastSeenDays * DAY : 0;
  const kept = endpoints.filter((endpoint) => {
    const type = typeOf(endpoint);
    if (type !== 'computer' && type !== 'server') return false;
    if (type === 'computer' ? !settings.includeComputers : !settings.includeServers) return false;
    if (cutoff && !(Date.parse(lastSeen(endpoint)) >= cutoff)) return false;
    return !settings.healthStatuses.length || settings.healthStatuses.includes(healthOf(endpoint) as never);
  });
  context?.note?.('received', endpoints.length);
  context?.note?.('kept', kept.length);
  context?.note?.('computers', kept.filter((endpoint) => typeOf(endpoint) === 'computer').length);
  context?.note?.('servers', kept.filter((endpoint) => typeOf(endpoint) === 'server').length);
  return kept.map((endpoint) => {
    const os = endpoint.os;
    return {
      Name: pick(endpoint, 'hostname', 'hostName', 'name', 'deviceName', 'computerName'),
      'Operating System': typeof os === 'object' && os ? pick(object(os), 'name', 'platform', 'caption', 'version') : pick(endpoint, 'os', 'operatingSystem', 'osName', 'platform'),
      'IP address': addresses(endpoint),
      'Last active': lastSeen(endpoint),
    };
  });
};
