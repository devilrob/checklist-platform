/** What a request needs somebody to look at, decided from its state and what is still to do for it. */
import type { Attention, RequestStatus } from './model.js';

export interface Facts {
  status: RequestStatus;
  simulated: boolean;
  imported: boolean;
  /** Somebody said it is taken care of. */
  settled: boolean;
  /** The same username was created afterwards: the attempt that failed no longer matters. */
  replaced: boolean;
  /** Cloud groups still to be added, and those given up on since it was last said to be taken care of. */
  waiting: number;
  failed: number;
  /** A password was made for the person and nobody has seen it yet. */
  password: boolean;
}

export function attentionOf(facts: Facts, live: boolean): Attention[] {
  // Nothing happened in a simulation, and history from the earlier version is only read.
  if (facts.simulated || facts.imported) return [];
  const found: Attention[] = [];
  if (facts.status === 'failed' && !facts.settled && !facts.replaced) found.push('failed');
  if (facts.status === 'partial' && !facts.settled) found.push('groups_missing');
  if (facts.failed > 0) found.push('cloud_failed');
  // Choosing the simulation again stops every write, also of what was already waiting.
  if (facts.waiting > 0 && facts.status !== 'creating' && !live) found.push('cloud_paused');
  if (facts.password) found.push('password');
  return found;
}
