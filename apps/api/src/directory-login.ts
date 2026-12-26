import { Client, InvalidCredentialsError, StrongAuthRequiredError } from 'ldapts';

export interface DirectoryLoginConfig {
  enabled: boolean;
  controller: string;
  port: number | null;
  security: 'ldaps' | 'starttls' | 'none';
  /** The name in the certificate when it is not the controller's; empty when it is. */
  certificateName: string;
  baseDn: string;
  bindUser: string;
  caCertificate: string | null;
}

export type DirectoryLoginFailure = 'invalid_credentials' | 'account_disabled' | 'account_locked' | 'password_expired' | 'account_expired' | 'not_authorized' | 'no_groups' | 'local_account'
  | 'unreachable' | 'certificate' | 'encryption_required' | 'service_account' | 'lookup_failed';

/** Not the person's fault: an administrator has to look at the settings or at the server. */
export const SETTINGS_PROBLEMS: readonly DirectoryLoginFailure[] = ['unreachable', 'certificate', 'encryption_required', 'service_account', 'lookup_failed'];

export class DirectoryLoginError extends Error {
  constructor(readonly code: DirectoryLoginFailure) {
    super(code);
  }
}

export interface DirectoryPerson {
  displayName: string;
  email: string;
  /** Of the group addresses asked about, the ones this person belongs to, directly or through nested groups. */
  matched: string[];
}

/** Why nobody was found: no such person, more than one, or one outside the part of the directory it looks in (and where). */
export interface DirectoryMissing { why: 'nobody' | 'several' | 'elsewhere'; at: string }

export interface DirectoryGroup { dn: string; name: string; description: string }

/** Checks a person's password against the company directory and says which of the given groups they are in. */
export interface DirectoryLogin {
  authenticate(config: DirectoryLoginConfig, serviceSecret: string, username: string, password: string, groupDns: string[]): Promise<DirectoryPerson>;
  /** Proves that the settings work, and says what the directory knows of one person without asking for their password. */
  test(config: DirectoryLoginConfig, serviceSecret: string, username: string, groupDns: string[]): Promise<{ baseDn: string; person: DirectoryPerson | null; missing: DirectoryMissing | null }>;
  /** Groups whose name has this text, the first ones. */
  searchGroups(config: DirectoryLoginConfig, serviceSecret: string, wanted: string): Promise<DirectoryGroup[]>;
}

/** What Active Directory puts in a failed bind: "data 52e" for a wrong password, and so on. */
const SUBCODES: Record<string, DirectoryLoginFailure> = {
  '525': 'invalid_credentials', '52e': 'invalid_credentials', '530': 'account_disabled', '531': 'account_disabled', '533': 'account_disabled',
  '532': 'password_expired', '568': 'account_locked', '701': 'account_expired', '773': 'password_expired', '775': 'account_locked',
};

export function failureOf(error: unknown): DirectoryLoginFailure {
  const text = error instanceof Error ? error.message : '';
  const code = /data ([0-9a-f]{3})/i.exec(text)?.[1]?.toLowerCase();
  if (code && SUBCODES[code]) return SUBCODES[code]!;
  if (error instanceof InvalidCredentialsError) return 'invalid_credentials';
  if (error instanceof StrongAuthRequiredError) return 'encryption_required';
  const reason = String((error as { code?: unknown } | null)?.code ?? '');
  return /^(UNABLE_TO_|SELF_SIGNED|DEPTH_ZERO|CERT_|ERR_TLS_CERT)/.test(reason) ? 'certificate' : 'unreachable';
}

/** Escapes what a person typed so it is read as text inside a filter (RFC 4515). */
export const escapeFilter = (value: string): string =>
  value.replace(/[\\*()\0]/g, (char) => `\\${char.charCodeAt(0).toString(16).padStart(2, '0')}`);

const looksLikeAddress = (host: string) => /^[\d.]+$/.test(host) || host.includes(':');

function tlsFor(config: DirectoryLoginConfig) {
  return {
    ...(config.caCertificate && { ca: config.caCertificate }),
    // The name the certificate must have, unless the controller was typed as an address and no other name was given.
    ...(config.certificateName ? { servername: config.certificateName } : !looksLikeAddress(config.controller) && { servername: config.controller }),
  };
}

async function open(config: DirectoryLoginConfig): Promise<Client> {
  const ldaps = config.security === 'ldaps';
  const port = config.port ?? (ldaps ? 636 : 389);
  const tlsOptions = tlsFor(config);
  const client = new Client({ url: `${ldaps ? 'ldaps' : 'ldap'}://${config.controller}:${port}`, timeout: 20_000, connectTimeout: 10_000, ...(ldaps && { tlsOptions }) });
  if (config.security === 'starttls') {
    try {
      await client.startTLS(tlsOptions);
    } catch (error) {
      await client.unbind().catch(() => undefined);
      throw error;
    }
  }
  return client;
}

const text = (value: unknown): string => (Array.isArray(value) ? String(value[0] ?? '') : typeof value === 'string' ? value : '');

/** The domain a base address stands for: `DC=example,DC=com` is `example.com`. */
export const domainOf = (baseDn: string): string => [...baseDn.matchAll(/(?:^|,)\s*DC=([^,]+)/gi)].map((part) => part[1]!.trim()).join('.').toLowerCase();

/** What to look a person up by: an address, or a username with or without the short name of the domain in front. */
export function personFilter(typed: string): string {
  const who = escapeFilter(typed.includes('@') ? typed : typed.slice(typed.lastIndexOf('\\') + 1));
  return `(&(objectCategory=person)(objectClass=user)${typed.includes('@') ? `(|(userPrincipalName=${who})(mail=${who})(proxyAddresses=smtp:${who}))` : `(sAMAccountName=${who})`})`;
}

export class LdapDirectoryLogin implements DirectoryLogin {
  async authenticate(config: DirectoryLoginConfig, serviceSecret: string, username: string, password: string, groupDns: string[]): Promise<DirectoryPerson> {
    // Empty passwords are an anonymous bind to many servers, which "succeeds".
    if (!password) throw new DirectoryLoginError('invalid_credentials');
    const found = await this.asService(config, serviceSecret, (client) => this.look(client, config, username, groupDns));
    if ('why' in found) throw new DirectoryLoginError('invalid_credentials');
    // Bound by its own address in the directory: people type a username or an email, and neither has to be the name they sign in with.
    await this.bound(config, found.dn, password, async () => undefined);
    return found.person;
  }

  test(config: DirectoryLoginConfig, serviceSecret: string, username: string, groupDns: string[]) {
    return this.asService(config, serviceSecret, async (client) => {
      await client.search(config.baseDn, { scope: 'base', attributes: ['dn'] });
      if (!username) return { baseDn: config.baseDn, person: null, missing: null };
      const found = await this.look(client, config, username, groupDns);
      if (!('why' in found)) return { baseDn: config.baseDn, person: found.person, missing: null };
      return { baseDn: config.baseDn, person: null, missing: found.why === 'nobody' ? await this.elsewhere(client, config, username) : found };
    });
  }

  /** Looks once more in the whole domain, to say that the person exists but outside the part chosen in the settings. */
  private async elsewhere(client: Client, config: DirectoryLoginConfig, username: string): Promise<DirectoryMissing> {
    const nobody: DirectoryMissing = { why: 'nobody', at: '' };
    try {
      const root = text((await client.search('', { scope: 'base', attributes: ['defaultNamingContext'] })).searchEntries[0]?.['defaultNamingContext']);
      if (!root || root.toLowerCase() === config.baseDn.toLowerCase()) return nobody;
      const [entry] = await this.entries(client, root, username);
      return entry ? { why: 'elsewhere', at: entry.dn } : nobody;
    } catch {
      return nobody; // An extra hint: a server that does not give it changes nothing.
    }
  }

  searchGroups(config: DirectoryLoginConfig, serviceSecret: string, wanted: string): Promise<DirectoryGroup[]> {
    return this.asService(config, serviceSecret, async (client) => {
      const name = escapeFilter(wanted);
      // One page: a size limit would make the server answer an error when there are more.
      for await (const page of client.searchPaginated(config.baseDn, { scope: 'sub', filter: `(&(objectCategory=group)(|(cn=*${name}*)(sAMAccountName=*${name}*)))`, attributes: ['cn', 'description'], paged: { pageSize: 25 } })) {
        return page.searchEntries.map((entry) => ({ dn: entry.dn, name: text(entry['cn']), description: text(entry['description']) }));
      }
      return [];
    });
  }

  private async entries(client: Client, baseDn: string, typed: string) {
    const search = async (who: string) => (await client.search(baseDn, { scope: 'sub', filter: personFilter(who), attributes: ['displayName', 'mail', 'userPrincipalName', 'sAMAccountName'] })).searchEntries;
    const found = await search(typed);
    const at = typed.lastIndexOf('@');
    // Active Directory takes username@domain from everybody, also from who has another address written in their account.
    return found.length === 0 && at > 0 && typed.slice(at + 1).toLowerCase() === domainOf(baseDn) ? search(typed.slice(0, at)) : found;
  }

  private async look(client: Client, config: DirectoryLoginConfig, username: string, groupDns: string[]): Promise<{ dn: string; person: DirectoryPerson } | DirectoryMissing> {
    const searchEntries = await this.entries(client, config.baseDn, username);
    // An address can be the mail of one person and the sign-in name of another: the sign-in name wins, and two of the same kind are nobody.
    const exact = searchEntries.filter((entry) => text(entry['userPrincipalName']).toLowerCase() === username.toLowerCase());
    const entry = exact.length === 1 ? exact[0] : searchEntries.length === 1 ? searchEntries[0] : undefined;
    if (!entry) return { why: searchEntries.length ? 'several' : 'nobody', at: '' };
    const matched: string[] = [];
    for (const group of groupDns) {
      // 1.2.840.113556.1.4.1941 follows nested groups. Asked of this one person, so the answer is them or nobody.
      const hit = await client.search(entry.dn, { scope: 'base', filter: `(memberOf:1.2.840.113556.1.4.1941:=${escapeFilter(group)})`, attributes: ['dn'] });
      if (hit.searchEntries.length > 0) matched.push(group);
    }
    const account = text(entry['sAMAccountName']);
    const email = text(entry['mail']) || text(entry['userPrincipalName']) || `${account}@${domainOf(config.baseDn)}`;
    return { dn: entry.dn, person: { displayName: text(entry['displayName']) || account || username, email: email.toLowerCase(), matched } };
  }

  /** Works as the lookup account. A refusal here is a problem of the settings, never of the person signing in. */
  private async asService<T>(config: DirectoryLoginConfig, secret: string, work: (client: Client) => Promise<T>): Promise<T> {
    try {
      return await this.bound(config, config.bindUser, secret, work);
    } catch (error) {
      const code = error instanceof DirectoryLoginError ? error.code : failureOf(error);
      throw new DirectoryLoginError(SETTINGS_PROBLEMS.includes(code) ? code : 'service_account');
    }
  }

  private async bound<T>(config: DirectoryLoginConfig, name: string, password: string, work: (client: Client) => Promise<T>): Promise<T> {
    let client: Client | undefined;
    try {
      client = await open(config);
      await client.bind(name, password);
    } catch (error) {
      await client?.unbind().catch(() => undefined);
      throw new DirectoryLoginError(failureOf(error));
    }
    try {
      return await work(client);
    } catch (error) {
      throw error instanceof DirectoryLoginError ? error : new DirectoryLoginError('lookup_failed');
    } finally {
      await client.unbind().catch(() => undefined);
    }
  }
}
