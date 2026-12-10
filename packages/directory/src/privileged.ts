import { cnFromDn } from './naming.js';
import type { DirectoryGroup } from './types.js';

/** Recognized by name even when the directory cannot be asked. Everything else protected is recognized by adminCount = 1. */
const BUILTIN = new Set([
  'administrators', 'domain admins', 'enterprise admins', 'schema admins', 'account operators', 'server operators', 'backup operators',
  'print operators', 'dnsadmins', 'group policy creator owners', 'domain controllers', 'key admins', 'enterprise key admins',
]);

const key = (dn: string) => dn.trim().toLowerCase();

export interface Classification {
  /** Groups that give power over the directory. Never assigned by this application. */
  privileged: { dn: string; cn: string; why: 'builtin' | 'protected' | 'company_list' }[];
  /** Groups the directory could not confirm either way. */
  unverified: { dn: string; cn: string }[];
}

/**
 * Which of the requested groups are privileged. `known` is what the directory answered for them;
 * a group missing from it is unverified unless its name already gives it away.
 */
export function classifyGroups(dns: string[], known: DirectoryGroup[], companyList: string[] = []): Classification {
  const found = new Map(known.map((group) => [key(group.dn), group]));
  const listed = new Set(companyList.map(key));
  const privileged: Classification['privileged'] = [];
  const unverified: Classification['unverified'] = [];
  for (const dn of [...new Map(dns.map((entry) => [key(entry), entry])).values()]) {
    const group = found.get(key(dn));
    const cn = group?.cn ?? cnFromDn(dn);
    if (listed.has(key(dn))) privileged.push({ dn, cn, why: 'company_list' });
    else if (BUILTIN.has(cn.trim().toLowerCase())) privileged.push({ dn, cn, why: 'builtin' });
    else if (group?.adminCount === 1) privileged.push({ dn, cn, why: 'protected' });
    else if (!group) unverified.push({ dn, cn });
  }
  return { privileged, unverified };
}
