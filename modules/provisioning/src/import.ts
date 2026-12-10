import { audit, type ModuleImport } from '@platform/core';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { eq } from 'drizzle-orm';
import { manifest } from './manifest.js';
import type { NormalizedPlan, RequestStatus } from './model.js';
import { requests } from './schema.js';

type Raw = Record<string, unknown>;

/** The same V7 row always becomes the same id in the same company, and another one in another company. */
function idFor(orgId: string, value: string): string {
  const hex = createHash('sha256').update(`provisioning:${orgId}:${value}`).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

const text = (value: unknown) => String(value ?? '').trim();
function parseTime(value: unknown): Date {
  const raw = text(value);
  const date = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(raw) ? raw : `${raw.replace(' ', 'T')}Z`);
  return Number.isNaN(date.getTime()) ? new Date(0) : date;
}
const json = (value: unknown): Raw => {
  try {
    const parsed: unknown = JSON.parse(text(value));
    return parsed && typeof parsed === 'object' ? (parsed as Raw) : {};
  } catch {
    return {};
  }
};

function openDatabase(folder: string): DatabaseSync | null {
  const path = [join(folder, 'data', 'create-user-hybrid.sqlite'), join(folder, 'create-user-hybrid.sqlite')].find((candidate) => existsSync(candidate));
  return path ? new DatabaseSync(path, { readOnly: true }) : null;
}

const exists = (database: DatabaseSync, table: string) => Boolean(database.prepare("select 1 from sqlite_master where type = 'table' and name = ?").get(table));
const rows = (database: DatabaseSync, table: string, query: string): Raw[] => (exists(database, table) ? (database.prepare(query).all() as Raw[]) : []);

/**
 * What was done in V7 is kept as history. Nothing from V7 is ever applied here: pending cloud tasks, saved rules,
 * sessions, step-up approvals and locks stay behind, and the report says how many there were.
 */
export const v7Import: ModuleImport = {
  moduleId: manifest.id,
  async run({ db, orgId, folder, apply, requestId }) {
    const database = openDatabase(folder);
    if (!database) return { applied: false, counts: {}, notes: ['No Create User Hybrid data was found in that folder.'] };
    let created: Raw[];
    let counts: Record<string, number>;
    try {
      created = rows(database, 'cuh_audit_log', "select * from cuh_audit_log where action = 'user.create' order by id");
      counts = {
        'creations found': created.length,
        'dry runs left behind': rows(database, 'cuh_audit_log', "select id from cuh_audit_log where action = 'user.create.dry_run'").length,
        'pending cloud tasks not imported': rows(database, 'cuh_pending_cloud_tasks', "select id from cuh_pending_cloud_tasks where status not in ('completed','cancelled')").length,
        'saved rules not imported': rows(database, 'cuh_rule_recommendations', 'select id from cuh_rule_recommendations').length,
      };
    } finally {
      database.close();
    }
    counts['creations to import'] = 0;
    counts['creations already here'] = 0;
    counts['creations skipped (username already used)'] = 0;
    const notes: string[] = [];
    if (counts['pending cloud tasks not imported']) notes.push('Cloud groups that were still waiting in V7 were not brought over: add those people to their groups by hand, or create the request again.');
    if (counts['saved rules not imported']) notes.push('Saved recommendation rules are replaced by templates per role; they were not imported.');

    const here = new Set((await db.select({ id: requests.id }).from(requests).where(eq(requests.orgId, orgId))).map((row) => row.id));
    for (const row of created) {
      const id = idFor(orgId, String(row.id));
      if (here.has(id)) {
        counts['creations already here']! += 1;
        continue;
      }
      const upn = text(row.target_user);
      const sam = upn.split('@')[0] ?? '';
      if (!sam) continue;
      const metadata = json(row.metadata_json);
      const result = text(row.result);
      const status: RequestStatus = result === 'failed' ? 'failed' : result === 'ad_created_partial' ? 'partial' : 'created';
      const at = parseTime(row.timestamp);
      const plan: NormalizedPlan = {
        sam, upn, displayName: sam, givenName: '', surname: '', targetOu: '', department: '', office: '', title: '', company: '', description: '',
        adGroups: Array.isArray(metadata.adGroups) ? (metadata.adGroups as unknown[]).map((entry) => text(typeof entry === 'string' ? entry : (entry as Raw)?.dn)).filter(Boolean) : [], cloudItems: [],
      };
      counts['creations to import']! += 1;
      if (!apply) continue;
      const inserted = await db.insert(requests).values({
        id, orgId, status, sam, upn, displayName: sam, simulated: false, actor: text(row.actor) || 'v7', templateSam: text(metadata.template) || null, plan, planVersion: 'v7', requestHash: `v7:${row.id}`,
        groups: { applied: [], errors: [] }, message: status === 'failed' ? 'Imported from V7: the creation failed there.' : null, imported: true, createdAt: at, updatedAt: at,
      }).onConflictDoNothing().returning({ id: requests.id });
      if (!inserted.length) {
        counts['creations to import']! -= 1;
        counts['creations skipped (username already used)']! += 1;
      }
    }
    if (apply) await audit(db, { orgId, actor: 'import', action: 'provisioning.imported', detail: counts, requestId: requestId ?? 'import' });
    return { applied: apply, counts, notes };
  },
};
