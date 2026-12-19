import { connect, sessions } from '@platform/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PASSWORD, startPlatform } from './harness.js';

describe('inactivity limit of the organization', () => {
  let platform: Awaited<ReturnType<typeof startPlatform>>;
  let admin: ReturnType<typeof platform.client>;
  let database: ReturnType<typeof connect>;
  const ago = (minutes: number) => database.db.update(sessions).set({ lastSeenAt: new Date(Date.now() - minutes * 60_000) });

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

  it('is 60 minutes until the organization chooses, and only accepts 5 to 480', async () => {
    expect((await admin.call('GET', '/api/auth/me')).body.idleMinutes).toBe(60);
    expect((await admin.call('GET', '/api/security')).body).toMatchObject({ idleMinutes: 60 });
    for (const bad of [4, 481, 12.5, '30']) expect((await admin.call('PUT', '/api/security', { requireTwoFactor: false, idleMinutes: bad })).status).toBe(400);
  });

  it('applies the chosen limit at once, to the browser and to the server', async () => {
    expect((await admin.call('PUT', '/api/security', { requireTwoFactor: false, idleMinutes: 10 })).status).toBe(200);
    expect((await admin.call('GET', '/api/auth/me')).body.idleMinutes).toBe(10);
    await ago(11);
    expect((await admin.call('GET', '/api/auth/me')).status).toBe(401);
    await admin.signIn('admin@example.com');
    await ago(9);
    expect((await admin.call('GET', '/api/auth/me')).status).toBe(200);
  });

  it('keeps the limit when only the second-factor rule is saved, and a longer limit lets an older session live', async () => {
    expect((await admin.call('PUT', '/api/security', { requireTwoFactor: false })).status).toBe(200);
    expect((await admin.call('GET', '/api/security')).body).toMatchObject({ idleMinutes: 10, requireTwoFactor: false });
    await admin.call('PUT', '/api/security', { requireTwoFactor: false, idleMinutes: 120 });
    await ago(90);
    expect((await admin.call('GET', '/api/auth/me')).status).toBe(200);
  });
});
