/** Asking again who somebody is before something with more reach: wrong guesses are counted and stop after a few. */
import { audit, verifyPassword } from '@platform/core';
import type { CurrentSession } from '@platform/core/nest';
import { type Db, loginAttempts, users } from '@platform/db';
import { HttpException, UnauthorizedException } from '@nestjs/common';
import { and, count, eq, gt, lt } from 'drizzle-orm';

export const REAUTH_MAX_FAILURES = 5;
export const REAUTH_WINDOW_MS = 15 * 60_000;

/** Runs a password check under the limit; a success forgets the earlier failures. */
export async function limited(db: Db, key: string, check: () => Promise<boolean>): Promise<boolean> {
  const since = new Date(Date.now() - REAUTH_WINDOW_MS);
  await db.insert(loginAttempts).values({ key });
  const [recent] = await db.select({ total: count() }).from(loginAttempts).where(and(eq(loginAttempts.key, key), gt(loginAttempts.at, since)));
  if ((recent?.total ?? 0) > REAUTH_MAX_FAILURES) throw new HttpException({ error: 'too_many_attempts' }, 429);
  if (!(await check())) return false;
  await db.delete(loginAttempts).where(eq(loginAttempts.key, key));
  await db.delete(loginAttempts).where(lt(loginAttempts.at, since));
  return true;
}

/** The person's own password for this application, asked again. */
export async function reauthenticate(db: Db, session: CurrentSession, password: string, requestId: string): Promise<void> {
  const right = await limited(db, `reauth|${session.userId}`, async () => {
    const [user] = await db.select().from(users).where(eq(users.id, session.userId));
    return Boolean(user?.active && (await verifyPassword(user.passwordHash, password)));
  });
  if (right) return;
  await audit(db, { orgId: session.orgId, actor: session.email, action: 'provisioning.change.reauth_failed', requestId });
  throw new UnauthorizedException({ error: 'invalid_credentials' });
}
