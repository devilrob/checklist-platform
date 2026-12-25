import type { IncidentDetail, IncidentType } from '../model.js';
import { SPECS } from '../model.js';

/** A notice being written. It lives while the application is open, so that going to another screen loses nothing. */
export interface Draft {
  /** The same on every attempt, so a second click or a retry never makes a second notice. */
  id: string;
  type: IncidentType | null;
  /** Each kind keeps its own, so that trying another one erases nothing. */
  fields: Partial<Record<IncidentType, Record<string, string>>>;
  templateId: string;
  number: string;
  to: string | null;
  cc: string | null;
  bcc: string | null;
  later: boolean;
  sendAt: string;
}

const blank = (): Draft => ({ id: crypto.randomUUID(), type: null, fields: {}, templateId: '', number: '', to: null, cc: null, bcc: null, later: false, sendAt: '' });
let kept: { user: string; draft: Draft } | null = null;

/** Only for who wrote it: another person signing in on the same browser starts from nothing. */
export const draftOf = (user: string): Draft => (kept?.user === user ? kept.draft : blank());
export const keepDraft = (user: string, draft: Draft) => { kept = { user, draft }; };
export const dropDraft = () => { kept = null; };

/** A new notice that starts from one already written. Its number and its times belonged to the other. */
export function draftFrom(item: IncidentDetail): Draft {
  const fields = Object.fromEntries(SPECS[item.type].filter((spec) => spec.kind !== 'when' && item.fields[spec.key]).map((spec) => [spec.key, item.fields[spec.key]!]));
  return { ...blank(), type: item.type, fields: { [item.type]: fields }, to: item.to.join('\n'), cc: item.cc.join('\n'), bcc: item.bcc.join('\n') };
}
