import { auditEvents, connect, sessions } from '@platform/db';
import { describeOrigin } from '@platform/core';
import { desc, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PASSWORD, startPlatform } from './harness.js';

describe('where a request came from', () => {
  it('keeps a keyed hash and the network, never the address', () => {
    const a = describeOrigin('key-one', '192.168.5.77', 'Browser/1');
    expect(a).toMatchObject({ ipNetwork: '192.168.5.0/24', userAgent: 'Browser/1' });
    expect(a.ipHash).toMatch(/^[0-9a-f]{24}$/);
    expect(JSON.stringify(a)).not.toContain('192.168.5.77');
    expect(describeOrigin('key-one', '::ffff:192.168.5.77').ipHash).toBe(a.ipHash);
    expect(describeOrigin('key-two', '192.168.5.77').ipHash).not.toBe(a.ipHash);
    expect(describeOrigin('key-one', '2001:db8::1')).toMatchObject({ ipNetwork: null });
    expect(describeOrigin('k', '10.0.0.1', 'x'.repeat(500)).userAgent).toHaveLength(200);
  });
});

describe('open sessions', () => {
  let platform: Awaited<ReturnType<typeof startPlatform>>;
  let admin: ReturnType<typeof platform.client>;
  let database: ReturnType<typeof connect>;
  beforeAll(async () => {
    platform = await startPlatform();
    admin = platform.client();
    await admin.call('POST', '/api/setup', { organizationName: 'Example Co', displayName: 'Admin', email: 'admin@example.com', password: PASSWORD, code: await platform.setupCode() });
    await admin.signIn('admin@example.com');
    database = connect(platform.config.DATABASE_URL);
  });
  afterAll(async () => {
    await database?.close();
    await platform?.stop();
  });

  it('writes who and from where into the audit trail, without the address', async () => {
    const [event] = await database.db.select().from(auditEvents).orderBy(desc(auditEvents.id)).limit(1);
    expect(event!.ipHash).toMatch(/^[0-9a-f]{24}$/);
    expect(event!.ipNetwork).toMatch(/^\d+\.\d+\.\d+\.0\/24$/);
    expect(JSON.stringify(event)).not.toMatch(/127\.0\.0\.1|::1/);
  });

  it('lists sessions without their token, marks yours, and signs one out by id', async () => {
    await admin.call('POST', '/api/users', { email: 'other@example.com', displayName: 'Other', role: 'viewer', password: PASSWORD });
    const other = platform.client();
    await other.signIn('other@example.com');
    const list = (await admin.call('GET', '/api/system/sessions')).body as { id: string; email: string; current: boolean }[];
    expect(list.map((item) => [item.email, item.current]).sort()).toEqual([['admin@example.com', true], ['other@example.com', false]]);
    expect(JSON.stringify(list)).not.toMatch(/tokenHash|token_hash|csrf/i);
    const target = list.find((item) => item.email === 'other@example.com')!;
    expect((await admin.call('DELETE', `/api/system/sessions/${target.id}`)).status).toBe(200);
    expect((await other.call('GET', '/api/auth/me')).status).toBe(401);
    expect((await admin.call('DELETE', `/api/system/sessions/${target.id}`)).status).toBe(404);
    expect((await admin.call('DELETE', '/api/system/sessions/not-an-id')).status).toBe(400);
  });

  it('signs everyone out but the person asking, and only people who manage users may', async () => {
    const one = platform.client();
    await one.signIn('other@example.com');
    const viewerCall = (await one.call('GET', '/api/system/sessions')).status;
    expect(viewerCall).toBe(403);
    expect((await one.call('POST', '/api/system/sessions/revoke-all')).status).toBe(403);
    expect((await admin.call('POST', '/api/system/sessions/revoke-all')).body).toEqual({ closed: 1 });
    expect((await one.call('GET', '/api/auth/me')).status).toBe(401);
    expect((await admin.call('GET', '/api/auth/me')).status).toBe(200);
    expect((await database.db.select().from(sessions).where(eq(sessions.userId, (await database.db.select().from(sessions))[0]!.userId))).length).toBe(1);
  });
});
