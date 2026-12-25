import { BadRequestException, Body, ConflictException, Controller, Get, HttpCode, Inject, Module, NotFoundException, Param, ParseUUIDPipe, Post, Put, Query, ServiceUnavailableException, UnprocessableEntityException } from '@nestjs/common';
import { audit, type SecretStore, writeSetting } from '@platform/core';
import { type CurrentSession, DB, JOBS, Permission, RequestId, RequiresModule, SECRETS, Session, Validate } from '@platform/core/nest';
import { type Db, secrets as secretRows } from '@platform/db';
import { cnFromDn, type Directory, DirectoryError, type DirectoryUser, generatePassword, parentDn } from '@platform/directory';
import { type Jobs, LONG_JOB, MODULE_JOB } from '@platform/jobs';
import { and, count, desc, eq, gt, inArray, notInArray, type SQL, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { attentionOf } from './attention.js';
import { recommendCloud, SAMPLE_SIZE, viewOf } from './cloud-read.js';
import { type Cloud, connections } from './directory.js';
import { mailboxesOf, recommendMailboxes, type Person } from './mailbox.js';
import { exchangeConfigured, isRunning, readCache, statusOf } from './mailbox-sync.js';
import { manifest } from './manifest.js';
import { limited, reauthenticate } from './reauth.js';
import { HealthController } from './health-api.js';
import { MembershipController } from './membership-api.js';
import {
  type CreateInput, createSchema, type CloudView, type LookedUpUser, type MailboxStatus, type MailboxView, type NormalizedPlan, PAGE_SIZE, type PlanInput, planSchema, planVersionOf, type Recommendations, type RequestDetail, type RequestList, type RequestRow, SETTINGS_KEY, type Settings, settingsSchema,
  PROBLEM_DAYS, type RequestsNow, type TaskRow, isExchangeKind, type AllowedGroup, type PrivilegedListInput, privilegedListSchema } from './model.js';
import { recommend, scopeChoices } from './recommend.js';
import { contains } from './search.js';
import { requests, tasks } from './schema.js';
import { inspect, normalize, judge, operatorAllowed } from './service.js';
import { CREDENTIAL_SECRET, GRAPH_SECRET, operatorSecret, PASSWORD_PREFIX, passwordSecret, PRIVILEGED_KEY, readPrivileged, readSettings, zoneOf } from './store.js';

export { manifest } from './manifest.js';
export { migrations } from './migrations.js';

const notFound = () => new NotFoundException({ error: 'not_found' });
const isUnique = (error: unknown) => (error as { code?: string })?.code === '23505' || (error as { cause?: { code?: string } })?.cause?.code === '23505';
const secretSchema = z.object({ value: z.string().min(1).max(500) });

/** The version a person reviews also names the mode, so a plan reviewed as a simulation cannot become a real account. */
const versionOf = (plan: NormalizedPlan, mode: Settings['mode']) => `${planVersionOf(plan)}-${mode === 'live' ? 'l' : 's'}`;

const toRow = (row: typeof requests.$inferSelect, open: number, attention: RequestRow['attention']): RequestRow => ({
  id: row.id, status: row.status, sam: row.sam, upn: row.upn, displayName: row.displayName, simulated: row.simulated, actor: row.actor, at: row.createdAt.toISOString(), imported: row.imported, open, attention,
});
const toTask = (row: typeof tasks.$inferSelect): TaskRow => ({ id: row.id, name: row.name, kind: row.kind, right: row.permission || null, status: row.status, attempts: row.attempts, error: row.error, updatedAt: row.updatedAt.toISOString(), nextAt: row.status === 'waiting' ? row.nextAt.toISOString() : null });
/** The most the first screen lists. */
const NOW_LIMIT = 100;

/** Whether a new account may be given what only Exchange can give. */
const assignable = (settings: Settings): boolean => settings.exchangeWrites && exchangeConfigured(settings);

@Controller('api/provisioning')
@RequiresModule(manifest.id)
class ProvisioningController {
  constructor(@Inject(DB) private readonly db: Db, @Inject(JOBS) private readonly jobs: Jobs, @Inject(SECRETS) private readonly secrets: SecretStore) {}

  private async directory(orgId: string, settings?: Settings) {
    return connections().directory(orgId, settings ?? await readSettings(this.db, orgId), this.secrets);
  }

  /** Microsoft 365, or null when it is not connected. */
  private async cloud(orgId: string, settings: Settings): Promise<Cloud | null> {
    return connections().cloud(orgId, settings, this.secrets);
  }

  /** The cloud side of one person, read only. What Microsoft cannot say is a status, never an error: the plan can still be made. */
  private async cloudOf(upn: string, orgId: string, settings: Settings): Promise<CloudView> {
    const cloud = await this.cloud(orgId, settings);
    if (!cloud) return { status: 'off', groups: [] };
    try {
      const found = await cloud.memberships(upn);
      if (!found) return { status: 'not_in_cloud', groups: [] };
      return { status: 'ok', groups: found.groups.map((group) => viewOf(group, 1, assignable(settings))) };
    } catch {
      return { status: 'unavailable', groups: [] };
    }
  }

  /** What was last read from Exchange. It only reads: asking for a new one is the scheduled task's or the button's. */
  private async mailboxCache(orgId: string, settings: Settings) {
    const configured = exchangeConfigured(settings);
    const row = configured ? await readCache(this.db, orgId, settings) : null;
    return { status: statusOf(row, configured), syncedAt: row?.syncedAt?.toISOString() ?? null, unread: row?.data?.failed.length ?? 0, data: row?.data ?? null };
  }

  private async mailboxesFor(person: Person, orgId: string, settings: Settings): Promise<MailboxView> {
    const { status, syncedAt, unread, data } = await this.mailboxCache(orgId, settings);
    // What the person being copied has is what the copy gets.
    return { status, syncedAt, unread, assignable: assignable(settings), items: data ? mailboxesOf(data, person).map((box) => ({ ...box, auto: box.rights, coverage: 1 })) : [] };
  }

  @Get('mailboxes/status')
  @Permission('provisioning.manage')
  async mailboxStatus(@Session() session: CurrentSession): Promise<MailboxStatus> {
    const settings = await readSettings(this.db, session.orgId);
    const configured = exchangeConfigured(settings);
    const row = await readCache(this.db, session.orgId, settings);
    return { configured, running: isRunning(row), status: statusOf(row, configured), syncedAt: row?.syncedAt?.toISOString() ?? null, mailboxes: row?.data?.mailboxes.length ?? 0, unread: row?.data?.failed.length ?? 0, error: row?.status === 'failed' ? row.error : null };
  }

  @Post('mailboxes/sync')
  @HttpCode(202)
  @Permission('provisioning.manage')
  async mailboxSync(@Session() session: CurrentSession, @RequestId() requestId: string) {
    if (!exchangeConfigured(await readSettings(this.db, session.orgId))) throw new UnprocessableEntityException({ error: 'exchange_not_set' });
    await this.jobs.send(LONG_JOB, { moduleId: manifest.id, orgId: session.orgId, data: { mailboxes: true }, requestId });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'provisioning.mailboxes.requested', requestId });
    return {};
  }

  /** A directory that cannot be reached is the person's problem to see, not a server error. */
  private async asking<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      if (error instanceof DirectoryError) throw new ServiceUnavailableException({ error: 'directory_unavailable', message: error.message, code: error.code });
      throw error;
    }
  }

  /** The person being copied, read again now: the plan never trusts what the screen remembers about them. */
  private async modelOf(input: { mode: string; templateSam?: string }, directory: () => Promise<Directory>): Promise<DirectoryUser | null> {
    if (input.mode !== 'template' || !input.templateSam) return null;
    const found = await (await directory()).findUser(input.templateSam);
    if (!found) throw new UnprocessableEntityException({ error: 'template_not_found' });
    return found;
  }

  /** What only Exchange can give is taken only when writing is on, and a mailbox only when it is a shared one that was read. */
  private async checkExchange(plan: NormalizedPlan, orgId: string, settings: Settings): Promise<void> {
    const wanted = plan.cloudItems.filter((item) => isExchangeKind(item.kind));
    if (!wanted.length) return;
    if (!assignable(settings)) throw new UnprocessableEntityException({ error: 'exchange_writes_off' });
    const known = new Set((await readCache(this.db, orgId, settings))?.data?.mailboxes.map((box) => box.smtp.toLowerCase()));
    if (wanted.some((item) => item.kind === 'mailbox' && !known.has(item.graphId.toLowerCase()))) throw new UnprocessableEntityException({ error: 'unknown_mailbox' });
  }

  // ---- Settings ----

  /** What the creation screen needs: whether changes are real, and what is missing before a user can be created. */
  @Get('config')
  @Permission('provisioning.read')
  async config(@Session() session: CurrentSession) {
    const settings = await readSettings(this.db, session.orgId);
    const reading = settings.server !== '' || settings.baseDn !== '';
    return {
      mode: settings.mode, zone: await zoneOf(this.db, session.orgId), reading, upnSuffix: settings.upnSuffix, defaultOu: settings.defaultOu, company: settings.company,
      cloud: Boolean(settings.graphTenantId && settings.graphClientId && (await this.secrets.get(session.orgId, GRAPH_SECRET))),
      ready: Boolean(settings.upnSuffix && settings.defaultOu),
    };
  }

  @Get('settings')
  @Permission('provisioning.manage')
  async settings(@Session() session: CurrentSession) {
    const settings = await readSettings(this.db, session.orgId);
    return {
      ...settings,
      hasCredential: Boolean(await this.secrets.get(session.orgId, CREDENTIAL_SECRET)),
      hasGraphSecret: Boolean(await this.secrets.get(session.orgId, GRAPH_SECRET)),
    };
  }

  @Put('settings')
  @Permission('provisioning.manage')
  async saveSettings(@Body(new Validate(settingsSchema)) input: Settings, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const before = await readSettings(this.db, session.orgId);
    if (input.mode === 'live' && !(input.server || input.baseDn)) throw new BadRequestException({ error: 'live_needs_connection' });
    await writeSetting(this.db, session.orgId, SETTINGS_KEY, { ...input, upnSuffix: input.upnSuffix.replace(/^@/, '') });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: before.mode === input.mode ? 'provisioning.settings.saved' : `provisioning.mode.${input.mode}`, requestId });
    return this.settings(session);
  }

  /** The password of the service account and the Microsoft client secret are written here and never read back. */
  @Put('secrets/:name')
  @Permission('provisioning.manage')
  async saveSecret(@Param('name') name: string, @Body(new Validate(secretSchema)) body: { value: string }, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const key = name === 'credential' ? CREDENTIAL_SECRET : name === 'graph' ? GRAPH_SECRET : null;
    if (!key) throw notFound();
    await this.secrets.set(session.orgId, key, body.value);
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: `provisioning.secret.${name}`, requestId });
    return { ok: true };
  }

  @Get('privileged-groups')
  @Permission('provisioning.create')
  async privilegedGroups(@Session() session: CurrentSession): Promise<AllowedGroup[]> {
    return readPrivileged(this.db, session.orgId);
  }

  /** Which privileged groups may be given. Saying so takes a reason and the person's password again, and is recorded with what was there before. */
  @Put('privileged-groups')
  @Permission('provisioning.manage')
  async savePrivilegedGroups(@Body(new Validate(privilegedListSchema)) input: PrivilegedListInput, @Session() session: CurrentSession, @RequestId() requestId: string): Promise<AllowedGroup[]> {
    await reauthenticate(this.db, session, input.password, requestId);
    const settings = await readSettings(this.db, session.orgId);
    const before = await readPrivileged(this.db, session.orgId);
    const wanted = [...new Map(input.groups.map((dn) => [dn.toLowerCase(), dn])).values()];
    // What is already on the list stays without asking the directory again.
    const kept = new Map(before.map((group) => [group.dn.toLowerCase(), group]));
    const added = wanted.filter((dn) => !kept.has(dn.toLowerCase()));
    const found = added.length ? await this.asking(async () => (await this.directory(session.orgId, settings)).groupsByDn(added)) : [];
    for (const group of found) kept.set(group.dn.toLowerCase(), { dn: group.dn, cn: group.cn });
    if (added.some((dn) => !kept.has(dn.toLowerCase()))) throw new UnprocessableEntityException({ error: 'unverified_groups' });
    const reserved = new Set(settings.protectedGroups.map((dn) => dn.toLowerCase()));
    if (wanted.some((dn) => reserved.has(dn.toLowerCase()))) throw new UnprocessableEntityException({ error: 'group_reserved' });
    const groups = wanted.map((dn) => kept.get(dn.toLowerCase())!);
    await writeSetting(this.db, session.orgId, PRIVILEGED_KEY, { groups });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'provisioning.privileged.list_changed', detail: { reason: input.reason, groups: groups.map((group) => group.dn), previous: before.map((group) => group.dn) }, requestId });
    return groups;
  }

  // ---- Looking things up ----

  /** People whose name, username or address contains the text, to pick the one to copy. */
  @Get('lookup/people')
  @Permission('provisioning.create')
  async lookupPeople(@Query('q') q: string | undefined, @Session() session: CurrentSession) {
    const query = (q ?? '').trim();
    if (query.length < 2 || query.length > 100) throw new BadRequestException({ error: 'query_too_short' });
    return this.asking(async () => (await this.directory(session.orgId)).searchUsers(query));
  }

  @Get('lookup/user')
  @Permission('provisioning.create')
  async lookupUser(@Query('identity') identity: string | undefined, @Session() session: CurrentSession): Promise<LookedUpUser> {
    const wanted = (identity ?? '').trim();
    if (!wanted || wanted.length > 200) throw new BadRequestException({ error: 'identity_required' });
    const settings = await readSettings(this.db, session.orgId);
    return this.asking(async () => {
      const directory = await this.directory(session.orgId, settings);
      const user = await directory.findUser(wanted);
      if (!user) throw notFound();
      const known = await directory.groupsByDn(user.memberOf);
      const { privileged, unverified } = judge(user.memberOf, known, settings, await readPrivileged(this.db, session.orgId));
      const why = new Map<string, string>([...privileged.map((entry) => [entry.dn.toLowerCase(), 'privileged'] as const), ...unverified.map((entry) => [entry.dn.toLowerCase(), 'unverified'] as const)]);
      return {
        sam: user.sam, upn: user.upn, displayName: user.displayName, department: user.department, office: user.office, title: user.title, company: user.company,
        description: user.description, ou: parentDn(user.dn), cloud: await this.cloudOf(user.upn, session.orgId, settings),
        mailboxes: await this.mailboxesFor({ upn: user.upn, sam: user.sam, addresses: user.proxyAddresses }, session.orgId, settings),
        groups: user.memberOf.map((dn) => ({ dn, cn: cnFromDn(dn), copy: !why.has(dn.toLowerCase()), why: why.get(dn.toLowerCase()) ?? null })),
      };
    });
  }

  @Get('lookup/cloud-groups')
  @Permission('provisioning.create')
  async lookupCloudGroups(@Query('q') q: string | undefined, @Session() session: CurrentSession): Promise<CloudView> {
    const query = (q ?? '').trim();
    if (query.length < 2 || query.length > 100) throw new BadRequestException({ error: 'query_too_short' });
    const settings = await readSettings(this.db, session.orgId);
    const cloud = await this.cloud(session.orgId, settings);
    if (!cloud) return { status: 'off', groups: [] };
    try {
      return { status: 'ok', groups: (await cloud.searchGroups(query)).map((group) => viewOf(group, 1, assignable(settings))) };
    } catch {
      return { status: 'unavailable', groups: [] };
    }
  }

  @Get('lookup/groups')
  @Permission('provisioning.create')
  async lookupGroups(@Query('q') q: string | undefined, @Session() session: CurrentSession) {
    const query = (q ?? '').trim();
    if (query.length < 2 || query.length > 100) throw new BadRequestException({ error: 'query_too_short' });
    const settings = await readSettings(this.db, session.orgId);
    return this.asking(async () => {
      const groups = await (await this.directory(session.orgId, settings)).searchGroups(query, 50);
      const { privileged } = judge(groups.map((group) => group.dn), groups, settings, await readPrivileged(this.db, session.orgId));
      const found = new Map(privileged.map((entry) => [entry.dn.toLowerCase(), entry]));
      // `copy`: may go in by itself or with one click. `allowed`: privileged, but may be chosen and confirmed.
      return groups.map((group) => ({ dn: group.dn, cn: group.cn, copy: !found.has(group.dn.toLowerCase()), allowed: found.get(group.dn.toLowerCase())?.allowed === true }));
    });
  }

  @Get('lookup/ous')
  @Permission('provisioning.create')
  async lookupOus(@Query('q') q: string | undefined, @Session() session: CurrentSession) {
    return this.asking(async () => (await this.directory(session.orgId)).listOus((q ?? '').trim().slice(0, 100)));
  }

  private scopeCache = new Map<string, { at: number; items: Awaited<ReturnType<Directory['profileScopes']>> }>();

  /** The departments, offices and titles people have, to choose from while typing. Read at most every two minutes. */
  @Get('lookup/scopes')
  @Permission('provisioning.create')
  async lookupScopes(@Query('department') department: string | undefined, @Query('office') office: string | undefined, @Session() session: CurrentSession) {
    const cached = this.scopeCache.get(session.orgId);
    if (!cached || Date.now() - cached.at > 120_000) {
      const items = await this.asking(async () => (await this.directory(session.orgId)).profileScopes());
      this.scopeCache.set(session.orgId, { at: Date.now(), items });
    }
    return scopeChoices(this.scopeCache.get(session.orgId)!.items, { department: (department ?? '').slice(0, 120), office: (office ?? '').slice(0, 120) });
  }

  /** The cloud groups of up to ten similar people. A person Microsoft does not know is left out of the count. */
  private async cloudRecommendations(upns: string[], orgId: string, settings: Settings): Promise<CloudView> {
    const cloud = await this.cloud(orgId, settings);
    if (!cloud) return { status: 'off', groups: [] };
    if (!upns.length) return { status: 'ok', groups: [], sampled: 0 };
    const answers = await Promise.allSettled(upns.map((upn) => cloud.memberships(upn)));
    // Not one answer: Microsoft could not be asked, which is not the same as nobody having groups.
    if (answers.every((answer) => answer.status === 'rejected')) return { status: 'unavailable', groups: [] };
    const read = answers.flatMap((answer) => (answer.status === 'fulfilled' && answer.value ? [answer.value.groups] : []));
    const found = recommendCloud(read, assignable(settings));
    return { status: 'ok', groups: found.groups, sampled: found.sampled };
  }

  /** Groups that most people with the same department, office and title already have. Only reads. */
  @Get('recommendations')
  @Permission('provisioning.create')
  async recommendations(
    @Query('department') department: string | undefined, @Query('office') office: string | undefined, @Query('title') title: string | undefined, @Session() session: CurrentSession,
  ): Promise<Recommendations> {
    const wanted = { department: (department ?? '').trim().slice(0, 120), office: (office ?? '').trim().slice(0, 120), title: (title ?? '').trim().slice(0, 120) };
    if (!wanted.department) return { scope: 'none', matched: 0, truncated: false, people: [], groups: [], cloud: { status: 'off', groups: [] }, mailboxes: { status: 'off', syncedAt: null, unread: 0, assignable: false, items: [] } };
    const settings = await readSettings(this.db, session.orgId);
    return this.asking(async () => {
      const directory = await this.directory(session.orgId, settings);
      const read = await directory.similarUsers(wanted.department);
      const found = recommend(read.items, wanted);
      const cache = await this.mailboxCache(session.orgId, settings);
      const mailboxes: MailboxView = {
        status: cache.status, syncedAt: cache.syncedAt, unread: cache.unread, assignable: assignable(settings),
        items: cache.data ? recommendMailboxes(cache.data, found.rows) : [],
      };
      const cloud = await this.cloudRecommendations(found.people.map((person) => person.upn).filter(Boolean).slice(0, SAMPLE_SIZE), session.orgId, settings);
      const known = await directory.groupsByDn(found.groups.map((group) => group.dn));
      const { privileged, unverified } = judge(found.groups.map((group) => group.dn), known, settings, await readPrivileged(this.db, session.orgId));
      const why = new Map<string, 'privileged' | 'unverified'>([...privileged.map((entry) => [entry.dn.toLowerCase(), 'privileged'] as const), ...unverified.map((entry) => [entry.dn.toLowerCase(), 'unverified'] as const)]);
      return {
        scope: found.scope, matched: found.matched, truncated: read.truncated, people: found.people.map(({ sam, displayName }) => ({ sam, displayName })), cloud, mailboxes,
        // A group that gives power over the directory is never put in a plan by itself, however many people have it.
        groups: found.groups.map((group) => ({ ...group, copy: !why.has(group.dn.toLowerCase()), why: why.get(group.dn.toLowerCase()) ?? null })),
      };
    });
  }

  // ---- The plan and the request ----

  /** Nothing is written: what would be created, with its version and anything that would stop it. */
  @Post('plan')
  @HttpCode(200)
  @Permission('provisioning.create')
  async plan(@Body(new Validate(planSchema)) input: PlanInput, @Session() session: CurrentSession) {
    const settings = await readSettings(this.db, session.orgId);
    return this.asking(async () => {
      let directory: Directory | null = null;
      const connect = async () => (directory ??= await this.directory(session.orgId, settings));
      const made = normalize(input, settings, await this.modelOf(input, connect));
      if ('problem' in made) throw new UnprocessableEntityException({ error: made.problem });
      await this.checkExchange(made.plan, session.orgId, settings);
      const found = await inspect(await connect(), made.plan, settings, await readPrivileged(this.db, session.orgId));
      return { plan: made.plan, version: versionOf(made.plan, settings.mode), ...found, simulated: settings.mode !== 'live' };
    });
  }

  @Post('requests')
  @Permission('provisioning.create')
  async create(@Body(new Validate(createSchema)) input: CreateInput, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const { id, planVersion, password: typed, operator, confirmation, ...rest } = input;
    const hash = createHash('sha256').update(JSON.stringify([rest, planVersion])).digest('hex');
    const [existing] = await this.db.select().from(requests).where(and(eq(requests.id, id), eq(requests.orgId, session.orgId)));
    if (existing) {
      // The same click sent again returns the same request; the same id with other content is a mistake.
      if (existing.requestHash !== hash) throw new ConflictException({ error: 'id_reused' });
      // A password typed the second time must be the one already waiting; once it has been used it can no longer be compared, so it is refused.
      if (typed !== '') {
        const waiting = await this.secrets.get(session.orgId, passwordSecret(id));
        if (waiting !== `t:${typed}`) throw new ConflictException({ error: 'id_reused' });
      }
      return { id: existing.id, status: existing.status };
    }
    const settings = await readSettings(this.db, session.orgId);
    const directory = await this.asking(() => this.directory(session.orgId, settings));
    const model = await this.asking(() => this.modelOf(rest, async () => directory));
    const made = normalize(rest, settings, model);
    if ('problem' in made) throw new UnprocessableEntityException({ error: made.problem });
    const plan = made.plan;
    if (versionOf(plan, settings.mode) !== planVersion) throw new ConflictException({ error: 'plan_changed' });
    await this.checkExchange(plan, session.orgId, settings);
    const allowed = await readPrivileged(this.db, session.orgId);
    const found = await this.asking(() => inspect(directory, plan, settings, allowed));
    // A privileged group that is not on the authorized list is refused here whoever asks and whatever the screen said.
    const refused = found.privileged.filter((group) => !group.allowed);
    if (refused.length) throw new UnprocessableEntityException({ error: 'privileged_groups', groups: refused });
    if (found.unverified.length) throw new UnprocessableEntityException({ error: 'unverified_groups', groups: found.unverified });
    if (found.taken) throw new ConflictException({ error: 'username_taken' });
    const simulated = directory.simulated;
    const privileged = found.privileged.map((group) => group.dn);
    if (privileged.length) {
      if (!confirmation) throw new UnprocessableEntityException({ error: 'privileged_confirmation', groups: found.privileged });
      await reauthenticate(this.db, session, confirmation.password, requestId);
    }
    // Real accounts are made with the person's own administrator account, checked before anything is saved.
    if (!simulated) {
      if (!operator) throw new UnprocessableEntityException({ error: 'operator_required' });
      if (!operatorAllowed(settings, operator.username)) throw new UnprocessableEntityException({ error: 'operator_not_allowed' });
      const accepted = await this.asking(() => limited(this.db, `adcred|${session.userId}`, () => directory.checkCredential(operator)));
      if (!accepted) {
        await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'provisioning.operator.rejected', detail: { account: operator.username }, requestId });
        throw new UnprocessableEntityException({ error: 'operator_rejected' });
      }
    }
    const generated = typed === '';
    try {
      // The password, the request, its groups and the audit entry are saved together or not at all; two submissions with the same id are taken one at a time.
      const again = await this.db.transaction(async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`provisioning.request.${id}`}))`);
        const [dup] = await tx.select({ id: requests.id, status: requests.status, requestHash: requests.requestHash }).from(requests).where(and(eq(requests.id, id), eq(requests.orgId, session.orgId)));
        if (dup) {
          // The same checks as for a repeat that came in earlier: another plan or another password under the same id is a mistake.
          if (dup.requestHash !== hash || (typed !== '' && (await this.secrets.get(session.orgId, passwordSecret(id), tx)) !== `t:${typed}`)) throw new ConflictException({ error: 'id_reused' });
          return dup;
        }
        await this.secrets.set(session.orgId, passwordSecret(id), `${generated ? 'g' : 't'}:${generated ? generatePassword() : typed}`, tx);
        await tx.insert(requests).values({
          id, orgId: session.orgId, status: 'creating', sam: plan.sam, upn: plan.upn, displayName: plan.displayName, simulated, actor: session.email, templateSam: rest.templateSam ?? null, plan: privileged.length ? { ...plan, privileged } : plan,
          planVersion, requestHash: hash, groups: { applied: [], errors: [] },
        });
        if (!simulated && operator) await this.secrets.set(session.orgId, operatorSecret(id), JSON.stringify(operator), tx);
        if (privileged.length) await audit(tx, { orgId: session.orgId, actor: session.email, action: 'provisioning.privileged.assigning', target: id, detail: { sam: plan.sam, groups: privileged, reason: confirmation!.reason, simulated }, requestId });
        if (plan.cloudItems.length) {
          await tx.insert(tasks).values(plan.cloudItems.map((item) => ({
            orgId: session.orgId, requestId: id, graphId: item.graphId, name: item.name, kind: item.kind, permission: item.right ?? '' as const, status: simulated ? ('simulated' as const) : ('waiting' as const),
          })));
        }
        await audit(tx, { orgId: session.orgId, actor: session.email, action: 'provisioning.request.created', target: id, detail: { sam: plan.sam, simulated, groups: plan.adGroups.length, cloud: plan.cloudItems.length }, requestId });
        return null;
      });
      if (again) return { id: again.id, status: again.status };
    } catch (error) {
      if (isUnique(error)) throw new ConflictException({ error: 'username_taken' });
      throw error;
    }
    // If this is lost, the quarter-hour task starts the saved request.
    await this.jobs.send(MODULE_JOB, { moduleId: manifest.id, orgId: session.orgId, data: { requestId: id }, requestId }).catch(() => undefined);
    return { id, status: 'creating' as const };
  }

  /** Whether a password that was made for the person is still waiting to be shown. */
  private async passwordWaiting(orgId: string, row: { id: string; status: string }): Promise<boolean> {
    if (row.status !== 'created' && row.status !== 'partial') return false;
    return Boolean((await this.secrets.get(orgId, passwordSecret(row.id)))?.startsWith('g:'));
  }

  /** Each request with what is still to do for it and what asks for a look. */
  /** Attempts that failed and whose person was asked for again later. */
  private replaced(orgId: string) {
    const later = alias(requests, 'later');
    return this.db.select({ id: requests.id }).from(requests).innerJoin(later, and(
      eq(later.orgId, requests.orgId), sql`lower(${later.sam}) = lower(${requests.sam})`, gt(later.createdAt, requests.createdAt), eq(later.simulated, false), sql`${later.status} <> 'failed'`,
    )).where(and(eq(requests.orgId, orgId), eq(requests.status, 'failed')));
  }

  private async withAttention(orgId: string, rows: (typeof requests.$inferSelect)[]): Promise<RequestRow[]> {
    if (!rows.length) return [];
    const ids = rows.map((row) => row.id);
    const live = (await readSettings(this.db, orgId)).mode === 'live';
    const todo = await this.db.select({ id: tasks.requestId, status: tasks.status, updatedAt: tasks.updatedAt }).from(tasks)
      .where(and(eq(tasks.orgId, orgId), inArray(tasks.requestId, ids), inArray(tasks.status, ['waiting', 'applying', 'failed'])));
    const again = this.replaced(orgId).as('again');
    const replaced = new Set((await this.db.select({ id: again.id }).from(again).where(inArray(again.id, ids))).map((entry) => entry.id));
    const kept = new Set((await this.db.select({ key: secretRows.key }).from(secretRows).where(and(eq(secretRows.orgId, orgId), inArray(secretRows.key, ids.map(passwordSecret))))).map((entry) => entry.key));
    return Promise.all(rows.map(async (row) => {
      const mine = todo.filter((task) => task.id === row.id);
      const waiting = mine.filter((task) => task.status !== 'failed').length;
      // What failed after somebody said it was taken care of is new.
      const failed = mine.filter((task) => task.status === 'failed' && (!row.settledAt || task.updatedAt > row.settledAt)).length;
      const password = kept.has(passwordSecret(row.id)) && await this.passwordWaiting(orgId, row);
      return toRow(row, waiting, attentionOf({ status: row.status, simulated: row.simulated, imported: row.imported, settled: row.settledAt !== null, replaced: replaced.has(row.id), waiting, failed, password }, live));
    }));
  }

  /** New people whose account is not finished, and what went wrong lately. What asks for a look comes first. */
  @Get('now')
  @Permission('provisioning.read')
  async now(@Session() session: CurrentSession): Promise<RequestsNow> {
    const since = sql`now() - make_interval(days => ${PROBLEM_DAYS})`;
    const having = (statuses: ('waiting' | 'applying' | 'failed')[], more?: SQL) => inArray(requests.id, this.db.select({ id: tasks.requestId }).from(tasks).where(and(eq(tasks.orgId, session.orgId), inArray(tasks.status, statuses), more)));
    const kept = this.db.select({ key: secretRows.key }).from(secretRows).where(and(eq(secretRows.orgId, session.orgId), sql`${secretRows.key} like ${`${PASSWORD_PREFIX}%`}`));
    const pick = (where: SQL | undefined) => this.db.select().from(requests).where(and(eq(requests.orgId, session.orgId), eq(requests.imported, false), where)).orderBy(desc(requests.createdAt)).limit(NOW_LIMIT + 1);
    const real = eq(requests.simulated, false);
    // Asked apart, so that many of one kind never push out another.
    const found = await Promise.all([
      pick(eq(requests.status, 'creating')),
      pick(and(real, having(['waiting', 'applying']))),
      pick(and(real, gt(requests.createdAt, since), inArray(requests.status, ['failed', 'partial']), sql`${requests.settledAt} is null`, notInArray(requests.id, this.replaced(session.orgId)))),
      // By when the group failed, not by when the person was asked for: an old one tried again can fail today.
      pick(and(real, having(['failed'], and(gt(tasks.updatedAt, since), sql`(${requests.settledAt} is null or ${tasks.updatedAt} > ${requests.settledAt})`)))),
      pick(and(real, inArray(requests.status, ['created', 'partial']), sql`${PASSWORD_PREFIX} || ${requests.id}::text in ${kept}`)),
    ]);
    const rows = [...new Map(found.flat().map((row) => [row.id, row])).values()];
    const items = (await this.withAttention(session.orgId, rows)).filter((item) => item.status === 'creating' || item.open > 0 || item.attention.length > 0);
    items.sort((a, b) => Number(b.attention.length > 0) - Number(a.attention.length > 0) || b.at.localeCompare(a.at));
    return { items: items.slice(0, NOW_LIMIT), more: items.length > NOW_LIMIT || found.some((part) => part.length > NOW_LIMIT) };
  }

  @Get('requests')
  @Permission('provisioning.read')
  async list(@Query('page') pageText: string | undefined, @Query('q') q: string | undefined, @Query('state') state: string | undefined, @Session() session: CurrentSession): Promise<RequestList> {
    const page = Math.max(1, Math.floor(Number(pageText)) || 1);
    const states: Record<string, SQL | undefined> = {
      done: and(eq(requests.simulated, false), inArray(requests.status, ['created', 'partial'])), failed: eq(requests.status, 'failed'), simulated: eq(requests.simulated, true),
    };
    const where = and(eq(requests.orgId, session.orgId), states[state ?? ''], contains(q, requests.displayName, requests.sam, requests.upn, requests.actor));
    const [{ total }] = await this.db.select({ total: count() }).from(requests).where(where) as [{ total: number }];
    const rows = await this.db.select().from(requests).where(where).orderBy(desc(requests.createdAt)).limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE);
    return { items: await this.withAttention(session.orgId, rows), total: Number(total), page, pageSize: PAGE_SIZE };
  }

  @Get('requests/:id')
  @Permission('provisioning.read')
  async detail(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession): Promise<RequestDetail> {
    const [row] = await this.db.select().from(requests).where(and(eq(requests.id, id), eq(requests.orgId, session.orgId)));
    if (!row) throw notFound();
    const list = await this.db.select().from(tasks).where(eq(tasks.requestId, id)).orderBy(tasks.name);
    const [summary] = await this.withAttention(session.orgId, [row]);
    return {
      ...summary!, dn: row.dn, mode: row.simulated ? 'simulated' : 'live', templateSam: row.templateSam, plan: row.plan, groups: row.groups,
      message: row.message === 'started' || row.message === 'account_created' ? null : row.message, tasks: list.map(toTask), passwordAvailable: await this.passwordWaiting(session.orgId, row),
      settledBy: row.settledBy, settledAt: row.settledAt?.toISOString() ?? null,
    };
  }

  /** The password that was made for the person, shown once and then forgotten. */
  @Post('requests/:id/password')
  @HttpCode(200)
  @Permission('provisioning.create')
  async reveal(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const [row] = await this.db.select({ id: requests.id, status: requests.status }).from(requests).where(and(eq(requests.id, id), eq(requests.orgId, session.orgId)));
    if (!row) throw notFound();
    // Reading and forgetting happen under one lock, so two people asking at once cannot both be given it.
    const stored = await this.db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${passwordSecret(id)}))`);
      const value = await this.secrets.get(session.orgId, passwordSecret(id), tx);
      if (!value?.startsWith('g:') || (row.status !== 'created' && row.status !== 'partial')) return null;
      await this.secrets.remove(session.orgId, passwordSecret(id), tx);
      // Written in the same transaction: if it cannot be recorded, the password is not consumed.
      await audit(tx, { orgId: session.orgId, actor: session.email, action: 'provisioning.password.revealed', target: id, requestId });
      return value;
    });
    if (!stored) throw new ConflictException({ error: 'password_not_available' });
    return { password: stored.slice(2) };
  }

  /** Somebody took care of what went wrong, in the directory or otherwise: it no longer asks for a look. Nothing else changes. */
  @Post('requests/:id/settle')
  @HttpCode(200)
  @Permission('provisioning.create')
  async settle(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const [row] = await this.db.select().from(requests).where(and(eq(requests.id, id), eq(requests.orgId, session.orgId)));
    if (!row) throw notFound();
    const [item] = await this.withAttention(session.orgId, [row]);
    if (!item!.attention.some((what) => what === 'failed' || what === 'groups_missing' || what === 'cloud_failed')) throw new ConflictException({ error: 'nothing_to_settle' });
    await this.db.update(requests).set({ settledAt: new Date(), settledBy: session.email }).where(eq(requests.id, id));
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'provisioning.request.settled', target: id, detail: { sam: row.sam }, requestId });
    return { ok: true };
  }

  /** Puts a group that failed back in the queue for another round of attempts. */
  @Post('tasks/:id/retry')
  @HttpCode(200)
  @Permission('provisioning.create')
  async retry(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const [task] = await this.db.update(tasks).set({ status: 'waiting', attempts: 0, error: null, nextAt: new Date(), updatedAt: new Date() })
      .where(and(eq(tasks.id, id), eq(tasks.orgId, session.orgId), eq(tasks.status, 'failed'))).returning({ requestId: tasks.requestId, name: tasks.name, kind: tasks.kind });
    if (!task) throw new ConflictException({ error: 'not_failed' });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'provisioning.cloud.retry', target: task.requestId, detail: { group: task.name }, requestId });
    const job = isExchangeKind(task.kind) ? { queue: LONG_JOB, data: { exchange: true } } as const : { queue: MODULE_JOB, data: { cloud: true } } as const;
    await this.jobs.send(job.queue, { moduleId: manifest.id, orgId: session.orgId, data: job.data, requestId }).catch(() => undefined);
    return { ok: true };
  }

  @Post('tasks/:id/cancel')
  @HttpCode(200)
  @Permission('provisioning.create')
  async cancel(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const [task] = await this.db.update(tasks).set({ status: 'cancelled', updatedAt: new Date() })
      .where(and(eq(tasks.id, id), eq(tasks.orgId, session.orgId), sql`${tasks.status} in ('waiting', 'failed')`)).returning({ requestId: tasks.requestId, name: tasks.name });
    if (!task) throw new ConflictException({ error: 'not_open' });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'provisioning.cloud.cancelled', target: task.requestId, detail: { group: task.name }, requestId });
    return { ok: true };
  }
}

@Module({ controllers: [ProvisioningController, MembershipController, HealthController] })
export class ProvisioningModule {}
