import { BadRequestException, Body, ConflictException, Controller, Get, HttpCode, HttpException, Inject, NotFoundException, Post, Query, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { audit, type SecretStore, verifyPassword } from '@platform/core';
import { type CurrentSession, DB, Permission, RequestId, RequiresModule, SECRETS, Session, Validate } from '@platform/core/nest';
import { type Db, loginAttempts, users } from '@platform/db';
import { classifyGroups, type Directory, DirectoryError } from '@platform/directory';
import { and, count, desc, eq, gt, inArray, lt } from 'drizzle-orm';
import { createHash } from 'node:crypto';
import { type Cloud, connections } from './directory.js';
import { manifest } from './manifest.js';
import { classifyAd, classifyGraph, type Membership, reached, same } from './membership.js';
import { type ChangeInput, changeSchema, type ChangeRow, PAGE_SIZE, type ReviewAnswer, type ReviewInput, reviewSchema, type ReviewSnapshot, type Settings } from './model.js';
import { changes, reviews } from './schema.js';
import { textOf } from './service.js';
import { readSettings } from './store.js';

/** A read this recent is shown as it is, with the time it was read. */
const FRESH_MS = 5 * 60_000;
const REAUTH_WINDOW_MS = 15 * 60_000;
const REAUTH_MAX_FAILURES = 5;
const isUnique = (error: unknown) => (error as { code?: string })?.code === '23505' || (error as { cause?: { code?: string } })?.cause?.code === '23505';

const toChange = (row: typeof changes.$inferSelect): ChangeRow => ({
  id: row.id, actor: row.actor, identity: row.identity, source: row.source, action: row.action, resourceName: row.resourceName, reason: row.reason, status: row.status, message: row.message, at: row.createdAt.toISOString(),
});

@Controller('api/provisioning/membership')
@RequiresModule(manifest.id)
class MembershipController {
  constructor(@Inject(DB) private readonly db: Db, @Inject(SECRETS) private readonly secrets: SecretStore) {}

  private async asking<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      if (error instanceof DirectoryError) throw new ServiceUnavailableException({ error: 'directory_unavailable', message: error.message, code: error.code });
      throw error;
    }
  }

  /** Reads one person from both directories. Active Directory must answer; Microsoft 365 being absent or down is reported, not hidden. */
  private async read(orgId: string, identity: string, settings: Settings): Promise<{ snapshot: ReviewSnapshot; directory: Directory; cloud: Cloud | null }> {
    const directory = await connections().directory(orgId, settings, this.secrets);
    const cloud = await connections().cloud(orgId, settings, this.secrets);
    const ad = await directory.memberships(identity);
    if (!ad) throw new NotFoundException({ error: 'not_found' });
    const found = await directory.findUser(ad.user.sam);
    let cloudList: Membership[] | null = null;
    let cloudNote: ReviewSnapshot['cloudNote'] = null;
    if (!cloud) cloudNote = 'not_connected';
    else {
      try {
        const memberships = await cloud.memberships(ad.user.upn);
        if (memberships) cloudList = classifyGraph(memberships);
        else cloudNote = 'not_in_cloud';
      } catch {
        cloudNote = 'unavailable';
      }
    }
    return {
      directory, cloud,
      snapshot: { user: { sam: ad.user.sam, upn: ad.user.upn, displayName: found?.displayName ?? ad.user.sam }, ad: classifyAd(ad, settings.protectedGroups), cloud: cloudList, cloudNote },
    };
  }

  /** A read is a POST: it keeps the last answer, so it is not a GET that writes. */
  @Post('review')
  @HttpCode(200)
  @Permission('provisioning.review')
  async review(@Body(new Validate(reviewSchema)) input: ReviewInput, @Session() session: CurrentSession): Promise<ReviewAnswer> {
    const settings = await readSettings(this.db, session.orgId);
    const key = input.identity.toLowerCase();
    if (!input.refresh) {
      const [cached] = await this.db.select().from(reviews).where(and(eq(reviews.orgId, session.orgId), eq(reviews.key, key), gt(reviews.readAt, new Date(Date.now() - FRESH_MS))));
      if (cached) return { ...cached.snapshot, readAt: cached.readAt.toISOString(), cached: true, mode: settings.mode };
    }
    const { snapshot } = await this.asking(() => this.read(session.orgId, input.identity, settings));
    const readAt = new Date();
    await this.db.insert(reviews).values({ orgId: session.orgId, key, snapshot, readAt }).onConflictDoUpdate({ target: [reviews.orgId, reviews.key], set: { snapshot, readAt } });
    return { ...snapshot, readAt: readAt.toISOString(), cached: false, mode: settings.mode };
  }

  /** The person's own password, asked again; wrong guesses are counted and stop after a few. */
  private async reauthenticate(session: CurrentSession, password: string, requestId: string): Promise<void> {
    const key = `reauth|${session.userId}`;
    const since = new Date(Date.now() - REAUTH_WINDOW_MS);
    await this.db.insert(loginAttempts).values({ key });
    const [recent] = await this.db.select({ total: count() }).from(loginAttempts).where(and(eq(loginAttempts.key, key), gt(loginAttempts.at, since)));
    if ((recent?.total ?? 0) > REAUTH_MAX_FAILURES) throw new HttpException({ error: 'too_many_attempts' }, 429);
    const [user] = await this.db.select().from(users).where(eq(users.id, session.userId));
    if (!user || !user.active || !(await verifyPassword(user.passwordHash, password))) {
      await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'provisioning.change.reauth_failed', requestId });
      throw new UnauthorizedException({ error: 'invalid_credentials' });
    }
    await this.db.delete(loginAttempts).where(eq(loginAttempts.key, key));
    await this.db.delete(loginAttempts).where(lt(loginAttempts.at, since));
  }

  @Post('changes')
  @HttpCode(200)
  @Permission('provisioning.change')
  async change(@Body(new Validate(changeSchema)) input: ChangeInput, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const { id, password, ...rest } = input;
    const hash = createHash('sha256').update(JSON.stringify([rest.identity.toLowerCase(), rest.source, rest.action, rest.resourceId.toLowerCase(), rest.fingerprint, rest.reason])).digest('hex');
    const [existing] = await this.db.select().from(changes).where(and(eq(changes.id, id), eq(changes.orgId, session.orgId)));
    if (existing) {
      // The same click again returns what happened; the same id for another change is a mistake.
      if (existing.requestHash !== hash) throw new ConflictException({ error: 'id_reused' });
      return toChange(existing);
    }
    await this.reauthenticate(session, password, requestId);
    const settings = await readSettings(this.db, session.orgId);
    if (rest.mode !== settings.mode) throw new ConflictException({ error: 'mode_changed' });
    if (rest.action === 'add' && rest.source !== 'ad') throw new BadRequestException({ error: 'add_not_supported' });
    const { snapshot, directory, cloud } = await this.asking(() => this.read(session.orgId, rest.identity, settings));
    const list = rest.source === 'ad' ? snapshot.ad : snapshot.cloud;
    if (rest.source === 'graph' && !cloud) throw new ConflictException({ error: 'cloud_not_connected' });
    if (!list) throw new ConflictException({ error: 'cloud_unavailable' });

    let name: string;
    if (rest.action === 'remove') {
      const current = list.find((entry) => same(entry.resourceId, rest.resourceId));
      if (!current || current.relation !== 'direct') throw new ConflictException({ error: 'stale_review' });
      if (!current.removable) throw new ConflictException({ error: 'not_removable', reason: current.blocked });
      if (rest.fingerprint !== current.fingerprint) throw new ConflictException({ error: 'stale_review' });
      name = current.name;
    } else {
      // Adding is refused on the same grounds as at creation: privileged, unconfirmed, not a security group, or already a member.
      const [group] = await this.asking(() => directory.groupsByDn([rest.resourceId]));
      if (!group) throw new ConflictException({ error: 'unverified_groups' });
      const { privileged } = classifyGroups([group.dn], [group], settings.protectedGroups);
      const probe = classifyAd({ user: { sam: '', upn: '', dn: '', primaryGroupId: null }, direct: [group.dn], groups: [group] }, settings.protectedGroups)[0]!;
      if (privileged.length || probe.blocked === 'protected_group') throw new ConflictException({ error: 'privileged_groups' });
      if (!probe.removable) throw new ConflictException({ error: 'not_addable', reason: probe.blocked });
      if (list.some((entry) => same(entry.resourceId, group.dn))) throw new ConflictException({ error: 'stale_review' });
      name = group.cn;
    }

    // From here the outcome of a write may be unknown, so the attempt is recorded first and never repeated by itself.
    try {
      await this.db.insert(changes).values({ id, orgId: session.orgId, requestHash: hash, actor: session.email, identity: rest.identity, source: rest.source, action: rest.action, resourceId: rest.resourceId, resourceName: name, reason: rest.reason, status: 'applying' });
    } catch (error) {
      if (isUnique(error)) throw new ConflictException({ error: 'id_reused' });
      throw error;
    }
    const finish = async (status: ChangeRow['status'], message: string | null) => {
      // The outcome and its audit entry are written together or not at all.
      return this.db.transaction(async (tx) => {
        const [row] = await tx.update(changes).set({ status, message, updatedAt: new Date() }).where(and(eq(changes.id, id), eq(changes.orgId, session.orgId))).returning();
        await audit(tx, { orgId: session.orgId, actor: session.email, action: `provisioning.change.${status}`, target: id, detail: { identity: rest.identity, source: rest.source, action: rest.action, group: name, reason: rest.reason }, requestId });
        // The person may have been looked up by username or by address: forget both.
        await tx.delete(reviews).where(and(eq(reviews.orgId, session.orgId), inArray(reviews.key, [rest.identity, snapshot.user.sam, snapshot.user.upn].map((key) => key.toLowerCase()))));
        return toChange(row!);
      });
    };
    if (settings.mode !== 'live') return finish('simulated', null);

    let providerError: string | null = null;
    try {
      if (rest.source === 'ad') {
        const result = rest.action === 'remove' ? await directory.removeFromGroups(snapshot.user.sam, [rest.resourceId]) : await directory.addToGroups(snapshot.user.sam, [rest.resourceId]);
        if (result.errors.length) providerError = result.errors[0]!.error;
      } else {
        const outcome = await cloud!.removeMember(snapshot.user.upn, rest.resourceId);
        if (outcome.result === 'refused' || outcome.result === 'wait') providerError = outcome.reason;
      }
    } catch (error) {
      providerError = textOf(error);
    }
    // A failure or a lost answer is settled by looking, not by the message.
    let confirmed = false;
    let verifyError: string | null = null;
    try {
      const after = (await this.read(session.orgId, rest.identity, settings)).snapshot;
      const seen = rest.source === 'ad' ? after.ad : after.cloud;
      // A read that could not be made is not proof that the person is gone.
      if (!seen) verifyError = 'cloud_unavailable';
      else confirmed = reached(seen, rest.resourceId, rest.action);
    } catch (error) {
      verifyError = textOf(error);
    }
    if (confirmed) return finish('applied', providerError ? 'already_in_state' : null);
    if (verifyError) return finish('uncertain', 'not_verified');
    return finish('failed', providerError ?? 'not_confirmed');
  }

  @Get('changes')
  @Permission('provisioning.review')
  async history(@Query('page') pageText: string | undefined, @Session() session: CurrentSession) {
    const page = Math.max(1, Math.floor(Number(pageText)) || 1);
    const where = eq(changes.orgId, session.orgId);
    const [{ total }] = await this.db.select({ total: count() }).from(changes).where(where) as [{ total: number }];
    const rows = await this.db.select().from(changes).where(where).orderBy(desc(changes.createdAt)).limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE);
    return { items: rows.map(toChange), total: Number(total), page, pageSize: PAGE_SIZE };
  }
}

export { MembershipController };
