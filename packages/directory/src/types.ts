/** What the platform needs from a company directory. Active Directory is one implementation; a fake is another. */

export interface DirectoryCredential { username: string; password: string }

export interface DirectoryUser {
  sam: string;
  upn: string;
  dn: string;
  displayName: string;
  department: string;
  office: string;
  title: string;
  company: string;
  description: string;
  /** Distinguished names of the groups the user belongs to directly. */
  memberOf: string[];
  proxyAddresses: string[];
}

export interface DirectoryGroup {
  /** The groups this one belongs to, when the read asks for them. */
  memberOf?: string[];
  dn: string;
  cn: string;
  /** 1 for groups Active Directory itself protects (administrators and the like); null when unknown. */
  adminCount: number | null;
  category: string;
  scope: string;
  /** The raw groupType bit field (security groups have the high bit set); 0 or missing when unknown. */
  groupType?: number;
  sid?: string;
  /** Marked by Active Directory as critical to the system. */
  critical?: boolean;
}

/** One person's group memberships as the directory reports them. */
export interface AdMemberships {
  user: { sam: string; upn: string; dn: string; primaryGroupId: number | null; enabled?: boolean };
  /** Distinguished names of the groups the user belongs to directly. */
  direct: string[];
  /** Every group the user belongs to, directly or through other groups, and the primary group. */
  groups: DirectoryGroup[];
}

/** An active person of a department, with what is needed to see which groups people in that role have. */
export interface SimilarUser {
  sam: string;
  upn: string;
  displayName: string;
  department: string;
  office: string;
  title: string;
  /** Their mail addresses, as the directory holds them. */
  addresses: string[];
  memberOf: string[];
}

/** One combination of department, office and title that active people have: it feeds the choices on the creation screen. */
export interface ProfileScope {
  department: string;
  office: string;
  title: string;
}

/** An enabled computer account. Dates are ISO text, empty when the directory has none. */
export interface DirectoryComputer {
  name: string;
  dnsHostName: string;
  operatingSystem: string;
  lastLogon: string;
  whenChanged: string;
  description: string;
}

export interface OrganizationalUnit {
  dn: string;
  name: string;
}

export interface NewUser {
  sam: string;
  upn: string;
  displayName: string;
  givenName: string;
  surname: string;
  targetOu: string;
  department: string;
  office: string;
  title: string;
  company: string;
  description: string;
  /** Used once, never stored. The account must change it at first sign-in. */
  password: string;
  proxyAddresses: string[];
}

export interface CreatedUser {
  sam: string;
  upn: string;
  dn: string;
}

export interface GroupResult {
  applied: string[];
  errors: { group: string; error: string }[];
}

/** One person as a search by name shows them. */
export interface UserMatch {
  sam: string;
  upn: string;
  displayName: string;
  department: string;
  title: string;
  enabled: boolean;
}

export interface Directory {
  /** People whose name, username or address contains the text. */
  searchUsers(query: string): Promise<{ items: UserMatch[]; truncated: boolean }>;
  /** True when writes are only pretended: nothing in the directory changes. */
  readonly simulated: boolean;
  /** The user with exactly this sAMAccountName or UPN, or null. Never a near match. */
  findUser(identity: string): Promise<DirectoryUser | null>;
  searchGroups(query: string, limit?: number): Promise<DirectoryGroup[]>;
  groupsByDn(dns: string[]): Promise<DirectoryGroup[]>;
  listOus(query?: string): Promise<OrganizationalUnit[]>;
  /** Active people whose department contains this text (callers compare exactly), at most `limit`; `truncated` when there are more. */
  similarUsers(department: string, limit?: number): Promise<{ items: SimilarUser[]; truncated: boolean }>;
  /** The distinct department, office and title combinations of active people. */
  profileScopes(): Promise<ProfileScope[]>;
  /** Whether Active Directory accepts this account and password. Throws when it cannot be asked. */
  checkCredential(credential: DirectoryCredential): Promise<boolean>;
  /** `operator` is the person's own account, for the writes; without it the service's is used. */
  createUser(user: NewUser, operator?: DirectoryCredential): Promise<CreatedUser>;
  addToGroups(sam: string, groupDns: string[], operator?: DirectoryCredential): Promise<GroupResult>;
  /** Null when there is no user with exactly this username or address. */
  memberships(identity: string): Promise<AdMemberships | null>;
  removeFromGroups(sam: string, groupDns: string[], operator?: DirectoryCredential): Promise<GroupResult>;
}

export class DirectoryError extends Error {
  constructor(message: string, readonly code: 'unavailable' | 'refused' | 'invalid' | 'timeout' = 'unavailable') {
    super(message);
  }
}
