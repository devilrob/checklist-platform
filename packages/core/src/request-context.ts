import { createHmac } from 'node:crypto';
import { AsyncLocalStorage } from 'node:async_hooks';

/** Who is asking, in a form that is safe to store: the address itself is never kept. */
export interface RequestOrigin {
  /** Keyed hash of the address: the same person gives the same value, and the value cannot be turned back into an address. */
  ipHash: string;
  /** First three parts of an IPv4 address (the network), so "from the office" can be told from "from outside". Null for IPv6. */
  ipNetwork: string | null;
  userAgent: string | null;
}

const storage = new AsyncLocalStorage<RequestOrigin>();

export function describeOrigin(key: string, address: string, userAgent?: string): RequestOrigin {
  const v4 = address.replace(/^::ffff:/i, '');
  const parts = v4.split('.');
  return {
    ipHash: createHmac('sha256', key).update('ip:').update(v4).digest('hex').slice(0, 24),
    ipNetwork: parts.length === 4 && parts.every((part) => /^\d{1,3}$/.test(part)) ? `${parts.slice(0, 3).join('.')}.0/24` : null,
    userAgent: userAgent ? userAgent.slice(0, 200) : null,
  };
}

/** Runs `next` so that everything it starts, awaited or not, can ask who the request came from. */
export const runWithOrigin = <T>(origin: RequestOrigin, next: () => T): T => storage.run(origin, next);
export const currentOrigin = (): RequestOrigin | undefined => storage.getStore();
