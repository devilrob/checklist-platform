export interface TrailEntry { at: string; method: string; path: string; status: number; milliseconds: number; requestId: string }

export const SLOW_MILLISECONDS = 1000;
const CAPACITY = 50;

/** Ids and long numbers out of a path, so a trail never holds who or what a request was about. */
export function normalizePath(path: string): string {
  return path
    .split('?')[0]!
    .replaceAll(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, ':id')
    .replaceAll(/\/\d+(?=\/|$)/g, '/:n');
}

/**
 * The most recent server errors and slow requests of this process, for the status screen. Only method, path without ids, status and time:
 * never a body, a query or an address. It starts empty after a restart; the log has the full history.
 */
export class RequestTrail {
  private readonly failed: TrailEntry[] = [];
  private readonly slow: TrailEntry[] = [];

  record(entry: { method: string; path: string; status: number; milliseconds: number; requestId: string }, now: Date = new Date()): void {
    const item: TrailEntry = { at: now.toISOString(), ...entry, path: normalizePath(entry.path), milliseconds: Math.round(entry.milliseconds) };
    if (item.status >= 500) this.push(this.failed, item);
    if (item.milliseconds >= SLOW_MILLISECONDS) this.push(this.slow, item);
  }

  errors(): TrailEntry[] { return [...this.failed]; }
  slowest(): TrailEntry[] { return [...this.slow]; }

  private push(list: TrailEntry[], item: TrailEntry): void {
    list.unshift(item);
    if (list.length > CAPACITY) list.pop();
  }
}

/** One per process: the API records into it and the status screen reads it. */
export const requestTrail = new RequestTrail();
