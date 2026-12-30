import type { ConnectorSettings } from '../connector-model.js';
import { fromBytes, fromManagedDevice, INTUNE_FIELDS, type ReadOne } from '../technical.js';
import { ConnectorError, type Http, json, type Json, object, pick, type Reader } from './http.js';

/** Intune (Microsoft Graph) and Defender for Endpoint: one application sign-in, two different APIs. */
const GRAPH = 'https://graph.microsoft.com';
const DEFENDER = 'https://api.securitycenter.microsoft.com';
const MAX_PAGES = 200;
const DEFENDER_PAGE = 999;
const DAY = 86_400_000;

async function signIn(app: { tenantId: string; clientId: string }, secret: string, resource: string, system: string, http: Http): Promise<Record<string, string>> {
  if (!app.tenantId || !app.clientId) throw new ConnectorError(`The tenant ID and client ID for ${system} are missing.`);
  const answer = object(await json(http, {
    url: `https://login.microsoftonline.com/${encodeURIComponent(app.tenantId)}/oauth2/v2.0/token`, method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'client_credentials', client_id: app.clientId, client_secret: secret, scope: `${resource}/.default` }).toString(),
  }, system, () => `Microsoft did not accept the sign-in for ${system}. Check the tenant ID, client ID and secret.`));
  const token = pick(answer, 'access_token');
  if (!token) throw new ConnectorError('Microsoft did not give an access token.');
  return { authorization: `Bearer ${token}`, accept: 'application/json' };
}

const refusal = (system: string, permission: string) => (status: number, payload: unknown) => {
  const error = object(object(payload).error);
  // Intune and Defender answer some missing permissions as 401 "Forbidden".
  if (status === 403 || (status === 401 && /forbidden/i.test(`${pick(error, 'code')} ${pick(error, 'message')}`))) {
    return `The application may not read ${system}: it needs ${permission} with admin consent.`;
  }
  if (/license|intune|service.*not.*available/i.test(`${pick(error, 'code')} ${pick(error, 'message')}`)) return `${system} could not be read. Check that the tenant has the licence and the application has the permission.`;
  const message = pick(error, 'message').replace(/Bearer\s+\S+/gi, '[redacted]').slice(0, 300);
  return message ? `${system} refused the request: ${message}` : '';
};

/** What was read before a failure is real but incomplete: it is not used, and the message says so. */
const discarded = (error: unknown, devices: number, pageCount: number) => (pageCount > 0 && error instanceof ConnectorError
  ? new ConnectorError(`${error.message} ${devices} devices over ${pageCount} page(s) were discarded.`) : error);

/** Every page of an OData list, following only links back to the same service. */
async function pages(http: Http, first: string, headers: Record<string, string>, system: string, explain: ReturnType<typeof refusal>, firstPageOnly = false): Promise<{ items: Json[]; next: string }[]> {
  const origin = new URL(first).origin;
  const found: { items: Json[]; next: string }[] = [];
  let url = first;
  try {
    while (url) {
      if (found.length >= MAX_PAGES) throw new ConnectorError(`${system} sent more pages than expected.`);
      if (new URL(url).origin !== origin) throw new ConnectorError(`${system} pointed the next page somewhere else: stopped.`);
      const payload = object(await json(http, { url, headers }, system, explain));
      url = firstPageOnly ? '' : pick(payload, '@odata.nextLink');
      if (!Array.isArray(payload.value)) throw new ConnectorError(`${system} answered without a list.`);
      found.push({ items: payload.value.map(object), next: url });
    }
  } catch (error) {
    throw discarded(error, found.reduce((sum, page) => sum + page.items.length, 0), found.length);
  }
  return found;
}

const intunePlatform = (os: string) => {
  if (/windows/i.test(os)) return 'windows';
  if (/ipad|ios/i.test(os)) return 'ios';
  if (/mac\s*os/i.test(os)) return 'macos';
  if (/android/i.test(os)) return 'android';
  return /linux/i.test(os) ? 'linux' : 'other';
};

export const intune: Reader<ConnectorSettings['intune']> = async (settings, secret, http, context) => {
  const headers = await signIn(settings, secret, GRAPH, 'Intune', http);
  const fields = 'id,deviceName,managedDeviceName,azureADDeviceId,userPrincipalName,emailAddress,operatingSystem,osVersion,lastSyncDateTime,serialNumber,manufacturer,model,totalStorageSpaceInBytes,wiFiMacAddress';
  const list = await pages(http, `${GRAPH}/v1.0/deviceManagement/managedDevices?$select=${fields}&$top=999`, headers, 'Intune', refusal('Intune', 'DeviceManagementManagedDevices.Read.All'), context?.firstPageOnly);
  const all = list.flatMap((page) => page.items);
  const kept = all.filter((device) => settings.platforms.includes(intunePlatform(pick(device, 'operatingSystem')) as never));
  context?.note?.('received', all.length);
  context?.note?.('kept', kept.length);
  return kept.map((device) => ({
    'Device name': pick(device, 'deviceName', 'managedDeviceName'), OS: pick(device, 'operatingSystem'), 'OS version': pick(device, 'osVersion'),
    'Primary user UPN': pick(device, 'userPrincipalName', 'emailAddress'), 'Last check-in': pick(device, 'lastSyncDateTime'), 'Serial number': pick(device, 'serialNumber'),
    'Device ID': pick(device, 'id'), Manufacturer: pick(device, 'manufacturer'), Model: pick(device, 'model'), 'Wi-Fi MAC': pick(device, 'wiFiMacAddress'), Storage: fromBytes(pick(device, 'totalStorageSpaceInBytes')),
  }));
};

/** Asks Intune about one device at a time: its memory is not in the list. */
export async function intuneDevices(settings: ConnectorSettings['intune'], secret: string, http: Http): Promise<ReadOne> {
  const headers = await signIn(settings, secret, GRAPH, 'Intune', http);
  return async (ref) => fromManagedDevice(object(await json(http, { url: `${GRAPH}/v1.0/deviceManagement/managedDevices/${encodeURIComponent(ref)}?$select=${INTUNE_FIELDS}`, headers }, 'Intune', refusal('Intune', 'DeviceManagementManagedDevices.Read.All'))));
}

// Defender names a Linux machine by its distribution as often as "Linux".
const LINUX = /linux|^(ubuntu|debian|centos|fedora|redhat|rhel|suse|opensuse|sles|rocky|alma|mariner)/i;
const defenderPlatform = (platform: string) => {
  if (/^windowsserver/i.test(platform)) return 'windowsServer';
  if (/^windows(\d|client|$)/i.test(platform)) return 'windowsClient';
  if (/mac\s*os/i.test(platform)) return 'macos';
  return LINUX.test(platform) ? 'linux' : 'other';
};

/** A status Defender does not give, or one that is not known, never counts as onboarded. */
function onboarding(machine: Json): string {
  const raw = pick(machine, 'onboardingStatus').toLowerCase();
  return ['onboarded', 'canBeOnboarded', 'unsupported', 'insufficientInfo'].find((value) => value.toLowerCase() === raw) ?? 'unknown';
}

/** Why a machine does not count, by the filters; empty when it does. The words are V7's: they are shown to the administrator. */
export function exclusions(machine: Json, filters: ConnectorSettings['defender'], now = Date.now()): string[] {
  const has = (list: readonly string[], value: string) => list.includes(value);
  const reasons: string[] = [];
  if (!has(filters.onboardingStatuses, onboarding(machine))) reasons.push(`onboardingStatus=${pick(machine, 'onboardingStatus') || 'missing'}`);
  if (!has(filters.osPlatforms, defenderPlatform(pick(machine, 'osPlatform')))) reasons.push(`osPlatform=${pick(machine, 'osPlatform') || 'missing'}`);
  if (filters.lastSeenDays && !(Date.parse(pick(machine, 'lastSeen')) >= now - filters.lastSeenDays * DAY)) reasons.push(`lastSeen=${pick(machine, 'lastSeen') || 'missing'} (older than ${filters.lastSeenDays} days)`);
  if (filters.healthStatuses.length && !has(filters.healthStatuses, pick(machine, 'healthStatus'))) reasons.push(`healthStatus=${pick(machine, 'healthStatus') || 'missing'}`);
  if (filters.includeRbacGroups.length && !has(filters.includeRbacGroups, pick(machine, 'rbacGroupName'))) reasons.push(`rbacGroup=${pick(machine, 'rbacGroupName') || 'none'}`);
  const tags = Array.isArray(machine.machineTags) ? machine.machineTags.map((tag) => String(tag).trim()) : [];
  if (filters.includeTags.length && !filters.includeTags.some((tag) => has(tags, tag))) reasons.push('missing required tag');
  if (filters.excludeTags.some((tag) => has(tags, tag))) reasons.push('has excluded tag');
  return reasons;
}
export const countsForDefender = (machine: Json, filters: ConnectorSettings['defender'], now = Date.now()) => exclusions(machine, filters, now).length === 0;

/** The key of a reason without its value: "osPlatform=Ubuntu" counts under "osPlatform". */
const reasonKey = (reason: string) => reason.replace(/=.*$/, '').replace(/\s*\(.*$/, '');

async function allMachines(settings: ConnectorSettings['defender'], secret: string, http: Http, firstPageOnly: boolean): Promise<Json[]> {
  const headers = await signIn(settings, secret, DEFENDER, 'Defender', http);
  const explain = refusal('Defender', 'Machine.Read.All');
  const machines = new Map<string, Json>();
  let url = `${DEFENDER}/api/machines?$top=${DEFENDER_PAGE}`;
  for (let round = 0; url; round += 1) {
    if (round >= MAX_PAGES) throw new ConnectorError('Defender sent more pages than expected.');
    let list;
    try {
      list = await pages(http, url, headers, 'Defender', explain, firstPageOnly);
    } catch (error) {
      throw discarded(error, machines.size, round);
    }
    let fresh = 0;
    for (const machine of list.flatMap((page) => page.items)) {
      const key = pick(machine, 'id', 'computerDnsName');
      if (!machines.has(key)) fresh += 1;
      machines.set(key, machine);
    }
    // This list does not always give a next link: a full last page may have more behind it.
    const last = list.at(-1)!;
    const more = !firstPageOnly && !last.next && last.items.length >= DEFENDER_PAGE;
    // A full page of machines already received: the paging does not move, so what is left is unknown.
    if (more && !fresh) throw discarded(new ConnectorError('Defender repeated a page: the list is incomplete and was not used.'), machines.size, round + 1);
    url = more ? `${DEFENDER}/api/machines?$top=${DEFENDER_PAGE}&$skip=${machines.size}` : '';
  }
  return [...machines.values()];
}

export const defender: Reader<ConnectorSettings['defender']> = async (settings, secret, http, context) => {
  const machines = await allMachines(settings, secret, http, context?.firstPageOnly ?? false);
  const rows: { 'Device name': string; 'OS Platform': string; 'Last Seen': string }[] = [];
  const reasons = new Map<string, number>();
  const platforms = new Map<string, number>();
  for (const machine of machines) {
    const why = exclusions(machine, settings);
    const name = pick(machine, 'computerDnsName');
    if (!why.length && name) {
      rows.push({ 'Device name': name, 'OS Platform': pick(machine, 'osPlatform'), 'Last Seen': pick(machine, 'lastSeen') });
      continue;
    }
    for (const key of new Set((why.length ? why : ['missing device name']).map(reasonKey))) reasons.set(key, (reasons.get(key) ?? 0) + 1);
    // Which platforms were left out is what explains "Defender shows it, the report says it is missing".
    if (why.some((reason) => reason.startsWith('osPlatform='))) {
      const platform = pick(machine, 'osPlatform') || 'missing';
      platforms.set(platform, (platforms.get(platform) ?? 0) + 1);
    }
  }
  context?.note?.('received', machines.length);
  context?.note?.('kept', rows.length);
  for (const [key, count] of reasons) context?.note?.(`excluded:${key}`, count);
  for (const [key, count] of platforms) context?.note?.(`platform:${key}`, count);
  return rows;
};

/** What Defender says about one device and which filter would leave it out: why a protected machine shows as missing. */
export async function lookupDefender(settings: ConnectorSettings['defender'], secret: string, http: Http, term: string) {
  if (!/^[A-Za-z0-9._-]{2,63}$/.test(term)) throw new ConnectorError('The device name has 2 to 63 letters, digits, dots, dashes or underscores.');
  const headers = await signIn(settings, secret, DEFENDER, 'Defender', http);
  const url = new URL(`${DEFENDER}/api/machines`);
  url.searchParams.set('$filter', `startswith(computerDnsName,'${term.toLowerCase()}')`);
  url.searchParams.set('$top', '50');
  const [page] = await pages(http, url.toString(), headers, 'Defender', refusal('Defender', 'Machine.Read.All'), true);
  return page!.items.map((machine) => ({
    name: pick(machine, 'computerDnsName'), osPlatform: pick(machine, 'osPlatform'), onboardingStatus: pick(machine, 'onboardingStatus'), healthStatus: pick(machine, 'healthStatus'),
    lastSeen: pick(machine, 'lastSeen'), rbacGroup: pick(machine, 'rbacGroupName'), included: exclusions(machine, settings).length === 0, excludedBecause: exclusions(machine, settings),
  }));
}
