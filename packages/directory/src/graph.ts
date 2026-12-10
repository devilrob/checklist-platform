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

  private async call(method: 'GET' | 'POST', path: string, body?: unknown) {
    const response = await this.http(`${this.options.api ?? 'https://graph.microsoft.com/v1.0'}${path}`, {
      method,
      headers: { authorization: `Bearer ${await this.bearer()}`, 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    });
    const text = await response.text();
    let json: { id?: string; error?: { message?: string } } = {};
    try {
      json = text ? JSON.parse(text) : {};
    } catch {
      // Not JSON: the status says enough.
    }
    return { status: response.status, json };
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
