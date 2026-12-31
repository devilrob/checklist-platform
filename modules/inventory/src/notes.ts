import { suggestNote } from './suggest-note.js';
import { type Asset, type Gap, type NoteIssue, type NotePolicy, type NoteStatus, policyOf, UNREGISTERED } from './model.js';

/**
 * The note a person keeps about what a device is missing, as V7 keeps it: it belongs to the device and to
 * that set of gaps, so when the gaps change the old note no longer answers for them.
 */
export const SYSTEMS: { column: Gap; name: string; issue: NoteIssue; label: string }[] = [
  { column: 'ad', name: 'AD', issue: 'Missing AD', label: 'AD' },
  { column: 'register', name: 'Inventory', issue: UNREGISTERED, label: 'Inventory' },
  { column: 'locationLogic', name: 'Location Logic', issue: 'Missing Location Logic', label: 'LL' },
  { column: 'manageEngine', name: 'ManageEngine', issue: 'Missing ManageEngine', label: 'ManageEngine' },
  { column: 'mdr', name: 'MDR', issue: 'Missing MDR', label: 'MDR' },
  { column: 'intune', name: 'Intune', issue: 'Missing Intune', label: 'Intune' },
];
export const NO_IP: NoteIssue = 'No Valid IP';
export const SEVERAL: NoteIssue = 'Missing Systems';

/** A note under review that is older than this asks to be looked at again. */
export const STALE_DAYS = 30;
/** A saved note with no gap left is put away after this. */
export const ARCHIVE_DAYS = 90;
const DAY = 86_400_000;
const COVERAGE_CLAIM = /\b(already|all\s*ready|ya)\s+(onboard|protected|covered|installed)|\bonboarded\b|\bdefender\b|\bsophos\b/i;

export interface SavedNote {
  noteKey: string;
  assetKey: string;
  device: string;
  problem: string;
  status: NoteStatus;
  note: string;
  updatedBy: string;
  updatedAt: string;
}

export interface NoteItem {
  key: string;
  asset: Asset;
  issues: NoteIssue[];
  problem: string;
  status: NoteStatus;
  note: string;
  updatedBy: string;
  updatedAt: string;
  /** Words to start a note from, built from the data: never saved by itself. */
  suggestion: string;
  /** There is a note that says why. */
  satisfied: boolean;
  /** The policy asks for a note about one of these gaps. */
  required: boolean;
  /** An approved exception that the policy counts as closed. */
  closed: boolean;
  /** Counts in the summary and the action lists. */
  inSummary: boolean;
  stale: boolean;
  /** The note says the device is protected while the data says it is not. */
  claimsCoverage: boolean;
}

export const noteKey = (assetKey: string, labels: string[]) => [assetKey.toUpperCase(), 'GROUP', ...labels.map((label) => label.toUpperCase()).sort()].join('|');

const ageDays = (updatedAt: string, now: number) => Math.max(0, Math.floor((now - Date.parse(updatedAt)) / DAY));

/** One entry per device with something missing (network-only equipment has nothing expected of it, and a template can leave its devices out of the report). */
export function noteItems(assets: Asset[], saved: Map<string, SavedNote>, policy: NotePolicy, now = Date.now()): NoteItem[] {
  const items = assets.filter((asset) => asset.counted && !asset.network).flatMap((asset): NoteItem[] => {
    const missing = SYSTEMS.filter((system) => asset.missing.includes(system.column));
    const noIp = !asset.ip;
    if (!missing.length && !noIp) return [];
    const issues = [...missing.map((system) => system.issue), ...(noIp ? [NO_IP] : [])];
    const labels = [...missing.map((system) => system.label), ...(noIp ? [NO_IP] : [])].sort((a, b) => a.localeCompare(b));
    const key = noteKey(asset.key, labels);
    const stored = saved.get(key);
    const kinds: NoteIssue[] = missing.length > 1 ? [...issues, SEVERAL] : issues;
    const status = stored?.status ?? 'Needs Review';
    const note = stored?.note ?? '';
    const closed = status === 'Approved Exception' && policy.excludeApproved;
    return [{
      key, asset, issues, problem: labels.join(', '), status, note, updatedBy: stored?.updatedBy ?? '', updatedAt: stored?.updatedAt ?? '',
      suggestion: suggestNote({ name: asset.name, missing: asset.missing, hasIp: !noIp, presence: asset.presence, staleIn: asset.staleIn, possibleSophos: asset.possibleSophos }),
      satisfied: Boolean(note.trim()),
      required: kinds.some((issue) => policy.required.includes(policyOf(issue))),
      closed,
      inSummary: !closed && kinds.some((issue) => policy.priority.includes(policyOf(issue))),
      stale: status === 'Needs Review' && Boolean(stored) && ageDays(stored!.updatedAt, now) > STALE_DAYS,
      claimsCoverage: issues.includes('Missing MDR') && COVERAGE_CLAIM.test(note),
    }];
  });
  // What still needs a person first, then what is documented, then the approved exceptions.
  const rank = (item: NoteItem) => (item.status === 'Approved Exception' ? 2 : item.satisfied ? 1 : 0);
  return items.sort((a, b) => rank(a) - rank(b) || a.asset.name.localeCompare(b.asset.name));
}

/** Notes without a current gap: kept so an exception that was solved, or whose device left, can still be seen. */
export function resolvedNotes(saved: Iterable<SavedNote>, items: NoteItem[], now = Date.now()) {
  const current = new Set(items.map((item) => item.asset.key));
  return [...saved]
    .filter((note) => !current.has(note.assetKey))
    .map((note) => ({ ...note, archived: ageDays(note.updatedAt, now) > ARCHIVE_DAYS }))
    .sort((a, b) => a.device.localeCompare(b.device));
}

/** The required notes still to be written: while there are any, the policy can hold the report back. */
export const missingRequired = (items: NoteItem[]) => items.filter((item) => item.required && !item.satisfied);
