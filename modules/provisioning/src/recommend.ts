/**
 * Which groups people in the same role already have. Pure: the directory is asked elsewhere, so the rules are easy to test.
 * It looks for people of the same department, then narrows to the same office and the same title; the narrowest group of
 * people that exists is the one used.
 */
import { cnFromDn, type SimilarUser } from '@platform/directory';

export type Scope = 'exact' | 'department_office' | 'department' | 'none';

/** At least this share of similar people: the group is part of the role. */
export const REQUIRED_FROM = 0.9;
/** At least this share: worth offering. */
export const SUGGESTED_FROM = 0.5;

export interface Candidate {
  dn: string;
  cn: string;
  /** From 0 to 1: the share of similar people who belong to it. */
  coverage: number;
  decision: 'required' | 'suggested';
  /** Up to five of the people who have it. */
  sample: string[];
}

export interface Similar {
  scope: Scope;
  /** How many people were compared. */
  matched: number;
  people: { sam: string; upn: string; displayName: string }[];
  /** Everyone compared, for what is worked out from their addresses. */
  rows: SimilarUser[];
  groups: Candidate[];
}

const norm = (value: string) => value.replace(/\s+/g, ' ').trim().toLowerCase();
/** Everybody is in it, so it says nothing about the role. */
const EVERYONE = /^CN=Domain Users,/i;

export function recommend(users: SimilarUser[], wanted: { department: string; office: string; title: string }): Similar {
  const department = norm(wanted.department);
  // Without a department there is no role to compare with: people who have none are not "similar" to each other.
  if (!department) return { scope: 'none', matched: 0, people: [], rows: [], groups: [] };
  const office = norm(wanted.office);
  const title = norm(wanted.title);
  const sameDepartment = users.filter((user) => norm(user.department) === department);
  const sameOffice = sameDepartment.filter((user) => norm(user.office) === office);
  const tiers: { scope: Scope; rows: SimilarUser[] }[] = [
    { scope: 'exact', rows: sameOffice.filter((user) => norm(user.title) === title) },
    { scope: 'department_office', rows: sameOffice },
    { scope: 'department', rows: sameDepartment },
  ];
  const tier = tiers.find((entry) => entry.rows.length > 0);
  if (!tier) return { scope: 'none', matched: 0, people: [], rows: [], groups: [] };
  const counts = new Map<string, { dn: string; users: string[] }>();
  for (const user of tier.rows) {
    for (const dn of new Set(user.memberOf)) {
      if (EVERYONE.test(dn)) continue;
      const entry = counts.get(dn.toLowerCase()) ?? { dn, users: [] };
      entry.users.push(user.sam || user.displayName);
      counts.set(dn.toLowerCase(), entry);
    }
  }
  const groups = [...counts.values()]
    .map((entry): Candidate | null => {
      const coverage = entry.users.length / tier.rows.length;
      if (coverage < SUGGESTED_FROM) return null;
      return { dn: entry.dn, cn: cnFromDn(entry.dn), coverage, decision: coverage >= REQUIRED_FROM ? 'required' : 'suggested', sample: entry.users.slice(0, 5) };
    })
    .filter((entry): entry is Candidate => entry !== null)
    .sort((a, b) => b.coverage - a.coverage || a.cn.localeCompare(b.cn));
  return { scope: tier.scope, matched: tier.rows.length, people: tier.rows.slice(0, 25).map((user) => ({ sam: user.sam, upn: user.upn, displayName: user.displayName })), rows: tier.rows, groups };
}

/** The values the screen offers while typing: each list narrowed by what was already chosen, like the directory's own hierarchy. */
export function scopeChoices(all: { department: string; office: string; title: string }[], chosen: { department: string; office: string }): { departments: string[]; offices: string[]; titles: string[] } {
  const department = norm(chosen.department);
  const office = norm(chosen.office);
  const unique = (values: string[]) => [...new Set(values.map((value) => value.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  return {
    departments: unique(all.map((entry) => entry.department)),
    offices: unique(all.filter((entry) => !department || norm(entry.department) === department).map((entry) => entry.office)),
    titles: unique(all.filter((entry) => (!department || norm(entry.department) === department) && (!office || norm(entry.office) === office)).map((entry) => entry.title)),
  };
}

/**
 * Which groups are in the plan after the role's recommendations change. Groups put there by a recommendation follow the role:
 * when the role no longer has them they leave. What the person added or removed is theirs, and is never touched.
 */
export function reconcile(selected: string[], automatic: ReadonlySet<string>, declined: ReadonlySet<string>, required: string[]): { groups: string[]; automatic: Set<string> } {
  const wanted = new Set(required);
  const leaving = new Set([...automatic].filter((dn) => !wanted.has(dn)));
  const arriving = required.filter((dn) => !declined.has(dn.toLowerCase()));
  const kept = selected.filter((dn) => !leaving.has(dn));
  return {
    groups: [...kept, ...arriving.filter((dn) => !kept.includes(dn))],
    // What was already chosen by hand stays the person's: only groups that arrived with this role are followed.
    automatic: new Set([...[...automatic].filter((dn) => wanted.has(dn)), ...arriving.filter((dn) => !selected.includes(dn))]),
  };
}
