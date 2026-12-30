import { z } from 'zod';
import { en, es } from './web/register-texts.js';

/** The states a device can be in. Each company names its own; what a state means decides how the device is treated. Pure. */

export const STATES_KEY = 'inventory.states';
/** `idle`: kept and in no one's hands. `out`: nothing is expected of the device, and it leaves the list of devices, never the register. */
export const MEANINGS = ['in', 'idle', 'out'] as const;
export type Meaning = (typeof MEANINGS)[number];
/** The ones a company starts with; their words are the application's, in each language, until the company writes its own. */
export const BUILT_IN = ['active', 'spare', 'loaned', 'needs_repair', 'in_repair', 'retired', 'donated', 'disposal', 'historical'] as const;
/** A new device is in this one unless something else is said, so it is always there. */
export const FIRST_STATE = 'active';
/** One of the above, or the id of one the company made. */
export type DeviceState = string;

const isBuiltIn = (id: string) => (BUILT_IN as readonly string[]).includes(id);
const stateSchema = z.object({ name: z.string().trim().max(60), meaning: z.enum(MEANINGS), /** Nobody puts a device in it without a document that backs it. */ document: z.boolean(), /** Not offered any more; the devices in it stay. */ hidden: z.boolean() });
/** `id` is null in one just made. */
export const statesSchema = z.object({ states: z.array(stateSchema.extend({ id: z.union([z.enum(BUILT_IN), z.uuid()]).nullable() })).min(1).max(40) });
export type StateInput = z.infer<typeof statesSchema>['states'][number];
export type StateDef = Omit<StateInput, 'id'> & { id: string };
export interface StateView extends StateDef { inUse: number }

const MEANT: Record<(typeof BUILT_IN)[number], Meaning> = { active: 'in', spare: 'idle', loaned: 'in', needs_repair: 'in', in_repair: 'in', retired: 'out', donated: 'out', disposal: 'out', historical: 'out' };
export const DEFAULT_STATES: StateDef[] = BUILT_IN.map((id) => ({ id, name: '', meaning: MEANT[id], document: id === 'donated' || id === 'disposal', hidden: false }));

export const stateWord = (state: Pick<StateDef, 'id' | 'name'>, language: 'en' | 'es'): string => state.name || (language === 'es' ? es : en).states[state.id as 'active'] || state.id;

export class States {
  private readonly byId: Map<string, StateDef>;
  constructor(readonly list: StateDef[] = DEFAULT_STATES) { this.byId = new Map(list.map((state) => [state.id, state])); }
  has(id: string): boolean { return this.byId.has(id); }
  /** A device can be put in it now. */
  offers(id: string): boolean { return this.byId.get(id)?.hidden === false; }
  isOut(id: string): boolean { return this.byId.get(id)?.meaning === 'out'; }
  /** Nobody has a device in one of these. */
  frees(id: string): boolean { const meaning = this.byId.get(id)?.meaning; return meaning === 'idle' || meaning === 'out'; }
  asksDocument(id: string): boolean { return this.byId.get(id)?.document ?? false; }
  /** The ids of those out of service. */
  get out(): string[] { return this.list.filter((state) => state.meaning === 'out').map((state) => state.id); }
}

/** Why the states cannot be saved like this, or null. A state that a device is in is hidden, not deleted, and keeps its meaning. */
export function problemOfStates(next: StateInput[], now: StateDef[], used: ReadonlySet<string>): string | null {
  const before = new Map(now.map((state) => [state.id, state]));
  const kept = new Map(next.flatMap((state) => (state.id ? [[state.id, state] as const] : [])));
  if (next.some((state) => state.id && !before.has(state.id)) || kept.size !== next.filter((state) => state.id).length) return 'state_unknown';
  if (next.some((state) => !state.name && !(state.id && isBuiltIn(state.id)))) return 'state_unnamed';
  const first = kept.get(FIRST_STATE);
  if (!first || first.meaning !== 'in' || first.hidden) return 'state_first';
  if (now.some((state) => used.has(state.id) && kept.get(state.id)?.meaning !== state.meaning)) return 'state_in_use';
  // Two with one word, in either language, could not be told apart in a sheet.
  const words = next.map((state) => [...new Set((['en', 'es'] as const).map((language) => stateWord({ id: state.id ?? '', name: state.name }, language).toLowerCase()))]).flat();
  return new Set(words).size === words.length ? null : 'state_repeated';
}
