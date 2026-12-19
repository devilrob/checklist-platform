import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PASSWORD, startPlatform } from './harness.js';

describe('denied requests and audit filters', () => {
  let platform: Awaited<ReturnType<typeof startPlatform>>;
  let admin: ReturnType<typeof platform.client>;
  let viewer: ReturnType<typeof platform.client>;
  const events = async (query = '') => (await admin.call('GET', `/api/audit${query}`)).body as { action: string; actor: string; target: string; id: number }[];

  beforeAll(async () => {
    platform = await startPlatform();
    admin = platform.client();
    await admin.call('POST', '/api/setup', { organizationName: 'Example Co', displayName: 'Admin', email: 'admin@example.com', password: PASSWORD, code: await platform.setupCode() });
    await admin.signIn('admin@example.com');
    await admin.call('POST', '/api/users', { email: 'viewer@example.com', displayName: 'Viewer', role: 'viewer', password: PASSWORD });
    viewer = platform.client();
    await viewer.signIn('viewer@example.com');
    await viewer.call('POST', '/api/auth/password', { currentPassword: PASSWORD, newPassword: `${PASSWORD}-2` });
    await viewer.signIn('viewer@example.com', `${PASSWORD}-2`);
  });
  afterAll(() => platform?.stop());

  it('records who asked for what they may not have, once a minute per route, without changing the answer', async () => {
    for (let index = 0; index < 3; index += 1) expect((await viewer.call('GET', '/api/audit?secret=1')).status).toBe(403);
    expect((await viewer.call('GET', '/api/system/alerts')).status).toBe(403);
    const denied = (await events('?action=permission.')).filter((event) => event.action === 'permission.denied');
    expect(denied.map((event) => [event.actor, event.target]).sort()).toEqual([
      ['viewer@example.com', 'GET /api/audit'],
      ['viewer@example.com', 'GET /api/system/alerts'],
    ]);
    expect(JSON.stringify(denied)).not.toContain('secret');
  });

  it('filters by the start of the action, the person and the date, and refuses a date it cannot read', async () => {
    expect((await events('?action=permission.')).every((event) => event.action.startsWith('permission.'))).toBe(true);
    expect((await events('?action=user.')).map((event) => event.action)).toContain('user.created');
    expect((await events('?action=%25')).length).toBe(0);
    expect((await events('?actor=viewer@example.com')).every((event) => event.actor === 'viewer@example.com')).toBe(true);
    expect((await events(`?since=${new Date(Date.now() + 86_400_000).toISOString()}`)).length).toBe(0);
    expect((await events(`?until=${new Date(Date.now() - 86_400_000).toISOString()}`)).length).toBe(0);
    expect((await admin.call('GET', '/api/audit?since=yesterday-ish')).status).toBe(400);
  });
});
