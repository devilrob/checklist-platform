import { hashPassword, randomToken, type SecretStore } from '@platform/core';
import { type Db, directoryLinks, groupMembers, groups, settings, users } from '@platform/db';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { DirectoryLoginError, type DirectoryLogin, type DirectoryLoginConfig } from './directory-login.js';

export const DIRECTORY_KEY = 'platform.directory-login';
export const bindSecretName = 'directory-login:bind';

export const noDirectory: DirectoryLoginConfig = { enabled: false, controller: '', port: null, security: 'ldaps', certificateName: '', baseDn: '', bindUser: '', caCertificate: null };

export async function directoryConfig(db: Pick<Db, 'select'>, orgId: string): Promise<DirectoryLoginConfig> {
  const [row] = await db.select().from(settings).where(and(eq(settings.orgId, orgId), eq(settings.key, DIRECTORY_KEY)));
  return row ? { ...noDirectory, ...(row.value as Partial<DirectoryLoginConfig>) } : noDirectory;
}

/** The organizations that let people sign in with the directory, oldest first. */
export async function directoryOrganizations(db: Pick<Db, 'select'>): Promise<string[]> {
  const rows = await db.select({ orgId: settings.orgId }).from(settings).where(and(eq(settings.key, DIRECTORY_KEY), sql`${settings.value}->>'enabled' = 'true'`));
  return rows.map((row) => row.orgId).sort();
}

/** Which directory group gives which group here. */
export async function directoryGroups(db: Pick<Db, 'select'>, orgId: string) {
  return db.select({ id: groups.id, name: groups.name, role: groups.role, dn: directoryLinks.dn }).from(directoryLinks).innerJoin(groups, eq(groups.id, directoryLinks.groupId)).where(eq(directoryLinks.orgId, orgId)).orderBy(directoryLinks.dn);
}

export interface DirectoryResult {
  user: typeof users.$inferSelect;
}

/**
 * Signs a person in through the directory of one organization: the directory checks the password; here the account is made or
 * refreshed and put in the groups linked to the directory groups they belong to. Someone in none of those groups is refused, so
 * having a directory account is not enough to get in.
 */
export async function signInWithDirectory(
  db: Db,
  secrets: SecretStore,
  directory: DirectoryLogin,
  orgId: string,
  username: string,
  password: string,
): Promise<DirectoryResult> {
  const config = await directoryConfig(db, orgId);
  const linked = await directoryGroups(db, orgId);
  if (!config.enabled) throw new DirectoryLoginError('invalid_credentials');
  const serviceSecret = (await secrets.get(orgId, bindSecretName)) ?? '';
  const person = await directory.authenticate(config, serviceSecret, username, password, [...new Set(linked.map((group) => group.dn))]);
  // Said only once the password was right: the settings are nobody else's business.
  if (linked.length === 0) throw new DirectoryLoginError('no_groups');
  const mine = linked.filter((group) => person.matched.some((dn) => dn.toLowerCase() === group.dn.toLowerCase()));
  if (mine.length === 0) throw new DirectoryLoginError('not_authorized');
  const role = mine.some((group) => group.role === 'admin') ? 'admin' : mine.some((group) => group.role === 'operator') ? 'operator' : 'viewer';

  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`directory:${person.email}`}))`);
    const [existing] = await tx.select().from(users).where(eq(sql`lower(${users.email})`, person.email));
    // A local account with the same address keeps signing in with its own password only.
    if (existing && !existing.directory) throw new DirectoryLoginError('local_account');
    const user = existing
      ? (await tx.update(users).set({ displayName: person.displayName, role }).where(eq(users.id, existing.id)).returning())[0]!
      : (await tx.insert(users).values({ orgId, email: person.email, displayName: person.displayName, role, directory: true, passwordHash: await hashPassword(randomToken()) }).returning())[0]!;
    if (user.orgId !== orgId) throw new DirectoryLoginError('invalid_credentials');
    // Their groups follow the directory at each sign-in: only the linked groups they are in, never one given by hand here.
    const system = (await tx.select({ id: groups.id }).from(groups).where(and(eq(groups.orgId, orgId), eq(groups.system, true)))).map((group) => group.id);
    if (system.length) await tx.delete(groupMembers).where(and(eq(groupMembers.userId, user.id), inArray(groupMembers.groupId, system)));
    const keep = [...new Set(mine.map((group) => group.id))];
    const drop = linked.map((group) => group.id).filter((id) => !keep.includes(id));
    if (drop.length) await tx.delete(groupMembers).where(and(eq(groupMembers.userId, user.id), inArray(groupMembers.groupId, drop)));
    for (const id of keep) await tx.insert(groupMembers).values({ groupId: id, userId: user.id }).onConflictDoNothing();
    return { user };
  });
}

/** Whether the directory accepts this password for an account that signs in through it (to ask again before a sensitive change). */
export async function directoryPasswordOk(db: Pick<Db, 'select'>, secrets: SecretStore, directory: DirectoryLogin, orgId: string, email: string, password: string): Promise<boolean> {
  const config = await directoryConfig(db, orgId);
  if (!config.enabled) return false;
  try {
    await directory.authenticate(config, (await secrets.get(orgId, bindSecretName)) ?? '', email, password, []);
    return true;
  } catch {
    return false;
  }
}
