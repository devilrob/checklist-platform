/** Adding a person to cloud groups through Microsoft Graph (application permission GroupMember.ReadWrite.All). */

export type GraphOutcome =
  | { result: 'added' | 'already' }
  /** The account is not in the cloud yet (synchronization has not run): worth trying again later. */
  | { result: 'wait'; reason: string }
  /** Retrying would not help. */
  | { result: 'refused'; reason: string };

export interface GraphOptions {
  tenantId: string;
  clientId: string;
  clientSecret: string;
  /** Replaceable so tests never reach the network. */
  fetch?: typeof fetch;
  login?: string;
  api?: string;
}

const GUID = /^[0-9a-fA-F-]{36}$/;
/** How long explaining inherited groups may take in all. */
const THROUGH_MS = 10_000;

export interface CloudGroup {
  id: string;
  name: string;
  /** Microsoft 365 group, cloud security group, mail-enabled security group, distribution list or unknown. */
  type: 'M365Group' | 'CloudSecurityGroup' | 'MailEnabledSecurityGroup' | 'DistributionList' | 'Unknown';
  /** The group's membership follows a rule, so it cannot be changed one person at a time. */
  dynamic: boolean;
  /** Mastered in the on-premises directory: it can only be corrected there. */
  syncedFromAd: boolean;
}

export interface CloudMemberships {
  userId: string;
  upn: string;
  /** Groups the user is a direct member of. */
  direct: string[];
  /** Every group, direct or inherited. */
  groups: CloudGroup[];
  /** Whether the account may sign in, and how many licenses it holds; null when Microsoft did not say. */
  enabled?: boolean | null;
  licenses?: number | null;
  /** For a group held through others: which direct groups lead to it (ids). */
  through?: Record<string, string[]>;
}

interface RawGroup { id?: string; displayName?: string; groupTypes?: string[]; mailEnabled?: boolean; securityEnabled?: boolean; membershipRule?: string | null; onPremisesSyncEnabled?: boolean | null }

const typeOf = (group: RawGroup): CloudGroup['type'] => {
  if (group.groupTypes?.includes('Unified')) return 'M365Group';
  if (group.mailEnabled && group.securityEnabled) return 'MailEnabledSecurityGroup';
  if (group.mailEnabled) return 'DistributionList';
  if (group.securityEnabled) return 'CloudSecurityGroup';
  return 'Unknown';
};

const fromRaw = (group: RawGroup & { id: string }): CloudGroup => ({
  id: group.id, name: group.displayName ?? group.id, type: typeOf(group),
  dynamic: Boolean(group.membershipRule?.trim()) || Boolean(group.groupTypes?.includes('DynamicMembership')), syncedFromAd: group.onPremisesSyncEnabled === true,
});

export class GraphClient {
  private token: { value: string; until: number } | null = null;
  private readonly http: typeof fetch;

  constructor(private readonly options: GraphOptions) {
    this.http = options.fetch ?? fetch;
  }

  private async bearer(): Promise<string> {
    if (this.token && this.token.until > Date.now() + 60_000) return this.token.value;
    const login = this.options.login ?? 'https://login.microsoftonline.com';
    const response = await this.http(`${login}/${encodeURIComponent(this.options.tenantId)}/oauth2/v2.0/token`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: this.options.clientId, client_secret: this.options.clientSecret, scope: 'https://graph.microsoft.com/.default', grant_type: 'client_credentials',
      }),
      signal: AbortSignal.timeout(30_000),
    });
    const body = (await response.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error_description?: string };
    if (!response.ok || !body.access_token) throw new Error(`Microsoft sign-in was refused (${response.status}).`);
    this.token = { value: body.access_token, until: Date.now() + (body.expires_in ?? 600) * 1000 };
    return this.token.value;
  }

  private async call(method: 'GET' | 'POST' | 'DELETE', path: string, body?: unknown) {
    const response = await this.http(`${this.options.api ?? 'https://graph.microsoft.com/v1.0'}${path}`, {
      method,
      headers: { authorization: `Bearer ${await this.bearer()}`, 'content-type': 'application/json', ConsistencyLevel: 'eventual' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    });
    const text = await response.text();
    let json: { id?: string; accountEnabled?: boolean; assignedLicenses?: unknown[]; value?: RawGroup[]; '@odata.nextLink'?: string; error?: { message?: string } } = {};
    try {
      json = text ? JSON.parse(text) : {};
    } catch {
      // Not JSON: the status says enough.
    }
    return { status: response.status, json };
  }

  /** Pages of a collection, followed to the end (at most ten pages). */
  private async collect(path: string): Promise<{ status: number; items: RawGroup[] }> {
    const items: RawGroup[] = [];
    let next: string | null = path;
    for (let page = 0; next && page < 10; page += 1) {
      const response: { status: number; json: { value?: RawGroup[]; '@odata.nextLink'?: string } } = await this.call('GET', next);
      if (response.status !== 200) return { status: response.status, items: [] };
      items.push(...(response.json.value ?? []));
      const link = response.json['@odata.nextLink'];
      next = link ? link.replace(this.options.api ?? 'https://graph.microsoft.com/v1.0', '') : null;
    }
    if (next) throw new Error('Microsoft returned more groups than can be read safely.');
    return { status: 200, items };
  }

  /**
   * Null when the user is not in the cloud. Throws when Microsoft cannot be asked. `explain` also asks through which direct
   * groups the inherited ones come: more requests, only worth it when a person is going to read the answer.
   */
  async memberships(upn: string, { explain = false }: { explain?: boolean } = {}): Promise<CloudMemberships | null> {
    const user = await this.call('GET', `/users/${encodeURIComponent(upn)}?$select=id,userPrincipalName,accountEnabled,assignedLicenses`);
    if (user.status === 404) return null;
    if (user.status !== 200 || !user.json.id) throw new Error(`Microsoft could not look the user up (${user.status}).`);
    const select = '$select=id,displayName,groupTypes,mailEnabled,securityEnabled,membershipRule,onPremisesSyncEnabled&$top=100&$count=true';
    const direct = await this.collect(`/users/${user.json.id}/memberOf/microsoft.graph.group?${select}`);
    const all = await this.collect(`/users/${user.json.id}/transitiveMemberOf/microsoft.graph.group?${select}`);
    if (direct.status !== 200 || all.status !== 200) throw new Error(`Microsoft could not list the groups (${direct.status === 200 ? all.status : direct.status}).`);
    const known = new Map<string, CloudGroup>();
    for (const group of [...all.items, ...direct.items]) {
      if (!group.id) continue;
      known.set(group.id.toLowerCase(), fromRaw({ ...group, id: group.id }));
    }
    const held = direct.items.flatMap((group) => (group.id ? [group.id] : []));
    return {
      userId: user.json.id, upn, direct: held, groups: [...known.values()],
      enabled: user.json.accountEnabled ?? null, licenses: user.json.assignedLicenses?.length ?? null,
      through: explain ? await this.through(held, [...known.keys()].filter((id) => !held.some((direct) => direct.toLowerCase() === id))) : {},
    };
  }

  /** Which direct groups each inherited one comes through. Only explains: what cannot be read is left unexplained. */
  private async through(direct: string[], inherited: string[]): Promise<Record<string, string[]>> {
    const wanted = new Set(inherited);
    const found: Record<string, string[]> = {};
    if (!wanted.size) return found;
    const asked = direct.slice(0, 40);
    let over = false;
    const ask = async () => {
      // A few at a time, and no new ones once the time is up.
      for (let start = 0; start < asked.length && !over; start += 5) {
        await Promise.all(asked.slice(start, start + 5).map(async (id) => {
          const parents = await this.collect(`/groups/${id}/transitiveMemberOf/microsoft.graph.group?$select=id&$top=100`).catch(() => null);
          for (const parent of parents?.items ?? []) {
            const key = parent.id?.toLowerCase();
            if (!over && key && wanted.has(key)) found[key] = [...(found[key] ?? []), id];
          }
        }));
      }
    };
    let timer: NodeJS.Timeout | undefined;
    await Promise.race([ask(), new Promise<void>((done) => { timer = setTimeout(done, THROUGH_MS); })]);
    over = true;
    clearTimeout(timer);
    return found;
  }

  /** One group by its identifier, or null when there is none. */
  async group(groupId: string): Promise<CloudGroup | null> {
    if (!GUID.test(groupId)) return null;
    const found = await this.call('GET', `/groups/${groupId}?$select=id,displayName,groupTypes,mailEnabled,securityEnabled,membershipRule,onPremisesSyncEnabled`);
    if (found.status === 404) return null;
    if (found.status !== 200 || !found.json.id) throw new Error(`Microsoft could not look the group up (${found.status}).`);
    return fromRaw({ ...(found.json as RawGroup), id: found.json.id });
  }

  /** Groups whose name contains the text, to choose from instead of typing an identifier. Only reads. */
  async searchGroups(query: string, limit = 25): Promise<CloudGroup[]> {
    // The search expression is quoted: quotes and backslashes inside would end it early.
    const text = query.replace(/["\\]/g, ' ').trim().slice(0, 100);
    if (text.length < 2) return [];
    const select = '$select=id,displayName,groupTypes,mailEnabled,securityEnabled,membershipRule,onPremisesSyncEnabled';
    const search = encodeURIComponent(`"displayName:${text}"`);
    const found = await this.call('GET', `/groups?${select}&$search=${search}&$top=${Math.min(Math.max(limit, 1), 50)}&$count=true`);
    if (found.status !== 200) throw new Error(`Microsoft could not search groups (${found.status}).`);
    return (found.json.value ?? []).flatMap((group) => (group.id ? [fromRaw({ ...group, id: group.id })] : []));
  }

  /** Removes the person from the group. A person who was not a member counts as done. */
  async removeMember(upn: string, groupId: string): Promise<GraphOutcome> {
    if (!GUID.test(groupId)) return { result: 'refused', reason: 'The group has no valid identifier.' };
    const user = await this.call('GET', `/users/${encodeURIComponent(upn)}?$select=id`);
    if (user.status === 404) return { result: 'already' };
    if (user.status === 429 || user.status >= 500) return { result: 'wait', reason: `Microsoft answered ${user.status}.` };
    if (user.status !== 200 || !user.json.id) return { result: 'refused', reason: `Microsoft could not look the user up (${user.status}).` };
    const removed = await this.call('DELETE', `/groups/${groupId}/members/${user.json.id}/$ref`);
    if (removed.status === 204 || removed.status === 200) return { result: 'added' };
    if (removed.status === 404) return { result: 'already' };
    if (removed.status === 429 || removed.status >= 500) return { result: 'wait', reason: `Microsoft answered ${removed.status}.` };
    return { result: 'refused', reason: `Microsoft refused (${removed.status}): ${removed.json.error?.message ?? ''}`.slice(0, 300) };
  }

  /** Adds the person (by UPN) to the group. Never throws for what Graph answers; only for a network or sign-in failure. */
  async addMember(upn: string, groupId: string): Promise<GraphOutcome> {
    if (!GUID.test(groupId)) return { result: 'refused', reason: 'The group has no valid identifier.' };
    const user = await this.call('GET', `/users/${encodeURIComponent(upn)}?$select=id`);
    if (user.status === 404) return { result: 'wait', reason: 'The account is not in Microsoft 365 yet.' };
    if (user.status === 429 || user.status >= 500) return { result: 'wait', reason: `Microsoft answered ${user.status}.` };
    if (user.status !== 200 || !user.json.id) return { result: 'refused', reason: `Microsoft could not look the user up (${user.status}).` };
    const added = await this.call('POST', `/groups/${groupId}/members/$ref`, { '@odata.id': `https://graph.microsoft.com/v1.0/directoryObjects/${user.json.id}` });
    if (added.status === 204 || added.status === 200) return { result: 'added' };
    const message = added.json.error?.message ?? '';
    if (added.status === 400 && /already exist/i.test(message)) return { result: 'already' };
    if (added.status === 404 || added.status === 429 || added.status >= 500) return { result: 'wait', reason: `Microsoft answered ${added.status}.` };
    return { result: 'refused', reason: `Microsoft refused (${added.status}): ${message}`.slice(0, 300) };
  }
}
