import { currentOrigin, randomToken, sha256 } from '@platform/core';
import type { CurrentSession } from '@platform/core/nest';
import { type Db, sessions, users } from '@platform/db';
import { and, eq, gt, ne } from 'drizzle-orm';
import { idleMinutesOf, requiresTwoFactor } from './security.js';
import { permissionsOf } from './groups.js';

export const SESSION_COOKIE = 'platform_session';
const ABSOLUTE_MS = 12 * 60 * 60 * 1000;

export async function createSession(db: Pick<Db, 'insert'>, userId: string): Promise<{ token: string; maxAgeSeconds: number }> {
  const token = randomToken();
  const origin = currentOrigin();
  await db.insert(sessions).values({ tokenHash: sha256(token), userId, ipHash: origin?.ipHash ?? null, userAgent: origin?.userAgent ?? null, csrfToken: randomToken(), expiresAt: new Date(Date.now() + ABSOLUTE_MS) });
  return { token, maxAgeSeconds: ABSOLUTE_MS / 1000 };
}

/** Reads the account on every request, so disabling it or changing its role applies at once. */
export async function findSession(db: Db, token: string): Promise<CurrentSession | null> {
  const tokenHash = sha256(token);
  const now = new Date();
  const [row] = await db
    .select({ session: sessions, user: users })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, now), eq(users.active, true)));
  if (!row) return null;
  // Unused for longer than the organization allows: the session is over.
  if (now.getTime() - row.session.lastSeenAt.getTime() > (await idleMinutesOf(db, row.user.orgId)) * 60_000) return null;
  if (now.getTime() - row.session.lastSeenAt.getTime() > 60_000) {
    await db.update(sessions).set({ lastSeenAt: now }).where(eq(sessions.tokenHash, tokenHash));
  }
  return {
    userId: row.user.id,
    orgId: row.user.orgId,
    email: row.user.email,
    role: row.user.role,
    permissions: await permissionsOf(db, row.user.id, row.user.role),
    mustChangePassword: row.user.mustChangePassword,
    mustEnrollTwoFactor: row.user.totpEnabledAt === null && (await requiresTwoFactor(db, row.user.orgId)),
    csrfToken: row.session.csrfToken,
    tokenHash,
  };
}

export async function revokeSessions(db: Pick<Db, 'delete'>, userId: string, keepTokenHash?: string): Promise<void> {
  await db.delete(sessions).where(and(eq(sessions.userId, userId), keepTokenHash ? ne(sessions.tokenHash, keepTokenHash) : undefined));
}
