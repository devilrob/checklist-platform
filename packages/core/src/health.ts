export type HealthState = 'healthy' | 'degraded' | 'unhealthy' | 'unknown';

export interface HealthNode {
  id: string;
  state: HealthState;
  detail?: string;
  at: string;
  children?: HealthNode[];
}

export type Probe = () => Promise<{ state: HealthState; detail?: string }>;

/** Fails with the name of what took too long, so the answer says which check hung. */
export function withTimeout<T>(work: Promise<T>, ms: number, name: string): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${name} did not answer in ${ms} ms`)), ms);
  });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

/**
 * A check that is run at most once per `ttlMs` however many people ask, and never for longer than `timeoutMs`.
 * A check that throws or hangs is `unhealthy` with the reason, never an error for the caller.
 */
export function cachedCheck(id: string, probe: Probe, options: { ttlMs?: number; timeoutMs?: number; now?: () => number } = {}): () => Promise<HealthNode> {
  const { ttlMs = 15_000, timeoutMs = 1_000, now = Date.now } = options;
  let last: { at: number; node: HealthNode } | null = null;
  let running: Promise<HealthNode> | null = null;
  return async () => {
    if (last && now() - last.at < ttlMs) return last.node;
    // People who ask while it runs share the one run.
    running ??= withTimeout(probe(), timeoutMs, id)
      .then((result): HealthNode => ({ id, ...result, at: new Date(now()).toISOString() }))
      .catch((error: unknown): HealthNode => ({ id, state: 'unhealthy', detail: error instanceof Error ? error.message : 'failed', at: new Date(now()).toISOString() }))
      .then((node) => {
        last = { at: now(), node };
        return node;
      })
      .finally(() => {
        running = null;
      });
    return running;
  };
}

/** `unhealthy` if any is; `degraded` if any is degraded or unknown; otherwise `healthy`. Nothing to look at is `unknown`. */
export function aggregate(states: HealthState[]): HealthState {
  if (states.length === 0) return 'unknown';
  if (states.includes('unhealthy')) return 'unhealthy';
  return states.some((state) => state === 'degraded' || state === 'unknown') ? 'degraded' : 'healthy';
}

/** A node whose state comes from its children. */
export function group(id: string, children: HealthNode[], at = new Date()): HealthNode {
  return { id, state: aggregate(children.map((child) => child.state)), at: at.toISOString(), children };
}
