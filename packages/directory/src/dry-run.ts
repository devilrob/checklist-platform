import { type AdMemberships, type CreatedUser, type Directory, DirectoryError, type DirectoryGroup, type DirectoryUser, type GroupResult, type NewUser, type OrganizationalUnit, type ProfileScope } from './types.js';

/** A directory that may be read but never written: what the platform uses until someone switches writes on. */
export class DryRunDirectory implements Directory {
  readonly simulated = true;

  constructor(private readonly reader: Directory | null) {}

  private need(): Directory {
    if (!this.reader) throw new DirectoryError('Active Directory is not set up yet: set the connection under Settings.');
    return this.reader;
  }

  /** Nothing is written, so no account is needed and none is tried. */
  async checkCredential(): Promise<boolean> {
    return true;
  }

  async searchUsers(query: string) {
    return this.need().searchUsers(query);
  }
  async findUser(identity: string): Promise<DirectoryUser | null> {
    return this.need().findUser(identity);
  }
  async searchGroups(query: string, limit?: number): Promise<DirectoryGroup[]> {
    return this.need().searchGroups(query, limit);
  }
  async groupsByDn(dns: string[]): Promise<DirectoryGroup[]> {
    return this.need().groupsByDn(dns);
  }
  async listOus(query?: string): Promise<OrganizationalUnit[]> {
    return this.need().listOus(query);
  }
  async similarUsers(department: string, limit?: number) {
    return this.need().similarUsers(department, limit);
  }
  async profileScopes(): Promise<ProfileScope[]> {
    return this.need().profileScopes();
  }
  async memberships(identity: string): Promise<AdMemberships | null> {
    return this.need().memberships(identity);
  }
  async removeFromGroups(_sam: string, groupDns: string[]): Promise<GroupResult> {
    return { applied: [...groupDns], errors: [] };
  }
  async createUser(user: NewUser): Promise<CreatedUser> {
    return { sam: user.sam, upn: user.upn, dn: `CN=${user.displayName},${user.targetOu}` };
  }
  async addToGroups(_sam: string, groupDns: string[]): Promise<GroupResult> {
    return { applied: [...groupDns], errors: [] };
  }
}
