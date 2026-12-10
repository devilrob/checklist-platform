/** What the platform needs from a company directory. Active Directory is one implementation; a fake is another. */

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
  dn: string;
  cn: string;
  /** 1 for groups Active Directory itself protects (administrators and the like); null when unknown. */
  adminCount: number | null;
  category: string;
  scope: string;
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

export interface Directory {
  /** True when writes are only pretended: nothing in the directory changes. */
  readonly simulated: boolean;
  /** The user with exactly this sAMAccountName or UPN, or null. Never a near match. */
  findUser(identity: string): Promise<DirectoryUser | null>;
  searchGroups(query: string, limit?: number): Promise<DirectoryGroup[]>;
  groupsByDn(dns: string[]): Promise<DirectoryGroup[]>;
  listOus(query?: string): Promise<OrganizationalUnit[]>;
  createUser(user: NewUser): Promise<CreatedUser>;
  addToGroups(sam: string, groupDns: string[]): Promise<GroupResult>;
}

export class DirectoryError extends Error {
  constructor(message: string, readonly code: 'unavailable' | 'refused' | 'invalid' | 'timeout' = 'unavailable') {
    super(message);
  }
}
