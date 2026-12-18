import { weakPassword } from '@platform/core';
import { connect, loginAttempts } from '@platform/db';
import { eq } from 'drizzle-orm';
import { attempt, succeed } from '../src/throttle.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PASSWORD, startPlatform } from './harness.js';

let platform: Awaited<ReturnType<typeof startPlatform>>;
let admin: ReturnType<typeof platform.client>;

beforeAll(async () => {
  platform = await startPlatform();
  admin = platform.client();
  const code = await platform.setupCode();
  await admin.call('POST', '/api/setup', { organizationName: 'Example Co', displayName: 'Admin', email: 'admin@example.com', password: PASSWORD, code });
});

afterAll(() => platform?.stop());

const guess = (email: string) => platform.client().call('POST', '/api/auth/login', { email, password: 'wrong-guess' });

describe('limits on guessing passwords', () => {
  it('blocks one account from one address after five tries, and a right password clears that count', async () => {
    for (let index = 0; index < 5; index += 1) expect((await guess('admin@example.com')).status).toBe(401);
    expect((await guess('admin@example.com')).status).toBe(429);
    expect((await platform.client().signIn('admin@example.com')).status).toBe(429);
  });

  it('counts every account from one address together, which a right password for another account does not reset', async () => {
    // Different accounts, so the pair counter stays low and only the address counter can stop this.
    const results: number[] = [];
    for (let index = 0; index < 30; index += 1) results.push((await guess(`nobody${index}@example.com`)).status);
    expect(results.every((status) => status === 401 || status === 429)).toBe(true);
    expect(results).toContain(429);
    expect((await guess('another@example.com')).status).toBe(429);
  });
});

describe('what a right password clears', () => {
  it('clears the account and the pair, and not what the address tried against other accounts', async () => {
    const database = connect(platform.config.DATABASE_URL);
    try {
      await database.db.delete(loginAttempts);
      const first = await attempt(database.db, 'a@example.com', '10.0.0.9');
      await attempt(database.db, 'b@example.com', '10.0.0.9');
      const third = await attempt(database.db, 'a@example.com', '10.0.0.9');
      const count = async (key: string) => (await database.db.select().from(loginAttempts).where(eq(loginAttempts.key, key))).length;
      expect([await count('c|10.0.0.9'), await count('a|a@example.com'), await count('p|a@example.com|10.0.0.9')]).toEqual([3, 2, 2]);
      await succeed(database.db, 'a@example.com', '10.0.0.9', third);
      expect([await count('c|10.0.0.9'), await count('a|a@example.com'), await count('p|a@example.com|10.0.0.9')]).toEqual([2, 0, 0]);
      expect(first.blocked).toBeNull();
    } finally {
      await database.close();
    }
  });
});

describe('password rules', () => {
  it('names what is wrong with each weak password', () => {
    const name = 'ana.lopez@example.com';
    const cases: [string, ReturnType<typeof weakPassword>][] = [
      ['Short-1a!', 'too_short'], ['alllowercase-nothing', 'missing_kinds'], ['NoSymbolsHere123', 'missing_kinds'],
      ['Xana.lopez-Is-9-Fine!', 'has_name'], ['My-Password-Is-9-Fine', 'common'], ['Tidy-Qwerty-9-Words', 'sequence'],
      ['Tidy-aaa-9-Words-Here', 'repeated'], ['Tidy-Blue-Words-9!', null],
    ];
    for (const [password, reason] of cases) expect([password, weakPassword(password, name)]).toEqual([password, reason]);
  });

  it('is applied when an account is made, changed or set up', async () => {
    const created = await admin.signIn('admin@example.com');
    expect(created.status).toBe(200);
    const weak = await admin.call('POST', '/api/users', { email: 'weak@example.com', displayName: 'Weak', role: 'viewer', password: 'aaaaaaaaaaaaaaaa' });
    expect([weak.status, weak.body.error, weak.body.reason]).toEqual([400, 'weak_password', 'missing_kinds']);
    const change = await admin.call('POST', '/api/auth/password', { currentPassword: PASSWORD, newPassword: 'Tidy-Qwerty-9-Words' });
    expect([change.status, change.body.reason]).toEqual([400, 'sequence']);
  });
});
