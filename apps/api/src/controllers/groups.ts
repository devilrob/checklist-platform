import { BadRequestException, Body, ConflictException, Controller, Delete, Get, Inject, NotFoundException, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { createGroupSchema, memberSchema, updateGroupSchema } from '@platform/contracts';
import { audit } from '@platform/core';
import { type CurrentSession, DB, Permission, RequestId, Session, Validate } from '@platform/core/nest';
import { type Db, directoryLinks, groupMembers, groupPermissions, groups, users } from '@platform/db';
import { and, asc, eq, sql } from 'drizzle-orm';
import type { z } from 'zod';
import { otherHolders, permissionCatalog } from '../groups.js';

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
const KEEP = 'groups.manage';

/** Groups of users and the permissions they give (ADR 0018). Permissions are read again on every request, so a change applies at once. Everything is scoped to the caller's organization. */
@Controller('api/groups')
export class GroupsController {
  constructor(@Inject(DB) private readonly db: Db) {}

  /** Every permission a group may hold, by module. */
  @Get('catalog')
  @Permission('groups.manage')
  catalog() {
    return { permissions: permissionCatalog() };
  }

  @Get()
  @Permission('groups.manage')
  async list(@Session() session: CurrentSession) {
    const rows = await this.db.select().from(groups).where(eq(groups.orgId, session.orgId)).orderBy(asc(groups.name));
    const granted = await this.db.select({ groupId: groupPermissions.groupId, permission: groupPermissions.permission }).from(groupPermissions).innerJoin(groups, eq(groups.id, groupPermissions.groupId)).where(eq(groups.orgId, session.orgId));
    const members = await this.db.select({ groupId: groupMembers.groupId, count: sql<number>`count(*)::int` }).from(groupMembers).innerJoin(groups, eq(groups.id, groupMembers.groupId)).where(eq(groups.orgId, session.orgId)).groupBy(groupMembers.groupId);
    const links = await this.db.select({ groupId: directoryLinks.groupId, dn: directoryLinks.dn }).from(directoryLinks).where(eq(directoryLinks.orgId, session.orgId));
    return rows.map((group) => ({
      id: group.id, name: group.name, system: group.system, role: group.role, directoryGroups: links.filter((link) => link.groupId === group.id).map((link) => link.dn),
      permissions: granted.filter((row) => row.groupId === group.id).map((row) => row.permission).sort(),
      members: members.find((row) => row.groupId === group.id)?.count ?? 0,
    }));
  }

  @Post()
  @Permission('groups.manage')
  async create(@Body(new Validate(createGroupSchema)) input: z.infer<typeof createGroupSchema>, @Session() session: CurrentSession, @RequestId() requestId: string) {
    this.known(input.permissions);
    const [created] = await this.db.insert(groups).values({ orgId: session.orgId, name: input.name }).onConflictDoNothing().returning({ id: groups.id });
    if (!created) throw new ConflictException({ error: 'name_in_use' });
    await this.grant(this.db, created.id, input.permissions);
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'group.created', target: input.name, detail: { permissions: input.permissions.length }, requestId });
    return created;
  }

  @Patch(':id')
  @Permission('groups.manage')
  async update(@Param('id', ParseUUIDPipe) id: string, @Body(new Validate(updateGroupSchema)) input: z.infer<typeof updateGroupSchema>, @Session() session: CurrentSession, @RequestId() requestId: string) {
    if (input.permissions) this.known(input.permissions);
    await this.safely(session, async (tx) => {
      const group = await this.mine(tx, session.orgId, id);
      if (input.name !== undefined && group.system) throw new BadRequestException({ error: 'system_group_name' });
      if (input.name !== undefined) {
        const [clash] = await tx.select({ id: groups.id }).from(groups).where(and(eq(groups.orgId, session.orgId), sql`lower(${groups.name}) = lower(${input.name})`, sql`${groups.id} <> ${id}`));
        if (clash) throw new ConflictException({ error: 'name_in_use' });
        await tx.update(groups).set({ name: input.name }).where(eq(groups.id, id));
      }
      if (input.permissions) {
        await tx.delete(groupPermissions).where(eq(groupPermissions.groupId, id));
        await this.grant(tx, id, input.permissions);
      }
      await audit(tx, { orgId: session.orgId, actor: session.email, action: 'group.updated', target: group.name, detail: { fields: Object.keys(input) }, requestId });
    });
    return { ok: true };
  }

  @Delete(':id')
  @Permission('groups.manage')
  async remove(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession, @RequestId() requestId: string) {
    await this.safely(session, async (tx) => {
      const group = await this.mine(tx, session.orgId, id);
      if (group.system) throw new BadRequestException({ error: 'system_group' });
      await tx.delete(groups).where(eq(groups.id, id));
      await audit(tx, { orgId: session.orgId, actor: session.email, action: 'group.deleted', target: group.name, requestId });
    });
    return { ok: true };
  }

  @Get(':id/members')
  @Permission('groups.manage')
  async members(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession) {
    await this.mine(this.db, session.orgId, id);
    return this.db.select({ id: users.id, email: users.email, displayName: users.displayName }).from(groupMembers).innerJoin(users, eq(users.id, groupMembers.userId)).where(eq(groupMembers.groupId, id)).orderBy(asc(users.displayName));
  }

  @Post(':id/members')
  @Permission('groups.manage')
  async add(@Param('id', ParseUUIDPipe) id: string, @Body(new Validate(memberSchema)) input: z.infer<typeof memberSchema>, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const group = await this.mine(this.db, session.orgId, id);
    const [user] = await this.db.select({ id: users.id, email: users.email }).from(users).where(and(eq(users.id, input.userId), eq(users.orgId, session.orgId)));
    if (!user) throw new NotFoundException({ error: 'not_found' });
    await this.db.insert(groupMembers).values({ groupId: id, userId: user.id }).onConflictDoNothing();
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'group.member_added', target: group.name, detail: { user: user.email }, requestId });
    return { ok: true };
  }

  @Delete(':id/members/:userId')
  @Permission('groups.manage')
  async drop(@Param('id', ParseUUIDPipe) id: string, @Param('userId', ParseUUIDPipe) userId: string, @Session() session: CurrentSession, @RequestId() requestId: string) {
    await this.safely(session, async (tx) => {
      const group = await this.mine(tx, session.orgId, id);
      const removed = await tx.delete(groupMembers).where(and(eq(groupMembers.groupId, id), eq(groupMembers.userId, userId))).returning({ userId: groupMembers.userId });
      if (!removed.length) throw new NotFoundException({ error: 'not_found' });
      await audit(tx, { orgId: session.orgId, actor: session.email, action: 'group.member_removed', target: group.name, detail: { user: userId }, requestId });
    });
    return { ok: true };
  }

  private known(permissions: string[]) {
    const catalog = new Set(permissionCatalog());
    const unknown = permissions.filter((permission) => !catalog.has(permission));
    if (unknown.length) throw new BadRequestException({ error: 'unknown_permission', permissions: unknown });
  }

  private async grant(db: Pick<Db, 'insert'>, groupId: string, permissions: string[]) {
    const unique = [...new Set(permissions)];
    if (unique.length) await db.insert(groupPermissions).values(unique.map((permission) => ({ groupId, permission })));
  }

  private async mine(db: Pick<Db, 'select'>, orgId: string, id: string) {
    const [group] = await db.select().from(groups).where(and(eq(groups.id, id), eq(groups.orgId, orgId)));
    if (!group) throw new NotFoundException({ error: 'not_found' });
    return group;
  }

  /** Serialized per organization, and undone when it would leave nobody able to manage groups. */
  private async safely(session: CurrentSession, work: (tx: Tx) => Promise<void>) {
    await this.db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`platform.groups.${session.orgId}`}))`);
      await work(tx);
      if ((await otherHolders(tx, session.orgId, KEEP, {})) === 0) throw new ConflictException({ error: 'last_manager' });
    });
  }
}
