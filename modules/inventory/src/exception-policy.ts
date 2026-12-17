import { z } from 'zod';
import type { CoverageRow } from './model.js';
import { placeholderReason, type PlaceholderReason } from './note-quality.js';

/** The four ways a device can lack scan coverage; each has its own rules for notes and for the report. */
export const EXCEPTION_CATEGORIES = ['NO_REPORT_HOST_EVIDENCE', 'MATCH_REVIEW', 'SCAN_INCOMPLETE', 'STALE'] as const;
export type ExceptionCategory = (typeof EXCEPTION_CATEGORIES)[number];
export const NOTE_MODES = ['disabled', 'optional', 'required'] as const;
export const BEHAVIORS = ['no_action', 'informational', 'warn', 'require_meaningful_note'] as const;
export const INDEX_MODES = ['auto', 'on', 'off'] as const;
export const PLACEHOLDER_ACTIONS = ['informational', 'warn', 'block_when_required'] as const;
export type Behavior = (typeof BEHAVIORS)[number];

/** Where a note is written: one per device, or one for a whole kind of device. */
export const NOTE_SCOPES = {
  NO_REPORT_HOST_EVIDENCE: ['asset', 'disabled'],
  MATCH_REVIEW: ['asset', 'disabled'],
  SCAN_INCOMPLETE: ['grouped_scope_report', 'individual_assets', 'disabled'],
  STALE: ['grouped_scope', 'individual_assets', 'disabled'],
} as const satisfies Record<ExceptionCategory, readonly string[]>;

const categorySchema = z.object({
  enabled: z.boolean(), showInSummary: z.boolean(), showInQueue: z.boolean(),
  requiredNotesMode: z.enum(NOTE_MODES), generationBehavior: z.enum(BEHAVIORS),
  includeInWorkbookDetail: z.boolean(), includeInActionSheetIndex: z.enum(INDEX_MODES), noteScope: z.string(),
});
export type CategoryPolicy = Omit<z.infer<typeof categorySchema>, 'noteScope'> & { noteScope: string };

export const DEFAULT_CATEGORIES: Record<ExceptionCategory, CategoryPolicy> = {
  NO_REPORT_HOST_EVIDENCE: { enabled: true, showInSummary: true, showInQueue: true, requiredNotesMode: 'optional', generationBehavior: 'warn', includeInWorkbookDetail: true, includeInActionSheetIndex: 'auto', noteScope: 'asset' },
  MATCH_REVIEW: { enabled: true, showInSummary: true, showInQueue: true, requiredNotesMode: 'required', generationBehavior: 'require_meaningful_note', includeInWorkbookDetail: true, includeInActionSheetIndex: 'auto', noteScope: 'asset' },
  SCAN_INCOMPLETE: { enabled: true, showInSummary: true, showInQueue: true, requiredNotesMode: 'optional', generationBehavior: 'warn', includeInWorkbookDetail: true, includeInActionSheetIndex: 'auto', noteScope: 'grouped_scope_report' },
  STALE: { enabled: true, showInSummary: true, showInQueue: true, requiredNotesMode: 'disabled', generationBehavior: 'informational', includeInWorkbookDetail: true, includeInActionSheetIndex: 'auto', noteScope: 'disabled' },
};

export const exceptionPolicySchema = z.object({
  /** Goes up whenever a rule that changes what a report says is changed, so a report can say which rules it was built under. */
  policyVersion: z.number().int().min(1),
  categories: z.object(Object.fromEntries(EXCEPTION_CATEGORIES.map((key) => [key, categorySchema])) as Record<ExceptionCategory, typeof categorySchema>),
  placeholderValidation: z.object({ enabled: z.boolean(), action: z.enum(PLACEHOLDER_ACTIONS), deploymentWarning: z.boolean() }),
}).superRefine((policy, context) => {
  for (const key of EXCEPTION_CATEGORIES) {
    const row = policy.categories[key];
    const at = (field: string, message: string) => context.addIssue({ code: 'custom', path: ['categories', key, field], message });
    if (!(NOTE_SCOPES[key] as readonly string[]).includes(row.noteScope)) at('noteScope', 'invalid_scope');
    if (row.generationBehavior === 'require_meaningful_note' && row.requiredNotesMode !== 'required') at('requiredNotesMode', 'must_be_required');
    if (row.generationBehavior === 'require_meaningful_note' && row.noteScope === 'disabled') at('noteScope', 'scope_disabled');
  }
});
export type ExceptionPolicy = z.infer<typeof exceptionPolicySchema>;

export const DEFAULT_EXCEPTION_POLICY: ExceptionPolicy = {
  policyVersion: 1, categories: DEFAULT_CATEGORIES, placeholderValidation: { enabled: true, action: 'block_when_required', deploymentWarning: true },
};

const STRENGTH: Behavior[] = ['no_action', 'informational', 'warn', 'require_meaningful_note'];

/** Old evidence is not coverage: it never gets less attention than a device nobody scanned. */
function atLeastAsStrictAsUnscanned(row: CategoryPolicy, unscanned: CategoryPolicy): CategoryPolicy {
  const current = row.enabled ? row.generationBehavior : 'no_action';
  if (!unscanned.enabled || STRENGTH.indexOf(unscanned.generationBehavior) <= STRENGTH.indexOf(current)) return row;
  const needsNote = unscanned.generationBehavior === 'require_meaningful_note';
  return { ...row, enabled: true, generationBehavior: unscanned.generationBehavior, requiredNotesMode: needsNote ? 'required' : row.requiredNotesMode, noteScope: needsNote && row.noteScope === 'disabled' ? 'individual_assets' : row.noteScope };
}

/** What a category really does: a switched-off one shows nothing and asks for nothing. */
export function effective(policy: ExceptionPolicy, key: ExceptionCategory): CategoryPolicy {
  let row = policy.categories[key];
  if (key === 'STALE') row = atLeastAsStrictAsUnscanned(row, policy.categories.NO_REPORT_HOST_EVIDENCE);
  return row.enabled ? row : { ...row, showInSummary: false, showInQueue: false, requiredNotesMode: 'disabled', generationBehavior: 'no_action', includeInWorkbookDetail: false, includeInActionSheetIndex: 'off', noteScope: 'disabled' };
}

/** The category a coverage row falls in, or null when it is covered. A scanner that gave an incomplete report leaves its kind of device unknown. */
export function categoryOf(row: Pick<CoverageRow, 'state'>): ExceptionCategory | null {
  if (row.state === 'not_scanned') return 'NO_REPORT_HOST_EVIDENCE';
  if (row.state === 'stale') return 'STALE';
  if (row.state === 'unknown') return 'SCAN_INCOMPLETE';
  return null;
}

export const CATEGORY_LABELS: Record<ExceptionCategory, string> = {
  NO_REPORT_HOST_EVIDENCE: 'No Report Host Evidence', MATCH_REVIEW: 'Match Review', SCAN_INCOMPLETE: 'Scan Incomplete', STALE: 'Stale Evidence',
};

export type QuickAction = 'reset' | 'disable_notes' | 'reporting_only' | 'hide_summary';
export const QUICK_ACTIONS: QuickAction[] = ['reset', 'disable_notes', 'reporting_only', 'hide_summary'];

/** Shortcuts: restore the defaults, stop asking for notes, only report, or hide the categories from the summary. */
export function quickAction(policy: ExceptionPolicy, action: QuickAction): ExceptionPolicy {
  if (action === 'reset') return { ...DEFAULT_EXCEPTION_POLICY, policyVersion: policy.policyVersion + 1 };
  const categories = { ...policy.categories };
  for (const key of EXCEPTION_CATEGORIES) {
    if (action === 'disable_notes') categories[key] = { ...categories[key], requiredNotesMode: 'disabled', generationBehavior: categories[key].generationBehavior === 'require_meaningful_note' ? 'warn' : categories[key].generationBehavior };
    if (action === 'reporting_only') categories[key] = { ...categories[key], enabled: true, showInSummary: true, requiredNotesMode: 'disabled', generationBehavior: 'no_action' };
    if (action === 'hide_summary') categories[key] = { ...categories[key], showInSummary: false };
  }
  return { ...policy, categories, policyVersion: policy.policyVersion + 1 };
}

/** Only what changes what a report says counts as a new version of the rules. */
const sorted = (value: unknown): unknown => (Array.isArray(value) ? value.map(sorted) : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, inner]) => [key, sorted(inner)])) : value);
export const materialOf = (policy: ExceptionPolicy) => JSON.stringify(sorted({ categories: policy.categories, placeholderValidation: policy.placeholderValidation }));

export function capabilities() {
  return {
    categories: EXCEPTION_CATEGORIES.map((id) => ({ id, label: CATEGORY_LABELS[id], default: DEFAULT_CATEGORIES[id], noteScopes: [...NOTE_SCOPES[id]] })),
    noteModes: [...NOTE_MODES], behaviors: [...BEHAVIORS], indexModes: [...INDEX_MODES], placeholderActions: [...PLACEHOLDER_ACTIONS],
  };
}

/** One thing a note can be written about: a device, or a whole kind of device. */
export interface CoverageNoteItem {
  key: string;
  category: ExceptionCategory;
  scope: 'asset' | 'group';
  label: string;
  devices: string[];
  /** What to do about it, and when the device was last scanned: the evidence the note answers to. */
  action: string;
  scannedAt: string | null;
  note: string;
  updatedBy: string;
  updatedAt: string;
}

export interface Preflight {
  policyVersion: number;
  counts: Record<ExceptionCategory, number>;
  blockers: { category: ExceptionCategory; count: number; items: { key: string; device: string; reason: PlaceholderReason }[] }[];
  warnings: { category: ExceptionCategory | 'PLACEHOLDER'; count: number }[];
  information: { category: ExceptionCategory | 'PLACEHOLDER'; count: number }[];
  placeholders: { category: ExceptionCategory; key: string; device: string; reason: PlaceholderReason }[];
  deploymentWarning: boolean;
  allowed: boolean;
  requiresConfirmation: boolean;
}

/** What to tell before generating the report: what blocks it, what needs a yes, and what is only information. */
export function preflight(counts: Record<ExceptionCategory, number>, items: CoverageNoteItem[], policy: ExceptionPolicy): Preflight {
  const blockers: Preflight['blockers'] = [];
  const warnings: Preflight['warnings'] = [];
  const information: Preflight['information'] = [];
  const placeholders: Preflight['placeholders'] = [];
  for (const category of EXCEPTION_CATEGORIES) {
    const row = effective(policy, category);
    const count = counts[category];
    if (!count || row.generationBehavior === 'no_action') continue;
    const mine = items.filter((item) => item.category === category);
    const bad = (item: CoverageNoteItem) => (policy.placeholderValidation.enabled ? placeholderReason(item.note, CATEGORY_LABELS[category]) : item.note.trim() ? null : ('empty' as const));
    if (row.generationBehavior === 'informational') information.push({ category, count });
    if (row.generationBehavior === 'warn') warnings.push({ category, count });
    if (row.generationBehavior === 'require_meaningful_note') {
      const missing = mine.filter((item) => bad(item));
      if (missing.length || !mine.length) blockers.push({ category, count: missing.length || count, items: missing.slice(0, 25).map((item) => ({ key: item.key, device: item.label, reason: bad(item)! })) });
    }
    if (policy.placeholderValidation.enabled) for (const item of mine) {
      const reason = item.note.trim() ? placeholderReason(item.note, CATEGORY_LABELS[category]) : null;
      if (reason) placeholders.push({ category, key: item.key, device: item.label, reason });
    }
  }
  if (placeholders.length) {
    const action = policy.placeholderValidation.action;
    if (action === 'warn') warnings.push({ category: 'PLACEHOLDER', count: placeholders.length });
    if (action === 'informational') information.push({ category: 'PLACEHOLDER', count: placeholders.length });
    if (action === 'block_when_required') {
      for (const category of EXCEPTION_CATEGORIES) {
        const row = effective(policy, category);
        if (row.requiredNotesMode !== 'required' || blockers.some((entry) => entry.category === category)) continue;
        const mine = placeholders.filter((entry) => entry.category === category);
        if (mine.length) blockers.push({ category, count: mine.length, items: mine.slice(0, 25).map((entry) => ({ key: entry.key, device: entry.device, reason: entry.reason })) });
      }
    }
  }
  return {
    policyVersion: policy.policyVersion, counts, blockers, warnings, information, placeholders,
    deploymentWarning: policy.placeholderValidation.deploymentWarning && placeholders.length > 0,
    allowed: blockers.length === 0, requiresConfirmation: blockers.length === 0 && warnings.length > 0,
  };
}
