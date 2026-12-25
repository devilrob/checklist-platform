import { adChoice, type Choice, cloudChoice, nameOf } from '../choose.js';
import type { RequestDetail } from '../model.js';

export type Way = 'copy' | 'role' | 'hand';
/** Left out: it comes from the person being copied, or from the settings. */
export interface Form { firstName: string; lastName: string; sam: string; admin: boolean; targetOu: string; department?: string; office?: string; title?: string; company?: string; description?: string }

/** A new person being prepared. It lives while the application is open, so that going to another screen loses nothing. Passwords are never part of it. */
export interface Draft {
  /** The same on every attempt, so a second click or a retry never makes a second account. */
  id: string;
  form: Form;
  way: Way | null;
  /** The username of the person being copied. */
  copy: string;
  chosen: Choice[];
  /** Taken out by hand: the role does not put them back. */
  declined: string[];
  /** Which person or role `chosen` already follows. */
  applied: string;
  capped: boolean;
}

export const NOTHING = 'none';
const blank = (): Draft => ({ id: crypto.randomUUID(), form: { firstName: '', lastName: '', sam: '', admin: false, targetOu: '' }, way: null, copy: '', chosen: [], declined: [], applied: NOTHING, capped: false });
let kept: { user: string; draft: Draft } | null = null;

/** Only for who wrote it: another person signing in on the same browser starts from nothing. */
export const draftOf = (user: string): Draft => (kept?.user === user ? kept.draft : blank());
export const keepDraft = (user: string, draft: Draft) => { kept = { user, draft }; };
export const dropDraft = () => { kept = null; };

/** Another attempt at a request that failed, with the same data. Groups that give power are chosen again by hand, never brought. */
export function draftFrom({ plan, templateSam }: RequestDetail): Draft {
  const power = new Set((plan.privileged ?? []).map((dn) => dn.toLowerCase()));
  const { sam, targetOu, department, office, title, company, description } = plan;
  return {
    ...blank(), way: templateSam ? 'copy' : 'hand', copy: templateSam ?? '', applied: templateSam ? `copy:${templateSam}` : NOTHING,
    form: { firstName: plan.givenName, lastName: plan.surname, sam, admin: plan.displayName.endsWith(' (Admin)'), targetOu, department, office, title, company, description },
    chosen: [...plan.adGroups.filter((dn) => !power.has(dn.toLowerCase())).map((dn) => adChoice(dn, nameOf(dn))), ...plan.cloudItems.map(cloudChoice)],
  };
}
