import JSZip from 'jszip';
import { and, desc, eq, lte } from 'drizzle-orm';
import type { Db } from '@platform/db';
import { safe } from './export.js';
import { SOURCES, type SourceRecord } from './model.js';
import { snapshots } from './schema.js';

const HEAD = ['Name', 'Display', 'FQDN', 'Operating system', 'Version', 'Addresses', 'Last seen', 'Person', 'Type', 'Model', 'Maker', 'Serial', 'Tag'];
const quote = (value: unknown) => `"${String(safe(value as string)).replaceAll('"', '""')}"`;

/** One source's records as a CSV; text that a spreadsheet would run as a formula is made harmless. */
export function recordsCsv(records: SourceRecord[]): string {
  const lines = records.map((record) => [record.name, record.display, record.fqdn, record.os, record.osVersion, record.ips.join(' '), record.lastSeen, record.user, record.type, record.model, record.manufacturer, record.serial, record.assetTag].map(quote).join(','));
  return `\uFEFF${[HEAD.map(quote).join(','), ...lines].join('\r\n')}\r\n`;
}

/**
 * What each source held when a report was made: the newest upload of each, no later than that moment, as CSV files and a list. V8 keeps
 * what it read of each file, not the file itself, and uploads past the retention days are gone; the list says which are missing.
 */
export async function sourcesZip(db: Pick<Db, 'select'>, orgId: string, at: Date): Promise<Buffer> {
  const zip = new JSZip();
  const lines: string[] = [`Sources as they were when the report was made (${at.toISOString()}).`];
  for (const source of SOURCES) {
    const [snapshot] = await db.select().from(snapshots).where(and(eq(snapshots.orgId, orgId), eq(snapshots.source, source), lte(snapshots.createdAt, at))).orderBy(desc(snapshots.createdAt)).limit(1);
    if (!snapshot) { lines.push(`${source}: no upload kept from before that moment`); continue; }
    zip.file(`${source}.csv`, recordsCsv(snapshot.records));
    lines.push(`${source}: ${snapshot.fileName}, uploaded ${snapshot.createdAt.toISOString()} by ${snapshot.uploadedBy}, ${snapshot.kept} devices`);
  }
  zip.file('sources.txt', `${lines.join('\r\n')}\r\n`);
  return zip.generateAsync({ type: 'nodebuffer' });
}
