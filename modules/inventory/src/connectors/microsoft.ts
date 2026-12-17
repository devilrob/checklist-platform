import type { ConnectorSettings } from '../connector-model.js';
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
  // Intune answers some missing permissions as 401 "Forbidden".
  if (status === 403 || (status === 401 && /forbidden/i.test(`${pick(error, 'code')} ${pick(error, 'message')}`))) {
    return `The application may not read ${system}: it needs ${permission} with admin consent.`;
  }
  const message = pick(error, 'message').replace(/Bearer\s+\S+/gi, '[redacted]').slice(0, 300);
  return message ? `${system} refused the request: ${message}` : '';
};

/** Every page of an OData list, following only links back to the same service. */
async function pages(http: Http, first: string, headers: Record<string, string>, system: string, explain: ReturnType<typeof refusal>): Promise<{ items: Json[]; next: string }[]> {
  const origin = new URL(first).origin;
  const found: { items: Json[]; next: string }[] = [];
  let url = first;
  while (url) {
    if (found.length >= MAX_PAGES) throw new ConnectorError(`${system} sent more pages than expected.`);
    if (new URL(url).origin !== origin) throw new ConnectorError(`${system} pointed the next page somewhere else: stopped.`);
    const payload = object(await json(http, { url, headers }, system, explain));
    url = pick(payload, '@odata.nextLink');
    if (!Array.isArray(payload.value)) throw new ConnectorError(`${system} answered without a list.`);
    found.push({ items: payload.value.map(object), next: url });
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

export const intune: Reader<ConnectorSettings['intune']> = async (settings, secret, http) => {
  const headers = await signIn(settings, secret, GRAPH, 'Intune', http);
  const fields = 'id,deviceName,managedDeviceName,userPrincipalName,emailAddress,operatingSystem,osVersion,lastSyncDateTime,serialNumber';
  const list = await pages(http, `${GRAPH}/v1.0/deviceManagement/managedDevices?$select=${fields}&$top=999`, headers, 'Intune', refusal('Intune', 'DeviceManagementManagedDevices.Read.All'));
  return list.flatMap((page) => page.items)
    .filter((device) => settings.platforms.includes(intunePlatform(pick(device, 'operatingSystem')) as never))
    .map((device) => ({
      'Device name': pick(device, 'deviceName', 'managedDeviceName'), OS: pick(device, 'operatingSystem'), 'OS version': pick(device, 'osVersion'),
      'Primary user UPN': pick(device, 'userPrincipalName', 'emailAddress'), 'Last check-in': pick(device, 'lastSyncDateTime'), 'Serial number': pick(device, 'serialNumber'),
    }));
};

// Defender names a Linux machine by its distribution as often as "Linux".
const LINUX = /linux|^(ubuntu|debian|centos|fedora|redhat|rhel|suse|opensuse|sles|rocky|alma|mariner)/i;
const defenderPlatform = (platform: string) => {
  if (/^windowsserver/i.test(platform)) return 'windowsServer';
  if (/^windows(\d|client|$)/i.test(platform)) return 'windowsClient';
  if (/mac\s*os/i.test(platform)) return 'macos';
  return LINUX.test(platform) ? 'linux' : 'other';
};

function onboarding(machine: Json): string {
  const raw = pick(machine, 'onboardingStatus').toLowerCase();
  return ['onboarded', 'canBeOnboarded', 'unsupported', 'insufficientInfo'].find((value) => value.toLowerCase() === raw) ?? 'unknown';
}

/** Whether a machine counts, by the filters. A status Defender does not give never counts as onboarded. */
export function countsForDefender(machine: Json, filters: ConnectorSettings['defender'], now = Date.now()): boolean {
  const has = (list: readonly string[], value: string) => list.includes(value);
  if (!has(filters.onboardingStatuses, onboarding(machine)) || !has(filters.osPlatforms, defenderPlatform(pick(machine, 'osPlatform')))) return false;
  if (filters.lastSeenDays && !(Date.parse(pick(machine, 'lastSeen')) >= now - filters.lastSeenDays * DAY)) return false;
  if (filters.healthStatuses.length && !has(filters.healthStatuses, pick(machine, 'healthStatus'))) return false;
  if (filters.includeRbacGroups.length && !has(filters.includeRbacGroups, pick(machine, 'rbacGroupName'))) return false;
  const tags = Array.isArray(machine.machineTags) ? machine.machineTags.map((tag) => String(tag).trim()) : [];
  if (filters.includeTags.length && !filters.includeTags.some((tag) => has(tags, tag))) return false;
  return !filters.excludeTags.some((tag) => has(tags, tag));
}

export const defender: Reader<ConnectorSettings['defender']> = async (settings, secret, http) => {
  const headers = await signIn(settings, secret, DEFENDER, 'Defender', http);
  const explain = refusal('Defender', 'Machine.Read.All');
  const machines = new Map<string, Json>();
  let url = `${DEFENDER}/api/machines?$top=${DEFENDER_PAGE}`;
  for (let round = 0; url; round += 1) {
    if (round >= MAX_PAGES) throw new ConnectorError('Defender sent more pages than expected.');
    const list = await pages(http, url, headers, 'Defender', explain);
    let fresh = 0;
    for (const machine of list.flatMap((page) => page.items)) {
      const key = pick(machine, 'id', 'computerDnsName');
      if (!machines.has(key)) fresh += 1;
      machines.set(key, machine);
    }
    // This list does not always give a next link: a full last page may have more behind it.
    const last = list.at(-1)!;
    const more = !last.next && last.items.length >= DEFENDER_PAGE;
    // A full page of machines already received: the paging does not move, so what is left is unknown.
    if (more && !fresh) throw new ConnectorError('Defender repeated a page: the list is incomplete and was not used.');
    url = more ? `${DEFENDER}/api/machines?$top=${DEFENDER_PAGE}&$skip=${machines.size}` : '';
  }
  return [...machines.values()].filter((machine) => countsForDefender(machine, settings))
    .map((machine) => ({ 'Device name': pick(machine, 'computerDnsName'), 'OS Platform': pick(machine, 'osPlatform'), 'Last Seen': pick(machine, 'lastSeen') }));
};
