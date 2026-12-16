import type { PowerShellRunner, RunResult } from './powershell.js';
import { type AdMemberships, type CreatedUser, type Directory, type DirectoryComputer, type DirectoryCredential, DirectoryError, type DirectoryGroup, type DirectoryUser, type GroupResult, type NewUser, type OrganizationalUnit, type ProfileScope, type SimilarUser, type UserMatch } from './types.js';

export interface ActiveDirectoryOptions {
  /** A domain controller to talk to; empty lets Windows choose. */
  server?: string;
  /** Only needed when the service does not already run as an account that may do this. */
  credential?: { username: string; password: string };
  /** Where searches for OUs start. */
  baseDn?: string;
}

const CREATED = 'CUH_ACCOUNT_CREATED';

/** The text a person should read about a failed script: the first line, without the surrounding noise. */
function reason(result: RunResult): string {
  if (result.timedOut) return 'Active Directory did not answer in time.';
  const line = (result.stderr || result.stdout).split(/\r?\n/).map((entry) => entry.trim()).find(Boolean);
  return (line ?? `The script ended with code ${result.exitCode}.`).slice(0, 300);
}

/** The last line of standard output that is JSON: the marker line printed by the creation script is skipped. */
function json<T>(result: RunResult): T {
  const line = result.stdout.split(/\r?\n/).map((entry) => entry.trim()).filter((entry) => entry && entry !== CREATED).at(-1);
  try {
    return JSON.parse(line ?? '') as T;
  } catch {
    throw new DirectoryError('Active Directory answered with something that could not be read.');
  }
}

/** Active Directory through the ActiveDirectory PowerShell module. Only this class talks to the real directory. */
export class ActiveDirectory implements Directory {
  readonly simulated = false;

  constructor(private readonly runner: PowerShellRunner, private readonly options: ActiveDirectoryOptions = {}) {}

  private async call<T>(name: Parameters<PowerShellRunner['run']>[0], input: Record<string, unknown>, secrets: string[] = [], operator?: DirectoryCredential): Promise<T> {
    const credential = operator ?? this.options.credential;
    const result = await this.runner.run(name, {
      ...input, server: this.options.server ?? '', credentialUsername: credential?.username ?? '', credentialPassword: credential?.password ?? '',
    }, [...secrets, credential?.password ?? '']);
    if (!result.ok) throw new DirectoryError(reason(result), result.timedOut ? 'timeout' : 'unavailable');
    return json<T>(result);
  }

  /** Every enabled computer under the search base. Only the inventory uses it. */
  async computers(): Promise<DirectoryComputer[]> {
    return (await this.call<{ items: DirectoryComputer[] }>('list-computers.ps1', { baseDn: this.options.baseDn ?? '' })).items;
  }

  async checkCredential(credential: DirectoryCredential): Promise<boolean> {
    return (await this.call<{ ok: boolean }>('check-credential.ps1', {}, [], credential)).ok === true;
  }

  async searchUsers(query: string): Promise<{ items: UserMatch[]; truncated: boolean }> {
    return this.call<{ items: UserMatch[]; truncated: boolean }>('search-users.ps1', { query });
  }

  async findUser(identity: string): Promise<DirectoryUser | null> {
    const found = await this.call<{ found: boolean } & Partial<DirectoryUser>>('get-user.ps1', { identity });
    if (!found.found) return null;
    return {
      sam: found.sam ?? '', upn: found.upn ?? '', dn: found.dn ?? '', displayName: found.displayName ?? '', department: found.department ?? '', office: found.office ?? '',
      title: found.title ?? '', company: found.company ?? '', description: found.description ?? '', memberOf: found.memberOf ?? [], proxyAddresses: found.proxyAddresses ?? [],
    };
  }

  async searchGroups(query: string, limit = 50): Promise<DirectoryGroup[]> {
    return (await this.call<{ items: DirectoryGroup[] }>('search-groups.ps1', { query, limit })).items;
  }

  async groupsByDn(dns: string[]): Promise<DirectoryGroup[]> {
    if (!dns.length) return [];
    return (await this.call<{ items: DirectoryGroup[] }>('get-groups.ps1', { dns })).items;
  }

  async listOus(query = ''): Promise<OrganizationalUnit[]> {
    return (await this.call<{ items: OrganizationalUnit[] }>('list-ous.ps1', { query, baseDn: this.options.baseDn ?? '' })).items;
  }

  async similarUsers(department: string, limit = 2000): Promise<{ items: SimilarUser[]; truncated: boolean }> {
    const found = await this.call<{ items: Partial<SimilarUser>[]; truncated: boolean }>('similar-users.ps1', { department, limit });
    return {
      truncated: found.truncated === true,
      items: found.items.map((item) => ({ sam: item.sam ?? '', upn: item.upn ?? '', displayName: item.displayName ?? '', department: item.department ?? '', office: item.office ?? '', title: item.title ?? '', addresses: item.addresses ?? [], memberOf: item.memberOf ?? [] })),
    };
  }

  async profileScopes(): Promise<ProfileScope[]> {
    return (await this.call<{ items: ProfileScope[] }>('profile-scopes.ps1', {})).items;
  }

  async createUser(user: NewUser, operator?: DirectoryCredential): Promise<CreatedUser> {
    const credential = operator ?? this.options.credential;
    const result = await this.runner.run('create-user.ps1', {
      ...user, server: this.options.server ?? '', credentialUsername: credential?.username ?? '', credentialPassword: credential?.password ?? '',
    }, [user.password, credential?.password ?? '']);
    // The account exists as soon as the script says so, whatever happens afterwards (a slow read-back, a timeout).
    if (result.stdout.includes(CREATED)) {
      try {
        return json<CreatedUser>(result);
      } catch {
        return { sam: user.sam, upn: user.upn, dn: '' };
      }
    }
    throw new DirectoryError(reason(result), result.timedOut ? 'timeout' : 'refused');
  }

  async memberships(identity: string): Promise<AdMemberships | null> {
    const found = await this.call<{ found: boolean; sam?: string; upn?: string; dn?: string; primaryGroupId?: number | null; enabled?: boolean; direct?: string[]; items?: DirectoryGroup[] }>('get-memberships.ps1', { identity });
    if (!found.found) return null;
    return { user: { sam: found.sam ?? '', upn: found.upn ?? '', dn: found.dn ?? '', primaryGroupId: found.primaryGroupId ?? null, enabled: found.enabled }, direct: found.direct ?? [], groups: found.items ?? [] };
  }

  async removeFromGroups(sam: string, groupDns: string[], operator?: DirectoryCredential): Promise<GroupResult> {
    if (!groupDns.length) return { applied: [], errors: [] };
    return this.call<GroupResult>('remove-groups.ps1', { sam, groups: groupDns }, [], operator);
  }

  async addToGroups(sam: string, groupDns: string[], operator?: DirectoryCredential): Promise<GroupResult> {
    if (!groupDns.length) return { applied: [], errors: [] };
    return this.call<GroupResult>('add-groups.ps1', { sam, groups: groupDns }, [], operator);
  }
}
