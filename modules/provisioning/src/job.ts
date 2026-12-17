import { audit, type ModuleJob, type TaskContext } from '@platform/core';
import type { DirectoryCredential, GraphOutcome } from '@platform/directory';
import { and, eq, inArray, isNotNull, isNull, lte, or, sql } from 'drizzle-orm';
import { connections } from './directory.js';
import { syncMailboxes } from './mailbox-sync.js';
import { manifest } from './manifest.js';
import { type CloudKind, EXCHANGE_KINDS, GRAPH_KINDS, type NormalizedPlan } from './model.js';
import { requests, tasks } from './schema.js';
import { failureCode, textOf } from './service.js';
import { probeExchange } from './health.js';
import { operatorSecret, passwordSecret, readSettings } from './store.js';

const MAX_ATTEMPTS = 12;
/** An attempt that has been running longer than this is given up on: its outcome is unknown and is never repeated by itself. */
export const STUCK_AFTER_MINUTES = 15;

/** Creates the account and adds it to its groups. Never retried by itself once it has started: the outcome could be unknown. */
export async function createAccount(context: TaskContext, requestId: string, id: string): Promise<void> {
  const { db, orgId, secrets } = context;
  // Claiming makes a second run of the same job do nothing.
  const [claimed] = await db.update(requests).set({ message: 'started', updatedAt: new Date() })
    .where(and(eq(requests.id, id), eq(requests.orgId, orgId), eq(requests.status, 'creating'), isNull(requests.message))).returning();
  if (!claimed) return;
  const plan: NormalizedPlan = claimed.plan;
  const stored = await secrets.get(orgId, passwordSecret(id));
  const generated = stored?.startsWith('g:') ?? false;
  const password = stored ? stored.slice(2) : '';
  const settings = await readSettings(db, orgId);
  // Once the account exists nothing may overwrite that fact, whatever fails afterwards.
  let exists = false;
  const finish = async (status: 'created' | 'partial' | 'failed' | 'simulated', message: string | null, extra: Partial<typeof requests.$inferInsert> = {}) => {
    await db.update(requests).set({ status, message, updatedAt: new Date(), ...extra }).where(eq(requests.id, id));
    // A password only outlives the request when it was made for the person and still has to be shown to them once.
    if (!generated || status === 'failed' || status === 'simulated') await secrets.remove(orgId, passwordSecret(id));
    if (plan.privileged?.length) {
      // "Assigned" only when the directory said so for every one of them.
      const applied = new Set((extra.groups?.applied ?? []).map((group) => group.toLowerCase()));
      const missed = plan.privileged.some((group) => !applied.has(group.toLowerCase()));
      const outcome = status === 'simulated' ? 'dry_run' : status === 'failed' ? 'account_not_created' : missed ? 'assignment_failed' : 'assigned';
      await audit(db, { orgId, actor: claimed.actor, action: 'provisioning.privileged.assigned', detail: { id, sam: plan.sam, groups: plan.privileged, outcome }, requestId });
    }
    if (status === 'failed') await db.update(tasks).set({ status: 'cancelled', error: 'The account was not created.', updatedAt: new Date() }).where(and(eq(tasks.requestId, id), eq(tasks.status, 'waiting')));
    await audit(db, { orgId, actor: claimed.actor, action: `provisioning.request.${status}`, detail: { id, sam: plan.sam, simulated: claimed.simulated }, requestId });
  };
  try {
    // A request without its password was never fully saved: nothing is made up for it.
    if (!stored) throw new Error('never_started');
    const directory = await connections().directory(orgId, settings, secrets);
    if (directory.simulated !== claimed.simulated) {
      await finish('failed', 'mode_changed');
      return;
    }
    // A real account is only ever made with the account of the person who asked for it.
    const kept = claimed.simulated ? null : await secrets.get(orgId, operatorSecret(id));
    if (!claimed.simulated && !kept) {
      await finish('failed', 'operator_missing');
      return;
    }
    const operator = kept ? (JSON.parse(kept) as DirectoryCredential) : undefined;
    const created = await directory.createUser({
      sam: plan.sam, upn: plan.upn, displayName: plan.displayName, givenName: plan.givenName, surname: plan.surname, targetOu: plan.targetOu, department: plan.department,
      office: plan.office, title: plan.title, company: plan.company, description: plan.description, password, proxyAddresses: plan.proxyAddresses?.length ? plan.proxyAddresses : [`SMTP:${plan.upn}`],
    }, operator);
    // From here the account exists: whatever fails next is reported as "partial", never as "failed".
    exists = true;
    await db.update(requests).set({ dn: created.dn, message: 'account_created', updatedAt: new Date() }).where(eq(requests.id, id));
    let groups = { applied: [] as string[], errors: [] as { group: string; error: string }[] };
    try {
      groups = await directory.addToGroups(plan.sam, plan.adGroups, operator);
    } catch (error) {
      groups = { applied: [], errors: plan.adGroups.map((group) => ({ group, error: textOf(error) })) };
    }
    const ok = groups.errors.length === 0 && groups.applied.length === plan.adGroups.length;
    // Cloud groups can only be added once the account has reached Microsoft 365.
    await db.update(tasks).set({ nextAt: sql`now() + interval '5 minutes'`, updatedAt: new Date() }).where(and(eq(tasks.requestId, id), eq(tasks.status, 'waiting')));
    await finish(directory.simulated ? 'simulated' : ok ? 'created' : 'partial', ok ? null : 'groups_missing', { groups });
  } catch (error) {
    if (exists) {
      await db.update(requests).set({ status: 'partial', message: 'record_failed', updatedAt: new Date() }).where(eq(requests.id, id)).catch(() => undefined);
      await audit(db, { orgId, actor: claimed.actor, action: 'provisioning.request.partial', detail: { id, sam: plan.sam, simulated: claimed.simulated }, requestId }).catch(() => undefined);
      return;
    }
    await finish('failed', failureCode(error));
  } finally {
    // The person's own account is not kept a moment longer than the work that needed it.
    await secrets.remove(orgId, operatorSecret(id)).catch(() => undefined);
  }
}

const backoffMinutes = (attempts: number) => Math.min(5 * 2 ** attempts, 360);

/** Waiting work that is due, of accounts that exist. */
const dueTasks = (context: TaskContext, kinds: readonly CloudKind[], limit: number) =>
  context.db.select({ task: tasks, upn: requests.upn, sam: requests.sam, actor: requests.actor })
    .from(tasks).innerJoin(requests, eq(requests.id, tasks.requestId))
    .where(and(eq(tasks.orgId, context.orgId), eq(tasks.status, 'waiting'), inArray(tasks.kind, [...kinds]), lte(tasks.nextAt, new Date()), inArray(requests.status, ['created', 'partial'])))
    .orderBy(tasks.nextAt).limit(limit);
type Due = Awaited<ReturnType<typeof dueTasks>>[number];

/** Claiming first means a task cancelled in the meantime is never written to the provider. */
async function claim(context: TaskContext, id: string): Promise<number | null> {
  const [claimed] = await context.db.update(tasks).set({ status: 'applying', updatedAt: new Date() })
    .where(and(eq(tasks.id, id), eq(tasks.status, 'waiting'), lte(tasks.nextAt, new Date()))).returning({ attempts: tasks.attempts });
  return claimed ? claimed.attempts + 1 : null;
}

/** Keeps what the provider answered: done, given up, or to be tried again later. */
async function settle(context: TaskContext, { task, sam, actor }: Due, outcome: GraphOutcome, attempts: number, requestId: string): Promise<void> {
  const { db, orgId } = context;
  const now = new Date();
  const mine = and(eq(tasks.id, task.id), eq(tasks.status, 'applying'));
  const what = { requestId: task.requestId, sam, group: task.name, ...(task.permission ? { permission: task.permission } : {}) };
  if (outcome.result === 'added' || outcome.result === 'already') {
    await db.update(tasks).set({ status: 'applied', attempts, error: null, updatedAt: now }).where(mine);
    await audit(db, { orgId, actor, action: 'provisioning.cloud.applied', detail: what, requestId });
    return;
  }
  const reason = outcome.result === 'refused' || outcome.result === 'wait' ? outcome.reason : '';
  if (outcome.result === 'refused' || attempts >= MAX_ATTEMPTS) {
    await db.update(tasks).set({ status: 'failed', attempts, error: reason, updatedAt: now }).where(mine);
    await audit(db, { orgId, actor, action: 'provisioning.cloud.failed', detail: { ...what, reason }, requestId });
  } else {
    await db.update(tasks).set({ status: 'waiting', attempts, error: reason, nextAt: new Date(now.getTime() + backoffMinutes(attempts) * 60_000), updatedAt: now }).where(mine);
  }
}

/** One pass over the cloud groups that are waiting: add what can be added, schedule what must wait, stop what cannot work. */
export async function applyCloudTasks(context: TaskContext, requestId: string): Promise<void> {
  const { db, orgId, secrets } = context;
  const due = await dueTasks(context, GRAPH_KINDS, 25);
  if (!due.length) return;
  const settings = await readSettings(db, orgId);
  // Choosing the simulation stops every write to a provider, including the ones already queued.
  if (settings.mode !== 'live') return;
  const cloud = await connections().cloud(orgId, settings, secrets);
  // One question about the license for each account, however many groups it waits for.
  const licensed = new Map<string, Promise<boolean>>();
  const hasLicense = (upn: string): Promise<boolean> => {
    if (!licensed.has(upn)) licensed.set(upn, cloud!.memberships(upn).then((found) => found?.licenses !== 0).catch(() => true));
    return licensed.get(upn)!;
  };
  for (const entry of due) {
    const attempts = await claim(context, entry.task.id);
    if (attempts === null) continue;
    let outcome: GraphOutcome;
    try {
      if (cloud && settings.waitForLicense && !(await hasLicense(entry.upn))) outcome = { result: 'wait', reason: 'Waiting for the Microsoft 365 license.' };
      else outcome = cloud ? await cloud.addMember(entry.upn, entry.task.graphId) : { result: 'wait', reason: 'Microsoft 365 is not connected yet: set it under Settings.' };
    } catch (error) {
      outcome = { result: 'wait', reason: textOf(error) };
    }
    await settle(context, entry, outcome, attempts, requestId);
  }
}

/** Whether there is anything for Exchange to do now. */
export const exchangeDue = async (context: TaskContext): Promise<boolean> => (await dueTasks(context, EXCHANGE_KINDS, 1)).length > 0;

/** Distribution lists and shared mailboxes: one connection to Exchange for each new account, which takes a while. */
export async function applyExchangeTasks(context: TaskContext, requestId: string): Promise<void> {
  const { db, orgId, secrets } = context;
  const due = await dueTasks(context, EXCHANGE_KINDS, 40);
  if (!due.length) return;
  const settings = await readSettings(db, orgId);
  if (settings.mode !== 'live') return;
  const exchange = settings.exchangeWrites ? await connections().exchange(orgId, settings, secrets) : null;
  for (const id of new Set(due.map((entry) => entry.task.requestId))) {
    const claimed: (Due & { attempts: number })[] = [];
    for (const entry of due.filter((item) => item.task.requestId === id)) {
      const attempts = await claim(context, entry.task.id);
      if (attempts !== null) claimed.push({ ...entry, attempts });
    }
    if (!claimed.length) continue;
    let outcomes = new Map<string, GraphOutcome>();
    let failure = 'Exchange gave no answer for this one.';
    try {
      if (!exchange) failure = 'Exchange writes are not switched on: see Settings.';
      else outcomes = await exchange.apply(claimed[0]!.upn, claimed.map(({ task }) => (task.kind === 'mailbox'
        ? { id: task.id, kind: 'mailbox' as const, target: task.graphId, right: task.permission || undefined }
        : { id: task.id, kind: 'distribution' as const, target: task.graphId })));
    } catch (error) {
      failure = textOf(error);
    }
    for (const entry of claimed) await settle(context, entry, outcomes.get(entry.task.id) ?? { result: 'wait', reason: failure }, entry.attempts, requestId);
  }
}

/** Requests saved whose job never ran (the queue lost it, or the server stopped first): the claim makes running them again safe. */
export async function startWaiting(context: TaskContext, requestId: string): Promise<void> {
  const { db, orgId } = context;
  const waiting = await db.select({ id: requests.id }).from(requests)
    .where(and(eq(requests.orgId, orgId), eq(requests.status, 'creating'), isNull(requests.message), lte(requests.updatedAt, sql`now() - interval '1 minute'`))).limit(50);
  for (const { id } of waiting) await createAccount(context, requestId, id);
}

/** A creation that started and never finished is reported, not repeated: only a person can tell what happened in the directory. */
export async function closeStuck(context: TaskContext): Promise<void> {
  const { db, orgId } = context;
  const old = sql`now() - make_interval(mins => ${STUCK_AFTER_MINUTES})`;
  // The account is known to exist: keep it, its password and its groups, and say what is missing.
  const recovered = await db.update(requests).set({ status: 'partial', message: 'groups_unfinished', updatedAt: new Date() })
    .where(and(eq(requests.orgId, orgId), eq(requests.status, 'creating'), eq(requests.message, 'account_created'), lte(requests.updatedAt, old))).returning({ id: requests.id, actor: requests.actor, sam: requests.sam, simulated: requests.simulated });
  for (const row of recovered) await audit(db, { orgId, actor: row.actor, action: 'provisioning.request.partial', detail: { id: row.id, sam: row.sam, simulated: row.simulated, recovered: true }, requestId: 'frequent' });
  // Adding a member is safe to repeat, so a write that never reported back is simply tried again.
  await db.update(tasks).set({ status: 'waiting', updatedAt: new Date() }).where(and(eq(tasks.orgId, orgId), eq(tasks.status, 'applying'), lte(tasks.updatedAt, old)));
  for (const row of recovered) await context.secrets.remove(orgId, operatorSecret(row.id));
  const stuck = await db.update(requests).set({
    status: 'failed',
    message: sql`case when ${requests.message} is null then 'never_started' else 'outcome_unknown' end`,
    updatedAt: new Date(),
  }).where(and(eq(requests.orgId, orgId), eq(requests.status, 'creating'), or(
    // One that started and did not report back; one that never started is given a long time for the queue to come back first.
    and(isNotNull(requests.message), lte(requests.updatedAt, sql`now() - make_interval(mins => ${STUCK_AFTER_MINUTES})`)),
    lte(requests.updatedAt, sql`now() - interval '6 hours'`),
  ))).returning({ id: requests.id, actor: requests.actor, sam: requests.sam });
  for (const row of stuck) {
    await context.secrets.remove(context.orgId, passwordSecret(row.id));
    await context.secrets.remove(context.orgId, operatorSecret(row.id));
    await audit(db, { orgId, actor: 'system', action: 'provisioning.request.stuck', detail: { id: row.id, sam: row.sam }, requestId: 'frequent' });
  }
}


export const job: ModuleJob = {
  moduleId: manifest.id,
  async run(context, data, requestId) {
    if (typeof data.requestId === 'string') await createAccount(context, requestId, data.requestId);
    if (data.cloud === true) await applyCloudTasks(context, requestId);
    if (data.exchange === true) await applyExchangeTasks(context, requestId);
    if (data.mailboxes === true) await syncMailboxes(context, requestId);
    if (data.probe === true) await probeExchange(context, requestId);
  },
};
