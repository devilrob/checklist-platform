import type { NoteIssue } from './model.js';

export const COMBINATION_MODES = ['any', 'all', 'exact'] as const;
export type CombinationMode = (typeof COMBINATION_MODES)[number];

/**
 * Whether the systems a device is missing fit what was asked for. Nothing chosen fits everything; "any" wants at least
 * one of the chosen, "all" wants every chosen (and may have more), "exact" wants exactly the chosen and no other.
 */
export function matchesCombination(missing: readonly NoteIssue[], chosen: readonly NoteIssue[], mode: CombinationMode): boolean {
  if (!chosen.length) return true;
  const has = new Set(missing);
  if (mode === 'any') return chosen.some((issue) => has.has(issue));
  if (mode === 'all') return chosen.every((issue) => has.has(issue));
  return chosen.every((issue) => has.has(issue)) && missing.every((issue) => chosen.includes(issue));
}
