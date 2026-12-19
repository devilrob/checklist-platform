import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { canonicalAddress, LIMITS, policyFor, RateLimiter } from '../dist/rate-limits.js';
import { PASSWORD, startPlatform } from './harness.js';

describe('which policy a request falls under', () => {
  it('picks one by what the request is', () => {
    const cases: [string, string, string | undefined, string | null][] = [
      ['POST', '/api/auth/login', undefined, 'login'],
      ['GET', '/api/auth/me', undefined, 'general'],
      ['GET', '/api/users', undefined, 'admin'],
      ['PUT', '/api/system/backups/schedule', undefined, 'admin'],
      ['POST', '/api/knowledge/files', 'multipart/form-data; boundary=x', 'upload'],
      ['GET', '/api/knowledge/files/abc', undefined, 'download'],
      ['GET', '/api/inventory/report-runs/1/sources.zip', undefined, 'download'],
      ['GET', '/api/notifications/public/token', undefined, 'publicStatus'],
      ['GET', '/api/checklist/templates', undefined, 'module'],
      ['GET', '/api/health/ready', undefined, null],
      ['GET', '/assets/app.js', undefined, null],
    ];
    for (const [method, url, type, expected] of cases) expect([url, policyFor(method, url, type)]).toEqual([url, expected]);
  });

  it('counts each address and policy apart, and starts again after the window', () => {
    const limiter = new RateLimiter();
    const { max, windowMs } = LIMITS.login;
    for (let index = 0; index < max; index += 1) expect(limiter.hit('login', '10.0.0.1', 1000)).toBe(0);
    expect(limiter.hit('login', '10.0.0.1', 1000)).toBe(300);
    expect(limiter.hit('login', '10.0.0.2', 1000)).toBe(0);
    expect(limiter.hit('admin', '10.0.0.1', 1000)).toBe(0);
    expect(limiter.hit('login', '10.0.0.1', 1000 + windowMs)).toBe(0);
  });

  it('counts an address once whatever way it is written', () => {
    expect(canonicalAddress('::ffff:10.0.0.9')).toBe('10.0.0.9');
    expect(canonicalAddress('10.0.0.9')).toBe('10.0.0.9');
    expect(canonicalAddress('[2001:db8::1]:5000')).toBe('2001:db8::1');
  });
});

describe('with the limits on', () => {
  let platform: Awaited<ReturnType<typeof startPlatform>>;
  beforeAll(async () => {
    platform = await startPlatform({}, { RATE_LIMITS: 'on' });
    await platform.client().call('POST', '/api/setup', { organizationName: 'Example Co', displayName: 'Admin', email: 'admin@example.com', password: PASSWORD, code: await platform.setupCode() });
  });
  afterAll(() => platform?.stop());

  it('answers 429 with the policy and when to try again, without touching health checks', async () => {
    const results: number[] = [];
    let last: Awaited<ReturnType<ReturnType<typeof platform.client>['call']>> | undefined;
    for (let index = 0; index < 12; index += 1) {
      last = await platform.client().call('POST', '/api/auth/login', { email: 'nobody@example.com', password: 'wrong' });
      results.push(last.status);
    }
    expect(results.filter((status) => status === 429).length).toBeGreaterThan(0);
    expect(last!.body).toMatchObject({ error: 'rate_limited', policy: 'login' });
    expect(Number(last!.headers['retry-after'])).toBeGreaterThan(0);
    for (let index = 0; index < 5; index += 1) expect((await platform.client().call('GET', '/api/health')).status).toBe(200);
  });
});
