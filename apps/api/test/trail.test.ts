import { normalizePath, RequestTrail, SLOW_MILLISECONDS } from '@platform/core';
import { describe, expect, it } from 'vitest';

const entry = (over: Partial<{ path: string; status: number; milliseconds: number }> = {}) => ({ method: 'GET', path: '/api/x', status: 200, milliseconds: 5, requestId: 'r1', ...over });

describe('the trail of recent errors and slow requests', () => {
  it('keeps only server errors and slow requests, newest first, and at most 50 of each', () => {
    const trail = new RequestTrail();
    trail.record(entry());
    trail.record(entry({ status: 404 }));
    expect([trail.errors(), trail.slowest()]).toEqual([[], []]);
    trail.record(entry({ status: 500, path: '/api/a' }));
    trail.record(entry({ status: 503, path: '/api/b' }));
    expect(trail.errors().map((item) => item.path)).toEqual(['/api/b', '/api/a']);
    trail.record(entry({ milliseconds: SLOW_MILLISECONDS - 1 }));
    trail.record(entry({ milliseconds: SLOW_MILLISECONDS + 0.4, path: '/api/slow' }));
    expect(trail.slowest().map((item) => [item.path, item.milliseconds])).toEqual([['/api/slow', 1000]]);
    for (let index = 0; index < 80; index += 1) trail.record(entry({ status: 500 }));
    expect(trail.errors()).toHaveLength(50);
  });

  it('never keeps what a request was about: ids, numbers and the query are dropped', () => {
    expect(normalizePath('/api/printers/3f2b8c1e-0a4d-4c6e-9b1a-1234567890ab/pin?q=secret')).toBe('/api/printers/:id/pin');
    expect(normalizePath('/api/files/42/download')).toBe('/api/files/:n/download');
    const trail = new RequestTrail();
    trail.record(entry({ status: 500, path: '/api/users/3f2b8c1e-0a4d-4c6e-9b1a-1234567890ab?email=a@example.com' }));
    expect(JSON.stringify(trail.errors())).not.toMatch(/example\.com|3f2b8c1e/);
  });
});
