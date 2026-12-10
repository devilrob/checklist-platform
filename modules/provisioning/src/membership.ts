/** Reading what a person belongs to, and deciding what may be taken away. Pure, so every rule is easy to test. */
import { type AdMemberships, classifyGroups, cnFromDn, type CloudMemberships, type DirectoryGroup } from '@platform/directory';
import { createHash } from 'node:crypto';

export type Source = 'ad' | 'graph';
export type Relation = 'direct' | 'inherited';
/** Why a membership cannot be taken away here. Each one names where to go instead. */
export type Blocked =
  | 'inherited' | 'dynamic' | 'primary_group' | 'protected_group' | 'unsupported_type' | 'incomplete_metadata' | 'synced_from_ad' | 'unknown_type';
export const BLOCKED: readonly Blocked[] = ['inherited', 'dynamic', 'primary_group', 'protected_group', 'unsupported_type', 'incomplete_metadata', 'synced_from_ad', 'unknown_type'];

export interface Membership {
  /** The group's distinguished name (Active Directory) or object id (Microsoft 365). */
  resourceId: string;
  name: string;
  source: Source;
  type: string;
  relation: Relation;
  removable: boolean;
  blocked: Blocked | null;
  /** Changes whenever anything a removal depends on changes. */
  fingerprint: string;
}

export const same = (left: string, right: string) => left.trim().toLowerCase() === right.trim().toLowerCase();

const PROTECTED_RIDS = new Set(['512', '516', '518', '519', '520', '544', '548', '549', '550', '551', '552']);
const ridOf = (sid: string) => sid.split('-').at(-1) ?? '';

/** AD's groupType is a signed bit field: the high bit means "security". 0 or missing is unknown. */
export function adKind(groupType: number | undefined): 'security' | 'distribution' | 'unknown' {
  if (!groupType || !Number.isFinite(groupType)) return 'unknown';
  return groupType < 0 || (groupType & 0x80000000) !== 0 ? 'security' : 'distribution';
}

const fingerprintOf = (parts: unknown[]) => createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 16);

/** Protected by evidence from the directory first; a name is only a fallback for the built-in groups. */
export function protectedBy(group: DirectoryGroup, companyList: string[]): string | null {
  if (group.critical) return 'critical';
  if (group.adminCount === 1) return 'adminCount';
  if (group.sid && PROTECTED_RIDS.has(ridOf(group.sid))) return 'wellKnownSid';
  return classifyGroups([group.dn], [group], companyList).privileged[0]?.why ?? null;
}

export function classifyAd(snapshot: AdMemberships, companyList: string[]): Membership[] {
  const direct = new Set(snapshot.direct.map((dn) => dn.toLowerCase()));
  const sidOfPrimary = (group: DirectoryGroup) => snapshot.user.primaryGroupId !== null && group.sid !== undefined && ridOf(group.sid) === String(snapshot.user.primaryGroupId);
  return snapshot.groups.map((group): Membership => {
    const kind = adKind(group.groupType);
    const primary = sidOfPrimary(group);
    const isDirect = direct.has(group.dn.toLowerCase()) || primary;
    const protection = protectedBy(group, companyList);
    const complete = Boolean(group.dn && group.sid && kind !== 'unknown' && group.adminCount !== undefined);
    // The first reason that applies wins; ambiguity never resolves to "safe to remove".
    const blocked: Blocked | null = !isDirect ? 'inherited'
      : primary ? 'primary_group'
        : kind === 'unknown' ? 'unknown_type'
          : protection ? 'protected_group'
            : kind !== 'security' ? 'unsupported_type'
              : !complete ? 'incomplete_metadata' : null;
    const type = kind === 'security' ? 'AdSecurityGroup' : kind === 'distribution' ? 'AdDistributionGroup' : 'Unknown';
    const relation: Relation = isDirect ? 'direct' : 'inherited';
    return {
      resourceId: group.dn, name: group.cn || cnFromDn(group.dn), source: 'ad', type, relation, removable: blocked === null, blocked,
      fingerprint: fingerprintOf(['ad', snapshot.user.sam.toLowerCase(), group.dn.toLowerCase(), relation, type, primary, Boolean(protection), complete]),
    };
  });
}

const GRAPH_REMOVABLE = new Set(['M365Group', 'CloudSecurityGroup']);

export function classifyGraph(snapshot: CloudMemberships): Membership[] {
  const direct = new Set(snapshot.direct.map((id) => id.toLowerCase()));
  return snapshot.groups.map((group): Membership => {
    const isDirect = direct.has(group.id.toLowerCase());
    const blocked: Blocked | null = !isDirect ? 'inherited'
      : group.dynamic ? 'dynamic'
        : group.syncedFromAd ? 'synced_from_ad'
          : group.type === 'Unknown' ? 'unknown_type'
            : !GRAPH_REMOVABLE.has(group.type) ? 'unsupported_type' : null;
    const relation: Relation = isDirect ? 'direct' : 'inherited';
    return {
      resourceId: group.id, name: group.name, source: 'graph', type: group.type, relation, removable: blocked === null, blocked,
      fingerprint: fingerprintOf(['graph', snapshot.upn.toLowerCase(), group.id.toLowerCase(), relation, group.type, group.dynamic, group.syncedFromAd]),
    };
  });
}

/** Whether the person is now where the change wanted them (used to confirm a write and to settle a doubtful one). */
export function reached(memberships: Membership[], resourceId: string, action: 'add' | 'remove'): boolean {
  const found = memberships.find((entry) => same(entry.resourceId, resourceId));
  return action === 'remove' ? !found || found.relation !== 'direct' : found?.relation === 'direct';
}

export const REASON_MIN = 10;
