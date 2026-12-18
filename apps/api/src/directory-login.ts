import { Client, InvalidCredentialsError } from 'ldapts';

export interface DirectoryLoginConfig {
  enabled: boolean;
  controller: string;
  port: number | null;
  security: 'ldaps' | 'starttls' | 'none';
  baseDn: string;
  bindUser: string;
  caCertificate: string | null;
}

export type DirectoryLoginFailure = 'invalid_credentials' | 'account_disabled' | 'account_locked' | 'password_expired' | 'account_expired' | 'unreachable' | 'not_authorized';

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

/** Checks a person's password against the company directory and says which of the given groups they are in. */
export interface DirectoryLogin {
  authenticate(config: DirectoryLoginConfig, serviceSecret: string, username: string, password: string, groupDns: string[]): Promise<DirectoryPerson>;
  /** Binds the service account and returns the base address, to prove the settings work. */
  test(config: DirectoryLoginConfig, serviceSecret: string): Promise<{ baseDn: string }>;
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
  return error instanceof InvalidCredentialsError ? 'invalid_credentials' : 'unreachable';
}

/** Escapes what a person typed so it is read as text inside a filter (RFC 4515). */
export const escapeFilter = (value: string): string =>
  value.replace(/[\\*()\0]/g, (char) => `\\${char.charCodeAt(0).toString(16).padStart(2, '0')}`);

const looksLikeAddress = (host: string) => /^[\d.]+$/.test(host) || host.includes(':');

function tlsFor(config: DirectoryLoginConfig) {
  return {
    ...(config.caCertificate && { ca: config.caCertificate }),
    // A name is given to check the certificate against, unless the controller was typed as an address.
    ...(!looksLikeAddress(config.controller) && { servername: config.controller }),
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

export class LdapDirectoryLogin implements DirectoryLogin {
  async authenticate(config: DirectoryLoginConfig, serviceSecret: string, username: string, password: string, groupDns: string[]): Promise<DirectoryPerson> {
    // Empty passwords are an anonymous bind to many servers, which "succeeds".
    if (!password) throw new DirectoryLoginError('invalid_credentials');
    const user = await open(config);
    try {
      await user.bind(username, password);
    } catch (error) {
      throw new DirectoryLoginError(failureOf(error));
    } finally {
      await user.unbind().catch(() => undefined);
    }
    const service = await open(config).catch(() => { throw new DirectoryLoginError('unreachable'); });
    try {
      await service.bind(config.bindUser, serviceSecret);
      const who = escapeFilter(username);
      const base = `(|(userPrincipalName=${who})(mail=${who}))`;
      const found = await service.search(config.baseDn, { scope: 'sub', filter: `(&(objectClass=user)${base})`, attributes: ['displayName', 'mail', 'userPrincipalName'], sizeLimit: 2 });
      const entry = found.searchEntries[0];
      if (!entry) throw new DirectoryLoginError('invalid_credentials');
      const matched: string[] = [];
      for (const group of groupDns) {
        // 1.2.840.113556.1.4.1941 follows nested groups.
        const hit = await service.search(config.baseDn, { scope: 'sub', filter: `(&(objectClass=user)${base}(memberOf:1.2.840.113556.1.4.1941:=${escapeFilter(group)}))`, attributes: ['dn'], sizeLimit: 1 });
        if (hit.searchEntries.length > 0) matched.push(group);
      }
      const text = (value: unknown) => (Array.isArray(value) ? String(value[0] ?? '') : typeof value === 'string' ? value : '');
      return { displayName: text(entry['displayName']) || username, email: (text(entry['mail']) || text(entry['userPrincipalName']) || username).toLowerCase(), matched };
    } catch (error) {
      throw error instanceof DirectoryLoginError ? error : new DirectoryLoginError('unreachable');
    } finally {
      await service.unbind().catch(() => undefined);
    }
  }

  async test(config: DirectoryLoginConfig, serviceSecret: string): Promise<{ baseDn: string }> {
    const client = await open(config).catch(() => { throw new DirectoryLoginError('unreachable'); });
    try {
      await client.bind(config.bindUser, serviceSecret);
      return { baseDn: config.baseDn };
    } catch (error) {
      throw new DirectoryLoginError(failureOf(error));
    } finally {
      await client.unbind().catch(() => undefined);
    }
  }
}
