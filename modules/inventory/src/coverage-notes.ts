import type { Db } from '@platform/db';
import { eq } from 'drizzle-orm';
import { coverageOf } from './coverage.js';
import { type CoverageNoteItem, type ExceptionCategory, EXCEPTION_CATEGORIES, type ExceptionPolicy, categoryOf, effective, preflight } from './exception-policy.js';
import type { CoverageRow } from './model.js';
import { coverageNotes } from './schema.js';
import { readSettings } from './store.js';

export const coverageNoteKey = (category: ExceptionCategory, target: string) => `COV|${category}|${target}`;

interface Unmatched { ip: string; hostname: string; reason: 'none' | 'review' }

/** Devices by the way they were not covered, as the rules count them. */
export function countByCategory(rows: CoverageRow[], unmatched: Unmatched[]): Record<ExceptionCategory, number> {
  const counts = Object.fromEntries(EXCEPTION_CATEGORIES.map((key) => [key, 0])) as Record<ExceptionCategory, number>;
  for (const row of rows) {
    const category = categoryOf(row);
    if (category) counts[category] += 1;
  }
  counts.MATCH_REVIEW = unmatched.filter((host) => host.reason === 'review').length;
  return counts;
}

/** What a note can be written about under the rules: a device each, or a kind of device for the categories that group. */
export function noteTargets(rows: CoverageRow[], unmatched: Unmatched[], policy: ExceptionPolicy): Omit<CoverageNoteItem, 'note' | 'updatedBy' | 'updatedAt'>[] {
  const items: Omit<CoverageNoteItem, 'note' | 'updatedBy' | 'updatedAt'>[] = [];
  const groups = new Map<string, Omit<CoverageNoteItem, 'note' | 'updatedBy' | 'updatedAt'>>();
  for (const row of rows) {
    const category = categoryOf(row);
    if (!category) continue;
    const rule = effective(policy, category);
    if (rule.requiredNotesMode === 'disabled' || rule.noteScope === 'disabled') continue;
    if (rule.noteScope === 'grouped_scope' || rule.noteScope === 'grouped_scope_report') {
      const key = coverageNoteKey(category, `scope:${row.scope}`);
      const group = groups.get(key) ?? { key, category, scope: 'group' as const, label: row.scope, devices: [], action: row.action, scannedAt: null };
      group.devices.push(row.name);
      groups.set(key, group);
    } else items.push({ key: coverageNoteKey(category, row.key), category, scope: 'asset', label: row.name, devices: [row.name], action: row.action, scannedAt: row.scannedAt });
  }
  const match = effective(policy, 'MATCH_REVIEW');
  if (match.requiredNotesMode !== 'disabled' && match.noteScope !== 'disabled') {
    for (const host of unmatched.filter((entry) => entry.reason === 'review')) {
      items.push({ key: coverageNoteKey('MATCH_REVIEW', `ip:${host.ip}`), category: 'MATCH_REVIEW', scope: 'asset', label: host.hostname || host.ip, devices: [host.hostname || host.ip], action: 'review_match', scannedAt: null });
    }
  }
  return [...items, ...groups.values()];
}

export async function coverageNoteItems(db: Pick<Db, 'select'>, orgId: string) {
  const [settings, coverage, saved] = await Promise.all([readSettings(db, orgId), coverageOf(db, orgId), db.select().from(coverageNotes).where(eq(coverageNotes.orgId, orgId))]);
  const policy = settings.exceptionPolicy;
  const byKey = new Map(saved.map((row) => [row.key, row]));
  const counts = countByCategory(coverage.rows, coverage.unmatched);
  const items: CoverageNoteItem[] = noteTargets(coverage.rows, coverage.unmatched, policy).map((target) => {
    const note = byKey.get(target.key);
    return { ...target, note: note?.note ?? '', updatedBy: note?.updatedBy ?? '', updatedAt: note?.updatedAt.toISOString() ?? '' };
  });
  return { policy, counts, items, check: preflight(counts, items, policy) };
}
