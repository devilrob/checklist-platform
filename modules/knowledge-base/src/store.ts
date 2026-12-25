/** Database work shared by the API and the V7 import. */
import { type Db, organizations } from '@platform/db';
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { createHash } from 'node:crypto';
import { type ArticleInput, inlineFileIds, normalize } from './article.js';
import { articleFiles, articles, files, type Snapshot, versions } from './schema.js';

export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
export type ArticleRow = typeof articles.$inferSelect;

export const searchColumns = (article: Pick<ArticleInput, 'title' | 'problem' | 'solution' | 'notes' | 'tags'>) => ({
  searchTitle: normalize(article.title),
  searchText: normalize([article.title, ...article.tags, article.problem, article.solution, article.notes].join('\n')),
});

/** Stores a content once per company and returns its id. */
export async function storeFile(db: Db | Tx, orgId: string, name: string, mime: string, content: Buffer, uploadedBy: string) {
  const sha256 = createHash('sha256').update(content).digest('hex');
  const [row] = await db
    .insert(files)
    .values({ orgId, sha256, name, mime, size: content.length, content, uploadedBy })
    // Touching the date keeps the cleanup away from a file that was just uploaded again.
    .onConflictDoUpdate({ target: [files.orgId, files.sha256], set: { uploadedAt: new Date() } })
    .returning({ id: files.id, name: files.name, mime: files.mime, size: files.size });
  return row!;
}

/** The files of an article: the attached list plus what the text shows. Unknown ids are dropped. */
export async function setFiles(tx: Tx, orgId: string, articleId: string, attached: { fileId: string; name: string }[], texts: string[]) {
  const named = new Map(attached.map((file) => [file.fileId, file.name]));
  const wanted = [...new Set([...named.keys(), ...inlineFileIds(...texts)])];
  const known = wanted.length
    ? await tx.select({ id: files.id, name: files.name }).from(files).where(and(eq(files.orgId, orgId), inArray(files.id, wanted)))
    : [];
  const names = new Map(known.map((file) => [file.id, file.name]));
  await tx.delete(articleFiles).where(eq(articleFiles.articleId, articleId));
  const rows = wanted.filter((id) => names.has(id)).map((fileId, position) => ({
    articleId, fileId, orgId, position, attached: named.has(fileId), name: named.get(fileId) ?? names.get(fileId)!,
  }));
  if (rows.length) await tx.insert(articleFiles).values(rows);
}

/** Keeps what the article is now, before it changes. */
export async function keepVersion(tx: Tx, current: ArticleRow) {
  const rows = await tx
    .select({ fileId: articleFiles.fileId, name: articleFiles.name, attached: articleFiles.attached })
    .from(articleFiles)
    .where(eq(articleFiles.articleId, current.id))
    .orderBy(asc(articleFiles.position));
  const { title, problem, solution, notes, tags, categoryId, systemId, severity } = current;
  const snapshot: Snapshot = { title, problem, solution, notes, tags, categoryId, systemId, severity, files: rows };
  await tx.insert(versions).values({
    articleId: current.id, version: current.version, orgId: current.orgId, snapshot,
    savedBy: current.updatedBy, savedAt: current.updatedAt,
  });
}

/** True when an earlier version of an article has the file, so restoring it needs the file. */
export const inHistory = sql<boolean>`exists (
  select 1 from kb_versions v, jsonb_array_elements(v.snapshot -> 'files') item
  where v.org_id = kb_files.org_id and item ->> 'fileId' = kb_files.id::text)`;

/** Files of the company that no article and no earlier version uses, once they are a week old. */
export async function removeUnusedFiles(db: Db, orgId: string): Promise<number> {
  const removed = await db.execute(sql`
    delete from kb_files
    where org_id = ${orgId}
      and uploaded_at < now() - interval '7 days'
      and not exists (select 1 from kb_article_files a where a.file_id = kb_files.id)
      and not ${inHistory}
    returning id`);
  return removed.rows.length;
}

/** The company's clock: when its day changes, and how its dates are written. */
export async function zoneOf(db: Pick<Db, 'select'>, orgId: string): Promise<string> {
  const [row] = await db.select({ zone: organizations.timezone }).from(organizations).where(eq(organizations.id, orgId));
  return row?.zone ?? 'UTC';
}

/** The company's calendar day. Every review date is compared with this one, not with the server's or the database's clock. */
export const today = async (db: Pick<Db, 'select'>, orgId: string) => new Date().toLocaleDateString('sv-SE', { timeZone: await zoneOf(db, orgId) });

export function addMonths(day: string, months: number): string {
  const [year, month, date] = day.split('-').map(Number) as [number, number, number];
  const last = new Date(Date.UTC(year, month - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + months, Math.min(date, last))).toISOString().slice(0, 10);
}
