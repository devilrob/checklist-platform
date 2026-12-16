import { audit, type ModuleJob, type TaskContext } from '@platform/core';
import type { GraphOutcome } from '@platform/directory';
import { and, eq, inArray, isNotNull, isNull, lte, or, sql } from 'drizzle-orm';
import { connections } from './directory.js';
import { syncMailboxes } from './mailbox-sync.js';
import { manifest } from './manifest.js';
import type { NormalizedPlan } from './model.js';
import { requests, tasks } from './schema.js';
import { failureCode, textOf } from './service.js';
import { passwordSecret, readSettings } from './store.js';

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
    const created = await directory.createUser({
      sam: plan.sam, upn: plan.upn, displayName: plan.displayName, givenName: plan.givenName, surname: plan.surname, targetOu: plan.targetOu, department: plan.department,
      office: plan.office, title: plan.title, company: plan.company, description: plan.description, password, proxyAddresses: plan.proxyAddresses?.length ? plan.proxyAddresses : [`SMTP:${plan.upn}`],
    });
    // From here the account exists: whatever fails next is reported as "partial", never as "failed".
    exists = true;
    await db.update(requests).set({ dn: created.dn, message: 'account_created', updatedAt: new Date() }).where(eq(requests.id, id));
    let groups = { applied: [] as string[], errors: [] as { group: string; error: string }[] };
    try {
      groups = await directory.addToGroups(plan.sam, plan.adGroups);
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
  }
}

const backoffMinutes = (attempts: number) => Math.min(5 * 2 ** attempts, 360);

/** One pass over the cloud groups that are waiting: add what can be added, schedule what must wait, stop what cannot work. */
export async function applyCloudTasks(context: TaskContext, requestId: string): Promise<void> {
  const { db, orgId, secrets } = context;
  const due = await db.select({ task: tasks, upn: requests.upn, sam: requests.sam, actor: requests.actor, status: requests.status })
    .from(tasks).innerJoin(requests, eq(requests.id, tasks.requestId))
    .where(and(eq(tasks.orgId, orgId), eq(tasks.status, 'waiting'), lte(tasks.nextAt, new Date()), inArray(requests.status, ['created', 'partial']))).limit(25);
  if (!due.length) return;
  const settings = await readSettings(db, orgId);
  // Choosing the simulation stops every write to a provider, including the ones already queued.
  if (settings.mode !== 'live') return;
  const cloud = await connections().cloud(orgId, settings, secrets);
  for (const { task, upn, sam, actor } of due) {
    // Claiming first means a task cancelled in the meantime is never written to the provider.
    const [claimed] = await db.update(tasks).set({ status: 'applying', updatedAt: new Date() })
      .where(and(eq(tasks.id, task.id), eq(tasks.status, 'waiting'), lte(tasks.nextAt, new Date()))).returning({ attempts: tasks.attempts });
    if (!claimed) continue;
    let outcome: GraphOutcome;
    try {
      outcome = cloud ? await cloud.addMember(upn, task.graphId) : { result: 'wait', reason: 'Microsoft 365 is not connected yet: set it under Settings.' };
    } catch (error) {
      outcome = { result: 'wait', reason: textOf(error) };
    }
    const attempts = claimed.attempts + 1;
    const now = new Date();
    if (outcome.result === 'added' || outcome.result === 'already') {
      await db.update(tasks).set({ status: 'applied', attempts, error: null, updatedAt: now }).where(and(eq(tasks.id, task.id), eq(tasks.status, 'applying')));
      await audit(db, { orgId, actor, action: 'provisioning.cloud.applied', detail: { requestId: task.requestId, sam, group: task.name }, requestId });
      continue;
    }
    const reason = outcome.result === 'refused' || outcome.result === 'wait' ? outcome.reason : '';
    if (outcome.result === 'refused' || attempts >= MAX_ATTEMPTS) {
      await db.update(tasks).set({ status: 'failed', attempts, error: reason, updatedAt: now }).where(and(eq(tasks.id, task.id), eq(tasks.status, 'applying')));
      await audit(db, { orgId, actor, action: 'provisioning.cloud.failed', detail: { requestId: task.requestId, sam, group: task.name, reason: reason }, requestId });
    } else {
      await db.update(tasks).set({ status: 'waiting', attempts, error: reason, nextAt: new Date(now.getTime() + backoffMinutes(attempts) * 60_000), updatedAt: now })
        .where(and(eq(tasks.id, task.id), eq(tasks.status, 'applying')));
    }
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
    await audit(db, { orgId, actor: 'system', action: 'provisioning.request.stuck', detail: { id: row.id, sam: row.sam }, requestId: 'frequent' });
  }
}


export const job: ModuleJob = {
  moduleId: manifest.id,
  async run(context, data, requestId) {
    if (typeof data.requestId === 'string') await createAccount(context, requestId, data.requestId);
    if (data.cloud === true) await applyCloudTasks(context, requestId);
    if (data.mailboxes === true) await syncMailboxes(context, requestId);
  },
};
