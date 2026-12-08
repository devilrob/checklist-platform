import { auditEvents, type Db } from '@platform/db';

export interface AuditEntry {
  orgId: string;
  actor: string;
  action: string;
  target?: string;
  /** Field names and identifiers only, never secret values. */
  detail?: Record<string, unknown>;
  requestId: string;
}

export async function audit(db: Pick<Db, 'insert'>, entry: AuditEntry): Promise<void> {
  await db.insert(auditEvents).values(entry);
}
