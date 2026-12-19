import { audit } from '@platform/core';
import { type Db, users } from '@platform/db';
import { eq, sql } from 'drizzle-orm';
import { setRoleGroup } from './groups.js';

export type Recovery = 'recovered' | 'not_found' | 'directory_account';

export async function recoverAdmin(db: Db, email: string): Promise<Recovery> {
  const [user] = await db.select().from(users).where(eq(sql`lower(${users.email})`, email.trim().toLowerCase()));
  if (!user) return 'not_found';
  // A directory account gets its access from the directory groups, so a role given here would not last.
  if (user.directory) return 'directory_account';
  await db.transaction(async (tx) => {
    await tx.update(users).set({ role: 'admin', active: true }).where(eq(users.id, user.id));
    await setRoleGroup(tx, user.orgId, user.id, 'admin');
    await audit(tx, { orgId: user.orgId, actor: 'console', action: 'user.recovered', target: user.email, requestId: 'console' });
  });
  return 'recovered';
}
