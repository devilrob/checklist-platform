import type { Exchange, ExchangeGrant, MailboxRead, ExchangeProbe, Recipient } from './exchange.js';
import type { GraphOutcome } from './graph.js';
import { cnFromDn } from './naming.js';
import { type AdMemberships, type CreatedUser, type Directory, DirectoryError, type DirectoryGroup, type DirectoryUser, type GroupResult, type NewUser, type OrganizationalUnit, type ProfileScope, type DirectoryCredential } from './types.js';

/** An in-memory directory for tests and demonstrations. It behaves like a real one that is allowed to write. */
export class FakeDirectory implements Directory {
  readonly simulated = false;
  users = new Map<string, DirectoryUser>();
  groups = new Map<string, DirectoryGroup>();
  ous: OrganizationalUnit[] = [];
  created: NewUser[] = [];
  /** Group memberships added through `addToGroups`, in order. */
  added: { sam: string; group: string }[] = [];
  /** Set to make the next calls fail. */
  failWith: { method: keyof Directory; error: DirectoryError } | null = null;
  /** Groups the user belongs to only through other groups, by user. */
  inherited = new Map<string, string[]>();
  primaryGroup = new Map<string, string>();
  removed: { sam: string; group: string }[] = [];
  /** Groups whose addition is refused, with the reason. */
  refuse = new Map<string, string>();
  /** Users whose account is disabled: they are never counted as similar people. */
  disabled = new Set<string>();

  addUser(user: Partial<DirectoryUser> & { sam: string }): this {
    this.users.set(user.sam.toLowerCase(), {
      upn: `${user.sam}@example.test`, dn: `CN=${user.sam},OU=Users,DC=example,DC=test`, displayName: user.sam, department: '', office: '', title: '', company: '', description: '', memberOf: [], proxyAddresses: [], ...user,
    });
    return this;
  }
  addGroup(dn: string, extra: Partial<DirectoryGroup> = {}): this {
    this.groups.set(dn.toLowerCase(), { dn, cn: cnFromDn(dn), adminCount: null, category: 'Security', scope: 'Global', ...extra });
    return this;
  }

  private check(method: keyof Directory) {
    if (this.failWith?.method === method) throw this.failWith.error;
  }

  async findUser(identity: string): Promise<DirectoryUser | null> {
    this.check('findUser');
    const wanted = identity.toLowerCase();
    return [...this.users.values()].find((user) => user.sam.toLowerCase() === wanted || user.upn.toLowerCase() === wanted) ?? null;
  }
  async searchGroups(query: string, limit = 50): Promise<DirectoryGroup[]> {
    this.check('searchGroups');
    return [...this.groups.values()].filter((group) => group.cn.toLowerCase().includes(query.toLowerCase())).slice(0, limit);
  }
  async groupsByDn(dns: string[]): Promise<DirectoryGroup[]> {
    this.check('groupsByDn');
    return dns.flatMap((dn) => this.groups.get(dn.toLowerCase()) ?? []);
  }
  async listOus(query = ''): Promise<OrganizationalUnit[]> {
    this.check('listOus');
    return this.ous.filter((ou) => ou.name.toLowerCase().includes(query.toLowerCase()));
  }
  async similarUsers(department: string, limit = 2000) {
    this.check('similarUsers');
    const wanted = department.toLowerCase();
    const all = [...this.users.values()].filter((user) => user.department.toLowerCase().includes(wanted) && !this.disabled.has(user.sam.toLowerCase()));
    return {
      truncated: all.length > limit,
      items: all.slice(0, limit).map((user) => ({ sam: user.sam, upn: user.upn, displayName: user.displayName, department: user.department, office: user.office, title: user.title, addresses: [...user.proxyAddresses], memberOf: [...user.memberOf] })),
    };
  }
  async profileScopes(): Promise<ProfileScope[]> {
    this.check('profileScopes');
    const seen = new Map<string, ProfileScope>();
    for (const user of this.users.values()) {
      if (this.disabled.has(user.sam.toLowerCase()) || !user.department) continue;
      seen.set(JSON.stringify([user.department, user.office, user.title]), { department: user.department, office: user.office, title: user.title });
    }
    return [...seen.values()];
  }
  async searchUsers(query: string) {
    this.check('searchUsers');
    const wanted = query.toLowerCase();
    const all = [...this.users.values()].filter((user) => [user.sam, user.upn, user.displayName].some((value) => value.toLowerCase().includes(wanted)));
    return { items: all.slice(0, 25).map(({ sam, upn, displayName, department, title }) => ({ sam, upn, displayName, department, title, enabled: !this.disabled.has(sam.toLowerCase()) })), truncated: all.length > 25 };
  }

  async memberships(identity: string): Promise<AdMemberships | null> {
    this.check('memberships');
    const user = await this.findUser(identity);
    if (!user) return null;
    const dns = [...new Set([...user.memberOf, ...(this.inherited.get(user.sam.toLowerCase()) ?? []), ...(this.primaryGroup.has(user.sam.toLowerCase()) ? [this.primaryGroup.get(user.sam.toLowerCase())!] : [])])];
    return { user: { sam: user.sam, upn: user.upn, dn: user.dn, primaryGroupId: this.primaryGroup.has(user.sam.toLowerCase()) ? 513 : null, enabled: !this.disabled.has(user.sam.toLowerCase()) }, direct: [...user.memberOf], groups: dns.flatMap((dn) => this.groups.get(dn.toLowerCase()) ?? []) };
  }
  async removeFromGroups(sam: string, groupDns: string[], operator?: DirectoryCredential): Promise<GroupResult> {
    this.check('removeFromGroups');
    if (operator) this.writers.push(operator.username);
    const result: GroupResult = { applied: [], errors: [] };
    const user = this.users.get(sam.toLowerCase());
    for (const group of groupDns) {
      const why = this.refuse.get(group.toLowerCase());
      if (why) result.errors.push({ group, error: why });
      else {
        if (user) user.memberOf = user.memberOf.filter((entry) => entry.toLowerCase() !== group.toLowerCase());
        this.removed.push({ sam, group });
        result.applied.push(group);
      }
    }
    return result;
  }
  /** Accounts that may sign in to the directory, by lower-case name; writes made with one are noted. */
  accounts = new Map<string, string>();
  writers: string[] = [];

  async checkCredential(credential: DirectoryCredential): Promise<boolean> {
    this.check('checkCredential');
    return this.accounts.get(credential.username.toLowerCase()) === credential.password;
  }

  async createUser(user: NewUser, operator?: DirectoryCredential): Promise<CreatedUser> {
    this.check('createUser');
    if (operator) this.writers.push(operator.username);
    if (this.users.has(user.sam.toLowerCase())) throw new DirectoryError('The specified account already exists', 'refused');
    this.created.push(user);
    const dn = `CN=${user.displayName},${user.targetOu}`;
    this.addUser({ sam: user.sam, upn: user.upn, dn, displayName: user.displayName, department: user.department, office: user.office, title: user.title, company: user.company });
    return { sam: user.sam, upn: user.upn, dn };
  }
  async addToGroups(sam: string, groupDns: string[], operator?: DirectoryCredential): Promise<GroupResult> {
    this.check('addToGroups');
    if (operator) this.writers.push(operator.username);
    const result: GroupResult = { applied: [], errors: [] };
    for (const group of groupDns) {
      const why = this.refuse.get(group.toLowerCase());
      if (why) result.errors.push({ group, error: why });
      else {
        this.added.push({ sam, group });
        this.users.get(sam.toLowerCase())?.memberOf.push(group);
        result.applied.push(group);
      }
    }
    return result;
  }
}

/** Exchange that answers from memory: what the tests use instead of Exchange Online. */
export class FakeExchange implements Exchange {
  applied: { user: string; grants: ExchangeGrant[] }[] = [];
  /** What happens with each grant; everything is added unless a test says otherwise. */
  outcome: (grant: ExchangeGrant) => GraphOutcome = () => ({ result: 'added' });

  async apply(user: string, grants: ExchangeGrant[]): Promise<Map<string, GraphOutcome>> {
    if (this.failWith) throw this.failWith;
    this.applied.push({ user, grants: structuredClone(grants) });
    return new Map(grants.map((grant) => [grant.id, this.outcome(grant)]));
  }
  read: MailboxRead = { mailboxes: [], grants: [], failed: [] };
  failWith: DirectoryError | null = null;
  reads = 0;

  probed: ExchangeProbe = { moduleVersion: '3.4.0', certificate: { found: true, privateKey: true, expiresAt: '2030-01-01T00:00:00.000Z' }, reads: { recipient: true, distributionGroup: true, mailbox: true }, commands: { 'Get-Mailbox': true }, error: '' };

  async probe(): Promise<ExchangeProbe> {
    if (this.failWith) throw this.failWith;
    return structuredClone(this.probed);
  }

  /** What Exchange knows of each person, by address (lower case); anyone not listed is not set up yet. */
  recipients = new Map<string, Recipient>();
  asked: string[] = [];

  async recipient(user: string): Promise<Recipient> {
    if (this.failWith) throw this.failWith;
    this.asked.push(user);
    return structuredClone(this.recipients.get(user.toLowerCase()) ?? { found: false, mailbox: false, type: '', hidden: false });
  }

  async sharedMailboxes(): Promise<MailboxRead> {
    this.reads += 1;
    if (this.failWith) throw this.failWith;
    return structuredClone(this.read);
  }
}
