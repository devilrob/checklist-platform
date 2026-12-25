import { BadRequestException, Body, ConflictException, Controller, Get, HttpCode, Inject, NotFoundException, Post, Query, ServiceUnavailableException, UnprocessableEntityException } from '@nestjs/common';
import { audit, type SecretStore } from '@platform/core';
import { type CurrentSession, DB, Permission, RequestId, RequiresModule, SECRETS, Session, Validate } from '@platform/core/nest';
import { type Db } from '@platform/db';
import { type Directory, DirectoryError } from '@platform/directory';
import { and, count, desc, eq, gt, inArray, sql } from 'drizzle-orm';
import { createHash } from 'node:crypto';
import { type Cloud, connections } from './directory.js';
import { manifest } from './manifest.js';
import { exchangeConfigured, readCache, statusOf } from './mailbox-sync.js';
import { mailboxesOf } from './mailbox.js';
import { classifyAd, classifyGraph, cloudBlocked, type Membership, reached, same } from './membership.js';
import { type ChangeInput, changeSchema, type ChangeRow, PAGE_SIZE, type ReviewAnswer, type ReviewInput, reviewSchema, type ReviewSnapshot, type Settings } from './model.js';
import { changes, reviews } from './schema.js';
import { limited, reauthenticate } from './reauth.js';
import { judge, operatorAllowed, textOf } from './service.js';
import { contains } from './search.js';
import { readPrivileged, readSettings } from './store.js';

/** A read this recent is shown as it is, with the time it was read. */
const FRESH_MS = 5 * 60_000;
/** Microsoft takes a moment to show a change: it is looked at again after these waits (the first read is at once). */
const SETTLE_MS = [0, 250, 750, 1500, 2500, 4000];
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
/** A change that is still being applied this long ago is taken as lost, and no longer blocks the same change. */
const APPLYING_STALE_MINUTES = 5;
const isUnique = (error: unknown) => (error as { code?: string })?.code === '23505' || (error as { cause?: { code?: string } })?.cause?.code === '23505';

const toChange = (row: typeof changes.$inferSelect): ChangeRow => ({
  id: row.id, actor: row.actor, identity: row.identity, source: row.source, action: row.action, resourceName: row.resourceName, reason: row.reason, status: row.status, message: row.message, at: row.createdAt.toISOString(),
});

const writesOf = (settings: Settings) => ({ ad: settings.adMembershipWrites, cloud: settings.cloudMembershipWrites });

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
  private async read(orgId: string, identity: string, settings: Settings, explain = false): Promise<{ snapshot: ReviewSnapshot; directory: Directory; cloud: Cloud | null }> {
    const directory = await connections().directory(orgId, settings, this.secrets);
    const cloud = await connections().cloud(orgId, settings, this.secrets);
    const ad = await directory.memberships(identity);
    if (!ad) throw new NotFoundException({ error: 'not_found' });
    const found = await directory.findUser(ad.user.sam);
    let account: ReviewSnapshot['account'] = { enabled: ad.user.enabled ?? null, cloudEnabled: null, licenses: null };
    const kept = await readCache(this.db, orgId, settings);
    const person = { upn: ad.user.upn, sam: ad.user.sam, addresses: found?.proxyAddresses ?? [] };
    const mailboxes: ReviewSnapshot['mailboxes'] = {
      status: statusOf(kept, exchangeConfigured(settings)), syncedAt: kept?.syncedAt?.toISOString() ?? null,
      items: exchangeConfigured(settings) && kept?.data ? mailboxesOf(kept.data, person) : [],
      // Permissions the last read could not get: what is shown may be old, and "none" proves nothing.
      unread: exchangeConfigured(settings) ? (kept?.data?.failed.length ?? 0) : 0,
    };
    // Read only, and only when the person is looked at on purpose: it is one more question to Exchange.
    let exchangeState: ReviewSnapshot['exchange'] = { status: 'off', mailbox: false };
    if (explain && exchangeConfigured(settings)) {
      try {
        const exchange = await connections().exchange(orgId, settings, this.secrets);
        if (exchange) {
          const recipient = await exchange.recipient(ad.user.upn);
          exchangeState = { status: recipient.found ? 'ready' : 'not_provisioned', mailbox: recipient.mailbox };
        }
      } catch {
        exchangeState = { status: 'unavailable', mailbox: false };
      }
    }
    let cloudList: Membership[] | null = null;
    let cloudNote: ReviewSnapshot['cloudNote'] = null;
    if (!cloud) cloudNote = 'not_connected';
    else {
      try {
        const memberships = await cloud.memberships(ad.user.upn, { explain });
        if (memberships) {
          cloudList = classifyGraph(memberships);
          account = { ...account, cloudEnabled: memberships.enabled ?? null, licenses: memberships.licenses ?? null };
        } else cloudNote = 'not_in_cloud';
      } catch {
        cloudNote = 'unavailable';
      }
    }
    return {
      directory, cloud,
      snapshot: { user: { sam: ad.user.sam, upn: ad.user.upn, displayName: found?.displayName ?? ad.user.sam }, ad: classifyAd(ad, settings.protectedGroups), cloud: cloudList, cloudNote, account, mailboxes, exchange: exchangeState },
    };
  }

  /** Finds people by part of their name, to pick one to review. */
  @Get('people')
  @Permission('provisioning.review')
  async people(@Query('q') q: string | undefined, @Session() session: CurrentSession) {
    const query = (q ?? '').trim();
    if (query.length < 2 || query.length > 100) throw new BadRequestException({ error: 'query_too_short' });
    const settings = await readSettings(this.db, session.orgId);
    return this.asking(async () => (await connections().directory(session.orgId, settings, this.secrets)).searchUsers(query));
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
      // One kept by an earlier version lacks what is shown now: it is read again.
      if (cached?.snapshot.mailboxes && cached.snapshot.exchange) return { ...cached.snapshot, readAt: cached.readAt.toISOString(), cached: true, mode: settings.mode, writes: writesOf(settings) };
    }
    const { snapshot } = await this.asking(() => this.read(session.orgId, input.identity, settings, true));
    const readAt = new Date();
    await this.db.insert(reviews).values({ orgId: session.orgId, key, snapshot, readAt }).onConflictDoUpdate({ target: [reviews.orgId, reviews.key], set: { snapshot, readAt } });
    return { ...snapshot, readAt: readAt.toISOString(), cached: false, mode: settings.mode, writes: writesOf(settings) };
  }

  @Post('changes')
  @HttpCode(200)
  @Permission('provisioning.change')
  async change(@Body(new Validate(changeSchema)) input: ChangeInput, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const { id, password, operator, ...rest } = input;
    const hash = createHash('sha256').update(JSON.stringify([rest.identity.toLowerCase(), rest.source, rest.action, rest.resourceId.toLowerCase(), rest.fingerprint, rest.reason])).digest('hex');
    const [existing] = await this.db.select().from(changes).where(and(eq(changes.id, id), eq(changes.orgId, session.orgId)));
    if (existing) {
      // The same click again returns what happened; the same id for another change is a mistake.
      if (existing.requestHash !== hash) throw new ConflictException({ error: 'id_reused' });
      return toChange(existing);
    }
    await reauthenticate(this.db, session, password, requestId);
    const settings = await readSettings(this.db, session.orgId);
    if (rest.mode !== settings.mode) throw new ConflictException({ error: 'mode_changed' });
    // A real change needs its switch, which is off until an administrator turns it on.
    if (settings.mode === 'live' && !(rest.source === 'ad' ? settings.adMembershipWrites : settings.cloudMembershipWrites)) throw new ConflictException({ error: 'membership_writes_off' });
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
    } else if (rest.source === 'graph') {
      const group = await cloud!.group(rest.resourceId).catch(() => { throw new ServiceUnavailableException({ error: 'cloud_unavailable' }); });
      if (!group) throw new ConflictException({ error: 'unverified_groups' });
      const blocked = cloudBlocked(group);
      if (blocked) throw new ConflictException({ error: 'not_addable', reason: blocked });
      if (list.some((entry) => same(entry.resourceId, group.id))) throw new ConflictException({ error: 'stale_review' });
      name = group.name;
    } else {
      // Adding is refused on the same grounds as at creation: privileged, unconfirmed, not a security group, or already a member.
      const [group] = await this.asking(() => directory.groupsByDn([rest.resourceId]));
      if (!group) throw new ConflictException({ error: 'unverified_groups' });
      // A group on the authorized list is privileged too: it is only given at creation, with confirmation.
      const { privileged } = judge([group.dn], [group], settings, await readPrivileged(this.db, session.orgId));
      const probe = classifyAd({ user: { sam: '', upn: '', dn: '', primaryGroupId: null }, direct: [group.dn], groups: [group] }, settings.protectedGroups)[0]!;
      if (privileged.length || probe.blocked === 'protected_group') throw new ConflictException({ error: 'privileged_groups' });
      if (!probe.removable) throw new ConflictException({ error: 'not_addable', reason: probe.blocked });
      if (list.some((entry) => same(entry.resourceId, group.dn))) throw new ConflictException({ error: 'stale_review' });
      name = group.cn;
    }

    // A real change in Active Directory is made with the person's own administrator account, checked first.
    const signed = settings.mode === 'live' && rest.source === 'ad';
    if (signed) {
      if (!operator) throw new UnprocessableEntityException({ error: 'operator_required' });
      if (!operatorAllowed(settings, operator.username)) throw new UnprocessableEntityException({ error: 'operator_not_allowed' });
      const accepted = await this.asking(() => limited(this.db, `adcred|${session.userId}`, () => directory.checkCredential(operator)));
      if (!accepted) {
        await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'provisioning.operator.rejected', detail: { account: operator.username }, requestId });
        throw new UnprocessableEntityException({ error: 'operator_rejected' });
      }
    }
    const writer = signed ? operator : undefined;

    // From here the outcome of a write may be unknown, so the attempt is recorded first and never repeated by itself.
    // One change at a time for each membership: a second one, even with another id, waits for the first to be settled.
    try {
      await this.db.transaction(async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`provisioning.membership.${session.orgId}.${snapshot.user.sam.toLowerCase()}.${rest.source}.${rest.resourceId.toLowerCase()}`}))`);
        const [busy] = await tx.select({ id: changes.id }).from(changes).where(and(
          eq(changes.orgId, session.orgId), eq(changes.source, rest.source), eq(changes.status, 'applying'), sql`lower(${changes.resourceId}) = ${rest.resourceId.toLowerCase()}`,
          inArray(sql`lower(${changes.identity})`, [rest.identity, snapshot.user.sam, snapshot.user.upn].map((key) => key.toLowerCase())),
          gt(changes.createdAt, sql`now() - make_interval(mins => ${APPLYING_STALE_MINUTES})`),
        )).limit(1);
        if (busy) throw new ConflictException({ error: 'change_in_progress' });
        await tx.insert(changes).values({ id, orgId: session.orgId, requestHash: hash, actor: session.email, identity: rest.identity, source: rest.source, action: rest.action, resourceId: rest.resourceId, resourceName: name, reason: rest.reason, status: 'applying' });
      });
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
        const result = rest.action === 'remove' ? await directory.removeFromGroups(snapshot.user.sam, [rest.resourceId], writer) : await directory.addToGroups(snapshot.user.sam, [rest.resourceId], writer);
        if (result.errors.length) providerError = result.errors[0]!.error;
      } else {
        const outcome = rest.action === 'remove' ? await cloud!.removeMember(snapshot.user.upn, rest.resourceId) : await cloud!.addMember(snapshot.user.upn, rest.resourceId);
        if (outcome.result === 'refused' || outcome.result === 'wait') providerError = outcome.reason;
      }
    } catch (error) {
      providerError = textOf(error);
    }
    // A failure or a lost answer is settled by looking, not by the message.
    let confirmed = false;
    let verifyError: string | null = null;
    // Microsoft shows a change a little late, so it is looked at several times; Active Directory answers once.
    for (const wait of rest.source === 'graph' ? SETTLE_MS : [0]) {
      if (wait) await sleep(wait);
      verifyError = null;
      try {
        const after = (await this.read(session.orgId, rest.identity, settings)).snapshot;
        const seen = rest.source === 'ad' ? after.ad : after.cloud;
        // A read that could not be made is not proof that the person is gone.
        if (!seen) verifyError = 'cloud_unavailable';
        else confirmed = reached(seen, rest.resourceId, rest.action);
      } catch (error) {
        verifyError = textOf(error);
      }
      // A read that failed is not lag: waiting longer would not change what it can tell.
      if (confirmed || verifyError) break;
    }
    if (confirmed) return finish('applied', providerError ? 'already_in_state' : null);
    // Accepted but not yet seen is most often replication lag: that is not a failure.
    if (verifyError || !providerError) return finish('uncertain', 'not_verified');
    return finish('failed', providerError);
  }

  @Get('changes')
  @Permission('provisioning.review')
  async history(@Query('page') pageText: string | undefined, @Query('q') q: string | undefined, @Session() session: CurrentSession) {
    const page = Math.max(1, Math.floor(Number(pageText)) || 1);
    const where = and(eq(changes.orgId, session.orgId), contains(q, changes.identity, changes.resourceName, changes.actor));
    const [{ total }] = await this.db.select({ total: count() }).from(changes).where(where) as [{ total: number }];
    const rows = await this.db.select().from(changes).where(where).orderBy(desc(changes.createdAt)).limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE);
    return { items: rows.map(toChange), total: Number(total), page, pageSize: PAGE_SIZE };
  }
}

export { MembershipController };
