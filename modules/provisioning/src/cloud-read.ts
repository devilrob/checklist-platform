/**
 * What can be done with a cloud group, and which cloud groups people in the same role have. Pure and read only: nothing here
 * talks to Microsoft. A distribution list or a mail-enabled security group takes a new member only through Exchange, so it can
 * be put in a plan only when Exchange writes are switched on.
 */
import type { CloudGroup } from '@platform/directory';
import { type CloudGroupView, type CloudItem, fitText } from './model.js';

/** Where a group stands as something a plan can contain. */
export function classifyCloud(group: CloudGroup, exchange = false): Pick<CloudGroupView, 'kind' | 'addable' | 'auto' | 'why'> {
  // A rule decides who is in a dynamic group and the on-premises directory decides a synchronized one: neither takes one more person.
  if (group.dynamic) return { kind: null, addable: false, auto: false, why: 'dynamic' };
  if (group.syncedFromAd) return { kind: null, addable: false, auto: false, why: 'synced' };
  if (group.type === 'M365Group') return { kind: 'm365', addable: true, auto: true, why: null };
  // A cloud security group may give access to much: it is offered, and only a person puts it in a plan.
  if (group.type === 'CloudSecurityGroup') return { kind: 'security', addable: true, auto: false, why: null };
  if (group.type === 'DistributionList' || group.type === 'MailEnabledSecurityGroup') {
    // A distribution list only delivers mail; a mail-enabled security group also gives access, so only a person chooses it.
    return exchange ? { kind: 'distribution', addable: true, auto: group.type === 'DistributionList', why: null } : { kind: null, addable: false, auto: false, why: 'needs_exchange' };
  }
  return { kind: null, addable: false, auto: false, why: 'unknown' };
}

/** The plan entry for a group, or null when a plan may not contain it. The name is fitted to what a plan accepts: a long one must not refuse the whole form. */
export const itemOf = (view: CloudGroupView): CloudItem | null => (view.addable && view.kind ? { graphId: view.id, name: fitText(view.name, 200) || view.id, kind: view.kind } : null);

export const viewOf = (group: CloudGroup, coverage = 1, exchange = false): CloudGroupView => ({ id: group.id, name: group.name, type: group.type, coverage, ...classifyCloud(group, exchange) });

/** The most people whose groups are read: every one costs a few calls to Microsoft. */
export const SAMPLE_SIZE = 10;
const SUGGESTED_FROM = 0.5;
const REQUIRED_FROM = 0.9;

/** Cloud groups that at least half of the people read have. `read` holds one list per person Microsoft could answer for. */
export function recommendCloud(read: CloudGroup[][], exchange = false): { sampled: number; groups: CloudGroupView[] } {
  if (!read.length) return { sampled: 0, groups: [] };
  const counted = new Map<string, { group: CloudGroup; count: number }>();
  for (const groups of read) {
    for (const group of new Map(groups.map((entry) => [entry.id.toLowerCase(), entry])).values()) {
      const entry = counted.get(group.id.toLowerCase()) ?? { group, count: 0 };
      entry.count += 1;
      counted.set(group.id.toLowerCase(), entry);
    }
  }
  const groups = [...counted.values()]
    .map(({ group, count }) => viewOf(group, count / read.length, exchange))
    .filter((view) => view.coverage >= SUGGESTED_FROM)
    // Only a group that nearly everybody has goes in by itself, and only if it may be added at all.
    .map((view) => ({ ...view, auto: view.auto && view.coverage >= REQUIRED_FROM }))
    .sort((a, b) => b.coverage - a.coverage || a.name.localeCompare(b.name));
  return { sampled: read.length, groups };
}
