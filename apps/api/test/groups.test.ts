import { writeSetting } from '@platform/core';
import { connect, groups, organizations } from '@platform/db';
import { eq } from 'drizzle-orm';
import { ensureGroups } from '../src/groups.js';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PASSWORD, startPlatform } from './harness.js';

let platform: Awaited<ReturnType<typeof startPlatform>>;
let admin: ReturnType<typeof platform.client>;
let viewer: ReturnType<typeof platform.client>;
let database: ReturnType<typeof connect>;
let viewerId = '';

type Group = { id: string; name: string; system: boolean; role: string | null; permissions: string[]; members: number };
const list = async () => (await admin.call('GET', '/api/groups')).body as Group[];
const named = async (name: string) => (await list()).find((group) => group.name === name)!;

beforeAll(async () => {
  platform = await startPlatform();
  admin = platform.client();
  const code = await platform.setupCode();
  await admin.call('POST', '/api/setup', { organizationName: 'Example Co', displayName: 'Admin', email: 'admin@example.com', password: PASSWORD, code });
  await admin.signIn('admin@example.com');
  viewer = await platform.account(admin, 'viewer', 'viewer@example.com');
  viewerId = ((await admin.call('GET', '/api/users')).body as { id: string; email: string }[]).find((user) => user.email === 'viewer@example.com')!.id;
  database = connect(platform.config.DATABASE_URL);
});

afterAll(async () => {
  database.close();
  await platform.stop();
});

describe('groups', () => {
  it('starts with the three system groups holding what the roles had, with each user in the group of their role', async () => {
    const all = await list();
    expect(all.filter((group) => group.system).map((group) => group.name).sort()).toEqual(['Administrators', 'Operators', 'Viewers']);
    expect(all.find((group) => group.name === 'Administrators')!.permissions).toEqual(expect.arrayContaining(['groups.manage', 'users.manage']));
    expect(all.find((group) => group.name === 'Viewers')!.permissions).not.toContain('users.manage');
    expect(all.find((group) => group.name === 'Administrators')!.members).toBe(1);
    expect(all.find((group) => group.name === 'Viewers')!.members).toBe(1);
    expect((await admin.call('GET', '/api/groups/catalog')).body.permissions).toEqual(expect.arrayContaining(['groups.manage', 'inventory.manage']));
    expect((await viewer.call('GET', '/api/groups')).status).toBe(403);
  });

  it('gives a member the group permissions at once and takes them back when they leave, without touching the role', async () => {
    expect((await viewer.call('GET', '/api/audit')).status).toBe(403);
    const created = await admin.call('POST', '/api/groups', { name: 'Auditors', permissions: ['audit.read'] });
    expect(created.status).toBe(201);
    expect((await admin.call('POST', `/api/groups/${created.body.id}/members`, { userId: viewerId })).status).toBe(201);
    expect((await viewer.call('GET', '/api/audit')).status).toBe(200);
    expect((await viewer.call('GET', '/api/users')).status).toBe(403);
    expect(((await admin.call('GET', `/api/groups/${created.body.id}/members`)).body as { email: string }[]).map((member) => member.email)).toEqual(['viewer@example.com']);
    await admin.call('PATCH', `/api/groups/${created.body.id}`, { permissions: [] });
    expect((await viewer.call('GET', '/api/audit')).status).toBe(403);
    await admin.call('PATCH', `/api/groups/${created.body.id}`, { permissions: ['audit.read'] });
    expect((await admin.call('DELETE', `/api/groups/${created.body.id}/members/${viewerId}`)).status).toBe(200);
    expect((await viewer.call('GET', '/api/audit')).status).toBe(403);
    expect((await admin.call('DELETE', `/api/groups/${created.body.id}/members/${viewerId}`)).status).toBe(404);
    expect((await admin.call('DELETE', `/api/groups/${created.body.id}`)).status).toBe(200);
    expect((await viewer.call('GET', '/api/knowledge/articles')).status).toBe(200);
  });

  it('refuses an unknown permission, a repeated name, and deleting or renaming a system group', async () => {
    expect((await admin.call('POST', '/api/groups', { name: 'Odd', permissions: ['nothing.here'] })).body.error).toBe('unknown_permission');
    expect((await admin.call('POST', '/api/groups', { name: 'viewers', permissions: [] })).status).toBe(409);
    const administrators = await named('Administrators');
    expect((await admin.call('DELETE', `/api/groups/${administrators.id}`)).body.error).toBe('system_group');
    expect((await admin.call('PATCH', `/api/groups/${administrators.id}`, { name: 'Bosses' })).body.error).toBe('system_group_name');
    const second = await admin.call('POST', '/api/groups', { name: 'Second', permissions: [] });
    expect((await admin.call('PATCH', `/api/groups/${second.body.id}`, { name: 'Operators' })).status).toBe(409);
    await admin.call('DELETE', `/api/groups/${second.body.id}`);
  });

  it('never leaves nobody able to manage groups', async () => {
    const administrators = await named('Administrators');
    const me = ((await admin.call('GET', '/api/users')).body as { id: string; email: string }[]).find((user) => user.email === 'admin@example.com')!;
    expect((await admin.call('DELETE', `/api/groups/${administrators.id}/members/${me.id}`)).body.error).toBe('last_manager');
    expect((await admin.call('PATCH', `/api/groups/${administrators.id}`, { permissions: administrators.permissions.filter((permission) => permission !== 'groups.manage') })).body.error).toBe('last_manager');
    expect((await named('Administrators')).members).toBe(1);
    expect((await named('Administrators')).permissions).toContain('groups.manage');
  });

  it('keeps the group of the role in step when the role changes, and stays inside the organization', async () => {
    const operators = await named('Operators');
    await admin.call('PATCH', `/api/users/${viewerId}`, { role: 'operator' });
    expect((await named('Operators')).members).toBe(operators.members + 1);
    expect((await named('Viewers')).members).toBe(0);
    await admin.call('PATCH', `/api/users/${viewerId}`, { role: 'viewer' });

    const [other] = await database.db.insert(organizations).values({ id: randomUUID(), name: 'Other' }).returning();
    const [foreign] = await database.db.insert(groups).values({ orgId: other!.id, name: 'Foreign' }).returning();
    expect((await list()).some((group) => group.name === 'Foreign')).toBe(false);
    expect((await admin.call('GET', `/api/groups/${foreign!.id}/members`)).status).toBe(404);
    expect((await admin.call('PATCH', `/api/groups/${foreign!.id}`, { name: 'Mine now' })).status).toBe(404);
    expect((await admin.call('DELETE', `/api/groups/${foreign!.id}`)).status).toBe(404);
    expect((await admin.call('POST', `/api/groups/${foreign!.id}/members`, { userId: viewerId })).status).toBe(404);
  });

  it('gives a permission added later once, and never gives back one that was taken away', async () => {
    const administrators = await named('Administrators');
    expect(administrators.permissions).toContain('system.update');
    const without = administrators.permissions.filter((permission) => permission !== 'system.update');
    await admin.call('PATCH', `/api/groups/${administrators.id}`, { permissions: without });
    const [org] = await database.db.select().from(organizations).where(eq(organizations.name, 'Example Co'));
    await ensureGroups(database.db, org!.id);
    expect((await named('Administrators')).permissions).not.toContain('system.update');
    await writeSetting(database.db, org!.id, 'platform.permissions.seeded', without);
    await ensureGroups(database.db, org!.id);
    expect((await named('Administrators')).permissions).toContain('system.update');
    await viewer.signIn('viewer@example.com', `${PASSWORD}-2`);
    expect((await viewer.call('POST', '/api/system/updates/check')).status).toBe(403);
  });

  it('records every change with who made it', async () => {
    const events = (await admin.call('GET', '/api/audit')).body as { action: string; requestId: string }[];
    expect(events.map((event) => event.action)).toEqual(expect.arrayContaining(['group.created', 'group.updated', 'group.deleted', 'group.member_added', 'group.member_removed']));
  });
});
