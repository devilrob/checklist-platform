export type Policy = 'login' | 'admin' | 'upload' | 'download' | 'publicStatus' | 'module' | 'general';

export interface Limit { max: number; windowMs: number }

/** How many requests one address may make in a window, by kind of request. */
export const LIMITS: Record<Policy, Limit> = {
  login: { max: 10, windowMs: 5 * 60_000 },
  admin: { max: 180, windowMs: 60_000 },
  upload: { max: 60, windowMs: 60_000 },
  download: { max: 60, windowMs: 60_000 },
  publicStatus: { max: 120, windowMs: 60_000 },
  module: { max: 1200, windowMs: 60_000 },
  general: { max: 300, windowMs: 60_000 },
};

const ADMIN = /^\/api\/(users|groups|settings|system|directory-login|security|auth\/2fa)(\/|$)/;
const DOWNLOAD = /(\/files\/|\/download|\/export|\.zip$|\.xlsx$|\.docx$|\.pdf$)/;
const CORE = /^\/api\/(auth|setup|health|branding)(\/|$)/;

/** The one policy a request falls under, or null for what is never limited (health checks, the assets of the page). */
export function policyFor(method: string, url: string, contentType = ''): Policy | null {
  const path = url.split('?')[0] ?? '';
  if (!path.startsWith('/api/')) return null;
  if (path.startsWith('/api/health')) return null;
  if (method === 'POST' && path === '/api/auth/login') return 'login';
  if (path.startsWith('/api/notifications/public/')) return 'publicStatus';
  if (contentType.startsWith('multipart/')) return 'upload';
  if (method === 'GET' && DOWNLOAD.test(path)) return 'download';
  if (ADMIN.test(path)) return 'admin';
  return CORE.test(path) ? 'general' : 'module';
}

interface Counter { count: number; resetAt: number }

/** Counts requests per address and policy in memory. A restart clears it, which only ever lets people through. */
export class RateLimiter {
  private readonly counters = new Map<string, Counter>();
  private requests = 0;

  /** Seconds to wait when the request is over the limit, or 0 when it may go on. */
  hit(policy: Policy, address: string, now = Date.now()): number {
    const limit = LIMITS[policy];
    const key = `${policy}|${address}`;
    let counter = this.counters.get(key);
    if (!counter || counter.resetAt <= now) {
      counter = { count: 0, resetAt: now + limit.windowMs };
      this.counters.set(key, counter);
    }
    counter.count += 1;
    if (++this.requests % 1000 === 0) this.sweep(now);
    return counter.count > limit.max ? Math.max(1, Math.ceil((counter.resetAt - now) / 1000)) : 0;
  }

  private sweep(now: number) {
    for (const [key, counter] of this.counters) if (counter.resetAt <= now) this.counters.delete(key);
  }
}

/** One address without its port, and an IPv4 address carried in IPv6 as plain IPv4, so both spellings count together. */
export const canonicalAddress = (address: string): string => address.replace(/^::ffff:/i, '').replace(/^\[(.*)\](:\d+)?$/, '$1');
