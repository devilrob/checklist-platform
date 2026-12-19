import { auditEvents, type Db } from '@platform/db';
import { currentOrigin } from './request-context.js';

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
  // Where it came from is kept as a keyed hash and a network, never the address.
  const origin = currentOrigin();
  await db.insert(auditEvents).values({ ...entry, ipHash: origin?.ipHash ?? null, ipNetwork: origin?.ipNetwork ?? null });
}
