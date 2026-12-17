const PLACEHOLDERS = new Set(['test', 'testing', 'na', 'n/a', 'none', 'ok', 'okay', 'todo', 'tbd', 'asdf', 'xxx', 'x', 'pending', 'review', 'needs review', 'approved', 'approved exception', 'exception']);
export const MIN_LETTERS = 8;

export type PlaceholderReason = 'empty' | 'placeholder' | 'symbols' | 'too_short' | 'repeats_status';

/**
 * Why a note says nothing, or null when it does. It looks only at the words, so a person can still write something wrong,
 * but "n/a" or the state typed again no longer passes as an explanation.
 */
export function placeholderReason(note: string, status = ''): PlaceholderReason | null {
  const text = note.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!text) return 'empty';
  if (PLACEHOLDERS.has(text.replace(/[.!]+$/, ''))) return text === status.trim().toLowerCase() ? 'repeats_status' : 'placeholder';
  const letters = text.match(/\p{L}/gu)?.length ?? 0;
  if (letters === 0) return 'symbols';
  if (letters < MIN_LETTERS) return 'too_short';
  return null;
}
