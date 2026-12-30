import { audit, writeSetting } from '@platform/core';
import { and, eq } from 'drizzle-orm';
import { statusKey } from './connector-model.js';
import { ConnectorError } from './connectors/http.js';
import { deviceFacts, devices, templates } from './schema.js';
import { currentRecords, readConnector, readConnectorStatus, readStates } from './store.js';
import type { SyncContext } from './sync.js';
import { definitionOf } from './templates-api.js';
import { DOWN_MS, dueOf, MAX_FAILED, MAX_READ, MAX_TIME_MS, type ReadOne, type TechnicalSource } from './technical.js';

/**
 * Asks a system about the registered computers it reports, a few each time. One that does not answer keeps what was known of it, with its date;
 * a system that fails several times in a row is left alone until the next day, or until a person reads it again (`again`).
 * One that could not even be opened is left alone for an hour when nobody asked (`byClock`).
 */
export async function readTechnical(context: SyncContext, source: TechnicalSource, open: () => Promise<ReadOne>, requestId: string, again = false, byClock = false): Promise<void> {
  const { db, orgId } = context;
  const settings = await readConnector(db, orgId, source);
  const status = await readConnectorStatus(db, orgId, source);
  if (!settings.enabled || status?.state !== 'ok') return;
  const records = (await currentRecords(db, orgId)).find((entry) => entry.source === source)?.records ?? [];
  const refs = new Map(records.flatMap((record) => (record.ref ? [[record.name, record.ref] as const] : [])));
  const rows = await db.select({ id: devices.id, key: devices.key, state: devices.state, template: templates, fact: { ref: deviceFacts.ref, readAt: deviceFacts.readAt, triedAt: deviceFacts.triedAt } }).from(devices)
    .innerJoin(templates, eq(templates.id, devices.templateId)).leftJoin(deviceFacts, and(eq(deviceFacts.deviceId, devices.id), eq(deviceFacts.source, source))).where(eq(devices.orgId, orgId));
  const states = await readStates(db, orgId);
  const due = dueOf(rows.map((row) => ({ ...row, out: states.isOut(row.state), template: definitionOf(row.template) })), refs, source, new Date(), again);
  if (!due.length || (byClock && status.technicalDown && Date.now() - Date.parse(status.technicalAt ?? '') < DOWN_MS)) return;

  const started = Date.now();
  let [read, failed, inARow, problem] = [0, 0, 0, ''];
  let down = false;
  try {
    const one = await open();
    for (const { id, ref } of due.slice(0, MAX_READ)) {
      if (Date.now() - started > MAX_TIME_MS || inARow >= MAX_FAILED) break;
      const now = new Date();
      try {
        const { data } = await one(ref);
        if (!Object.keys(data).length) throw new ConnectorError('It answered without any of the technical data.');
        const fact = { ref, data, readAt: now, triedAt: now };
        // The device may have been taken out meanwhile.
        const [there] = await db.select({ id: devices.id }).from(devices).where(and(eq(devices.id, id), eq(devices.orgId, orgId)));
        if (there) await db.insert(deviceFacts).values({ orgId, deviceId: id, source, ...fact }).onConflictDoUpdate({ target: [deviceFacts.deviceId, deviceFacts.source], set: fact });
        read += 1;
        inARow = 0;
      } catch (error) {
        if (!(error instanceof ConnectorError)) throw error;
        problem = error.message;
        failed += 1;
        inARow += 1;
        const [known] = await db.update(deviceFacts).set({ triedAt: now }).where(and(eq(deviceFacts.deviceId, id), eq(deviceFacts.source, source), eq(deviceFacts.ref, ref))).returning({ id: deviceFacts.deviceId });
        if (!known) await db.insert(deviceFacts).values({ orgId, deviceId: id, source, ref, data: {}, readAt: null, triedAt: now }).onConflictDoUpdate({ target: [deviceFacts.deviceId, deviceFacts.source], set: { ref, data: {}, readAt: null, triedAt: now } });
      }
    }
  } catch (error) {
    problem = error instanceof ConnectorError ? error.message : 'failed';
    down = read + failed === 0;
  }
  // Another read may have been asked for meanwhile: its state is not this one's to change.
  const latest = (await readConnectorStatus(db, orgId, source)) ?? status;
  await writeSetting(db, orgId, statusKey(source), { ...latest, details: { ...latest.details, technical: read, technicalLeft: due.length - read }, technicalError: problem, technicalDown: down, technicalAt: new Date().toISOString() });
  await audit(db, { orgId, actor: 'system', action: 'inventory.technical.read', detail: { source, read, failed, left: due.length - read }, requestId });
}
