/**
 * Brings the V7 Knowledge Base across: the articles in V7's main database and the files in uploads/kb,
 * from an extracted V7 backup or a copy of the application folder, which is only read.
 * Ids, dates and authors are kept. Running it again refreshes what was imported and never edited here.
 */
import type { ImportReport, ModuleImport } from '@platform/core';
import { audit, mimeFor } from '@platform/core';
import { and, eq, inArray, isNotNull, isNull, notInArray, sql } from 'drizzle-orm';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { type Severity, SEVERITIES } from './article.js';
import { manifest } from './manifest.js';
import { articleFiles, articles, terms } from './schema.js';
import { searchColumns, setFiles, storeFile, today, type Tx } from './store.js';

interface V7Article {
  id?: string;
  title?: string;
  titleFormat?: string;
  tags?: string[];
  problem?: string;
  solution?: string;
  content?: string;
  attachments?: { name?: string; originalName?: string }[];
  category?: string;
  subcategory?: string;
  owner?: string;
  system?: string;
  severity?: string;
  priority?: string;
  lastReviewedAt?: number | string | null;
  reviewStatus?: string;
  createdAt?: number;
  updatedAt?: number;
  updatedBy?: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ENTITIES: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&#x27;': "'" };

/** Titles saved before V7.0.51 were stored as escaped HTML. */
const readableTitle = (item: V7Article) =>
  item.titleFormat === 'text' ? String(item.title ?? '') : String(item.title ?? '').replace(/&(?:amp|lt|gt|quot|#39|#x27);/g, (entity) => ENTITIES[entity]!);

/** The same V7 id always becomes the same id here. */
function idFor(v7Id: string): string {
  if (UUID.test(v7Id)) return v7Id.toLowerCase();
  const hex = createHash('sha256').update(`kb:${v7Id}`).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

const clean = (value: unknown) => String(value ?? '').replace(/\s+/g, ' ').trim();
const when = (value: unknown, fallback: Date) => {
  const date = new Date(typeof value === 'number' ? value : String(value ?? ''));
  return Number.isNaN(date.getTime()) ? fallback : date;
};

/** V7 keeps the articles in its main database; data/kb.json is only what an installation started from. */
async function readArticles(folder: string): Promise<V7Article[]> {
  // The first is the application folder, the second an extracted backup.
  const path = [join(folder, 'data', 'app.sqlite3'), join(folder, 'main-app.sqlite')].find((candidate) => existsSync(candidate));
  if (!path) throw new Error(`No V7 database in ${folder}. --from must be an extracted V7 backup or a copy of the V7 application folder.`);
  const database = new DatabaseSync(path, { readOnly: true });
  let stored: { v: string } | undefined;
  try {
    stored = database.prepare("select v from kv_json where k = 'kb'").get() as { v: string } | undefined;
  } finally {
    database.close();
  }
  // As V7 does: an installation that never saved an article still has them only in the file.
  const content = stored?.v ?? (await readFile(join(folder, 'data', 'kb.json'), 'utf8').catch(() => '[]'));
  const list: unknown = JSON.parse(content.charCodeAt(0) === 0xfeff ? content.slice(1) : content);
  if (!Array.isArray(list)) throw new Error('V7 does not hold a list of articles');
  return list.filter((item): item is V7Article => item !== null && typeof item === 'object');
}

async function termId(tx: Tx, orgId: string, kind: 'category' | 'system', name: string, parentId: string | null) {
  const find = () => tx.select({ id: terms.id }).from(terms).where(and(
    eq(terms.orgId, orgId), eq(terms.kind, kind), sql`lower(${terms.name}) = lower(${name})`,
    sql`${terms.parentId} is not distinct from ${parentId}`,
  ));
  const [found] = await find();
  if (found) return found.id;
  const [created] = await tx.insert(terms).values({ orgId, kind, name, parentId }).returning({ id: terms.id });
  return created!.id;
}

export const v7Import: ModuleImport = {
  moduleId: manifest.id,
  async run({ db, orgId, folder, apply, requestId }): Promise<ImportReport> {
    const source = await readArticles(folder);
    const uploads = join(folder, 'uploads', 'kb');
    const onDisk = new Set(
      (await readdir(uploads, { withFileTypes: true }).catch(() => [])).filter((entry) => entry.isFile()).map((entry) => entry.name),
    );
    const referenced = new Set(source.flatMap((item) => (item.attachments ?? []).map((file) => String(file.name ?? ''))).filter(Boolean));
    const missing = [...referenced].filter((name) => !onDisk.has(name));
    const priorities: Record<string, number> = {};
    for (const item of source) if (clean(item.priority)) priorities[clean(item.priority)] = (priorities[clean(item.priority)] ?? 0) + 1;

    const rows = source.map((item, index) => ({ item, id: idFor(String(item.id || `position-${index}`)), title: readableTitle(item).trim() }));
    const repeated = rows.length - new Set(rows.map((row) => row.id)).size;
    if (repeated) throw new Error(`${repeated} articles share an id in V7. Nothing was imported.`);

    const existing = new Map(
      (rows.length
        ? await db.select({ id: articles.id, orgId: articles.orgId, version: articles.version, importedVersion: articles.importedVersion })
          .from(articles).where(inArray(articles.id, rows.map((row) => row.id)))
        : []
      ).map((row) => [row.id, row]),
    );
    const editedHere = rows.filter((row) => {
      const current = existing.get(row.id);
      return current && (current.orgId !== orgId || current.version !== current.importedVersion);
    });
    const toWrite = rows.filter((row) => !editedHere.includes(row));
    // Deleted in V7 after an earlier import, and untouched here.
    const gone = and(
      eq(articles.orgId, orgId), isNotNull(articles.importedVersion), eq(articles.version, articles.importedVersion), isNull(articles.deletedAt),
      rows.length ? notInArray(articles.id, rows.map((row) => row.id)) : undefined,
    );
    const removed = await db.select({ title: articles.title }).from(articles).where(gone);

    const counts: Record<string, number> = {
      'articles in V7': source.length,
      'to import (new)': toWrite.filter((row) => !existing.has(row.id)).length,
      'to import (refresh)': toWrite.filter((row) => existing.has(row.id)).length,
      'kept because edited here': editedHere.length,
      'no longer in V7, moved to the trash': removed.length,
      'titles decoded': rows.filter((row) => row.title !== String(row.item.title ?? '').trim()).length,
      'untitled': rows.filter((row) => !row.title).length,
      'files referenced': referenced.size,
      'files referenced but missing': missing.length,
      'files on disk that no article uses (not imported)': [...onDisk].filter((name) => !referenced.has(name)).length,
      'article files expected': toWrite.reduce((sum, { item }) =>
        sum + new Set((item.attachments ?? []).map((file) => String(file.name ?? '')).filter((name) => onDisk.has(name))).size, 0),
      'articles with a priority (not imported)': Object.values(priorities).reduce((sum, count) => sum + count, 0),
    };
    const notes = [
      ...missing.map((name) => `Missing file: ${name}`),
      ...Object.entries(priorities).map(([value, count]) => `Priority "${value}": ${count}`),
      ...editedHere.map((row) => `Kept as it is here: ${row.title}`),
    ];
    if (!apply) return { applied: false, counts, notes };

    const day = await today(db, orgId);
    await db.transaction(async (tx) => {
      await tx.update(articles).set({ deletedAt: new Date(), deletedBy: 'import' }).where(gone);
      const stored = new Map<string, string>();
      for (const { item, id, title } of toWrite) {
        const categoryName = clean(item.category);
        let categoryId = categoryName ? await termId(tx, orgId, 'category', categoryName, null) : null;
        // V7 allowed a subcategory without a category.
        const subcategory = clean(item.subcategory);
        if (subcategory) categoryId = await termId(tx, orgId, 'category', subcategory, categoryId);
        const system = clean(item.system);
        const severity: Severity = SEVERITIES.find((value) => value.toLowerCase() === clean(item.severity).toLowerCase()) ?? '';
        const content = {
          title: title || '(untitled)',
          problem: String(item.problem ?? ''),
          solution: String(item.solution ?? ''),
          notes: String(item.content ?? ''),
          tags: [...new Set((item.tags ?? []).map(clean).filter(Boolean))],
        };
        const createdAt = when(item.createdAt, new Date());
        const reviewedOn = item.lastReviewedAt ? when(item.lastReviewedAt, createdAt).toISOString().slice(0, 10) : null;
        const pending = ['needs review', 'expired'].includes(clean(item.reviewStatus).toLowerCase());
        const values = {
          ...content,
          ...searchColumns(content),
          categoryId,
          systemId: system ? await termId(tx, orgId, 'system', system, null) : null,
          severity,
          status: 'published' as const,
          author: clean(item.owner) || 'V7',
          updatedBy: clean(item.updatedBy) || clean(item.owner) || 'V7',
          createdAt,
          updatedAt: when(item.updatedAt, createdAt),
          reviewedOn,
          reviewDue: pending ? day : null,
          // What was already pending in V7 is not announced by email.
          reviewNotified: pending,
          importedVersion: existing.get(id)?.version ?? 1,
        };
        await tx.insert(articles).values({ id, orgId, ...values }).onConflictDoUpdate({ target: articles.id, set: values });

        const attached: { fileId: string; name: string }[] = [];
        for (const file of item.attachments ?? []) {
          const name = String(file.name ?? '');
          if (!onDisk.has(name)) continue;
          const shown = clean(file.originalName) || name;
          let fileId = stored.get(name);
          if (!fileId) {
            fileId = (await storeFile(tx, orgId, shown, mimeFor(name), await readFile(join(uploads, name)), values.author)).id;
            stored.set(name, fileId);
          }
          if (!attached.some((entry) => entry.fileId === fileId)) attached.push({ fileId, name: shown });
        }
        await setFiles(tx, orgId, id, attached, []);
      }
    });

    const ids = toWrite.map((row) => row.id);
    const [written] = ids.length
      ? await db.select({ count: sql<number>`count(*)::int` }).from(articles).where(and(eq(articles.orgId, orgId), inArray(articles.id, ids)))
      : [{ count: 0 }];
    const [linked] = ids.length
      ? await db.select({ count: sql<number>`count(*)::int` }).from(articleFiles).where(inArray(articleFiles.articleId, ids))
      : [{ count: 0 }];
    counts['articles written, counted here'] = written!.count;
    counts['article files, counted here'] = linked!.count;
    await audit(db, { orgId, actor: 'import', action: 'kb.imported', detail: counts, requestId: requestId ?? randomUUID() });
    return { applied: true, counts, notes };
  },
};
