import { permissionsFor, type Role } from '@platform/contracts';
import { type Db, groupMembers, groupPermissions, groups, organizations, users } from '@platform/db';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { readSetting, writeSetting } from '@platform/core';
import { permissionMaps } from './modules.js';

const SEEDED = 'platform.permissions.seeded';
type Tx = Pick<Db, 'select' | 'insert' | 'delete' | 'update'>;

export const SYSTEM_GROUPS: { role: Role; name: string }[] = [
  { role: 'admin', name: 'Administrators' },
  { role: 'operator', name: 'Operators' },
  { role: 'viewer', name: 'Viewers' },
];

/** Every permission a module or the core declares: the only ones a group may hold. */
export const permissionCatalog = (): string[] => [...new Set(permissionMaps.flatMap((map) => Object.keys(map)))].sort();

/**
 * The three system groups of an organization, with the permissions the roles had, and every user in the group of their role.
 * Safe to run again: it only adds what is missing and never takes back a change an administrator made.
 */
export async function ensureGroups(db: Pick<Db, 'select' | 'insert'>, orgId: string): Promise<void> {
  const existing = await db.select().from(groups).where(and(eq(groups.orgId, orgId), eq(groups.system, true)));
  // A permission the platform added after this organization was set up goes to the group of the roles that have it, once; one an
  // administrator took away is not given back.
  const seeded = new Set((await readSetting<string[]>(db, orgId, SEEDED)) ?? []);
  for (const { role, name } of SYSTEM_GROUPS) {
    let group = existing.find((entry) => entry.role === role);
    if (!group) {
      [group] = await db.insert(groups).values({ orgId, name, system: true, role }).onConflictDoNothing().returning();
      if (!group) continue;
      const members = await db.select({ id: users.id }).from(users).where(and(eq(users.orgId, orgId), eq(users.role, role)));
      if (members.length) await db.insert(groupMembers).values(members.map((member) => ({ groupId: group!.id, userId: member.id }))).onConflictDoNothing();
    }
    const fresh = permissionsFor(role, permissionMaps).filter((permission) => !seeded.has(permission));
    if (fresh.length) await db.insert(groupPermissions).values(fresh.map((permission) => ({ groupId: group!.id, permission }))).onConflictDoNothing();
  }
  const catalog = permissionCatalog();
  if (catalog.some((permission) => !seeded.has(permission))) await writeSetting(db, orgId, SEEDED, catalog);
}

/** Run once at start for organizations that existed before groups did. */
export async function ensureAllGroups(db: Db): Promise<void> {
  for (const { id } of await db.select({ id: organizations.id }).from(organizations)) await ensureGroups(db, id);
}

/** Puts the user in the system group of their role, and out of the other system groups. Groups made by hand are left alone. */
export async function setRoleGroup(db: Tx, orgId: string, userId: string, role: Role): Promise<void> {
  await ensureGroups(db, orgId);
  const system = await db.select({ id: groups.id, role: groups.role }).from(groups).where(and(eq(groups.orgId, orgId), eq(groups.system, true)));
  const others = system.filter((group) => group.role !== role).map((group) => group.id);
  if (others.length) await db.delete(groupMembers).where(and(eq(groupMembers.userId, userId), inArray(groupMembers.groupId, others)));
  const mine = system.find((group) => group.role === role);
  if (mine) await db.insert(groupMembers).values({ groupId: mine.id, userId }).onConflictDoNothing();
}

/** A user's permissions: the union of their groups'. An account in no group yet keeps what its role gave. */
export async function permissionsOf(db: Pick<Db, 'select'>, userId: string, role: Role): Promise<string[]> {
  const rows = await db
    .select({ permission: groupPermissions.permission, groupId: groupMembers.groupId })
    .from(groupMembers)
    .leftJoin(groupPermissions, eq(groupPermissions.groupId, groupMembers.groupId))
    .where(eq(groupMembers.userId, userId));
  if (rows.length === 0) return permissionsFor(role, permissionMaps);
  const known = new Set(permissionCatalog());
  return [...new Set(rows.flatMap((row) => (row.permission && known.has(row.permission) ? [row.permission] : [])))];
}

/** Users who hold the permission through some group, other than the ones given. Used to keep the last holder. */
export async function otherHolders(db: Pick<Db, 'select'>, orgId: string, permission: string, except: { userId?: string; groupId?: string }): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`count(distinct ${users.id})::int` })
    .from(users)
    .innerJoin(groupMembers, eq(groupMembers.userId, users.id))
    .innerJoin(groupPermissions, and(eq(groupPermissions.groupId, groupMembers.groupId), eq(groupPermissions.permission, permission)))
    .where(and(
      eq(users.orgId, orgId), eq(users.active, true),
      except.userId ? sql`${users.id} <> ${except.userId}` : undefined,
      except.groupId ? sql`${groupMembers.groupId} <> ${except.groupId}` : undefined,
    ));
  return row?.count ?? 0;
}
