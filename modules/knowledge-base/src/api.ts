import {
  Body, ConflictException, Controller, Delete, HttpException, ForbiddenException, Get, Inject, Module, NotFoundException, Param, ParseIntPipe,
  ParseUUIDPipe, Post, Put, Query, Req, Res, BadRequestException, PayloadTooLargeException,
} from '@nestjs/common';
import { audit, mimeFor, refusal } from '@platform/core';
import { type CurrentSession, DB, Permission, RequestId, RequiresModule, Session, Validate } from '@platform/core/nest';
import { type Db, settings } from '@platform/db';
import { and, asc, desc, eq, inArray, isNotNull, isNull, ne, not, or, type SQL, sql } from 'drizzle-orm';
import {
  type Article, type ArticleInput, type ArticleList, type ArticleUpdate, articleSchema, articleUpdateSchema, feedbackSchema,
  isImage, type Library, LIBRARY_PAGE_SIZE, normalize, type OldVersion, PAGE_SIZE, PENDING, type Pending, type PendingCounts, type Quota, SEVERITIES,
  type StateChange, stateSchema, STATUSES, type Status, type Term, type TermInput, termRenameSchema, termSchema, type TrashRow, type VersionRow,
} from './article.js';
import { manifest } from './manifest.js';
import { articleFiles, articles, feedback, files, terms, versions } from './schema.js';
import { addMonths, inHistory, keepVersion, searchColumns, setFiles, storeFile, today, type Tx, zoneOf } from './store.js';

export { manifest } from './manifest.js';
export { migrations } from './migrations.js';

interface UploadRequest {
  file(): Promise<{ filename: string; toBuffer(): Promise<Buffer> } | undefined>;
}
interface Reply {
  header(name: string, value: string): Reply;
  send(body: Buffer): void;
}
interface ListQuery {
  q?: string;
  category?: string;
  system?: string;
  severity?: string;
  status?: string;
  tag?: string;
  review?: string;
  pending?: string;
  all?: string;
  sort?: string;
  page?: string;
}

const DEFAULT_QUOTA_MB = 2048;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const text = (value: unknown) => (typeof value === 'string' ? value.trim().slice(0, 200) : '');
const notFound = () => new NotFoundException({ error: 'not_found' });
const forbidden = () => new ForbiddenException({ error: 'forbidden' });

/** Marks a decision taken here, so a repeated V7 import leaves the article alone. */
const CLAIMED = { importedVersion: null };

const needsReview = (day: string) => sql<boolean>`coalesce(${articles.reviewDue} <= ${day}, false)`;

/** Readers it did not help since its last change. Written in full because a column inside a sub-select loses its table's name. */
const complaints = sql<number>`(select count(*)::int from kb_feedback f where f.article_id = kb_articles.id and not f.useful and f.voted_at > kb_articles.updated_at)`;

const waits = (what: Pending, day: string): SQL => ({
  ready: and(eq(articles.status, 'draft'), isNotNull(articles.readyAt))!,
  drafts: and(eq(articles.status, 'draft'), isNull(articles.readyAt))!,
  review: and(eq(articles.status, 'published'), needsReview(day))!,
  unhelpful: and(eq(articles.status, 'published'), sql`${complaints} > 0`)!,
})[what];

/** Readers see published articles; drafts and templates belong to those who write. */
function visible(session: CurrentSession): SQL {
  const own = and(eq(articles.orgId, session.orgId), isNull(articles.deletedAt))!;
  return session.permissions.includes('kb.write') ? own : and(own, eq(articles.status, 'published'))!;
}

/** Every word has to appear, allowing a typing mistake in words of four letters or more. */
function wordMatches(word: string): SQL {
  const pattern = `%${word.replace(/[\\%_]/g, '\\$&')}%`;
  const literal = sql`${articles.searchText} like ${pattern}`;
  return word.length < 4 ? literal : or(literal, sql`word_similarity(${word}, ${articles.searchText}) >= 0.5`)!;
}

function snippet(article: { problem: string; solution: string; notes: string }, words: string[]): string {
  const plain = [article.problem, article.solution, article.notes]
    .join('\n')
    // Quote and list marks only where they are marks: at the start of a line. Elsewhere they are text.
    .replace(/^[ \t]*(?:>+|[-+] )/gm, ' ')
    // The line under the headings of a table.
    .replace(/^[ \t]*\|?[ \t:|-]*-{3}[ \t:|-]*$/gm, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*`~]+/g, '')
    .replace(/[#_|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const searchable = normalize(plain);
  const found = words.map((word) => searchable.indexOf(word)).find((index) => index >= 0) ?? 0;
  const start = Math.max(0, found - 60);
  return `${start > 0 ? '…' : ''}${plain.slice(start, start + 180)}${plain.length > start + 180 ? '…' : ''}`;
}

@Controller('api/knowledge')
@RequiresModule(manifest.id)
class ArticlesController {
  constructor(@Inject(DB) private readonly db: Db) {}

  @Get('articles')
  @Permission('kb.read')
  async list(@Session() session: CurrentSession, @Query() query: ListQuery): Promise<ArticleList> {
    const words = normalize(text(query.q)).split(/\s+/).filter(Boolean).slice(0, 10);
    const status = STATUSES.find((value) => value === query.status);
    const severity = SEVERITIES.find((value) => value !== '' && value === query.severity);
    const tag = text(query.tag);
    const category = UUID.test(query.category ?? '') ? query.category! : null;
    const system = UUID.test(query.system ?? '') ? query.system! : null;
    const day = await today(this.db, session.orgId);
    // For who only reads there is nothing waiting: what they see is published.
    const pending = session.permissions.includes('kb.write') ? PENDING.find((value) => value === query.pending) : undefined;
    const where = and(
      visible(session),
      status ? eq(articles.status, status) : ne(articles.status, 'template'),
      severity ? eq(articles.severity, severity) : undefined,
      system ? eq(articles.systemId, system) : undefined,
      // A category includes its subcategories.
      category
        ? inArray(articles.categoryId, this.db.select({ id: terms.id }).from(terms).where(or(eq(terms.id, category), eq(terms.parentId, category))))
        : undefined,
      tag ? sql`exists (select 1 from unnest(${articles.tags}) t where lower(t) = lower(${tag}))` : undefined,
      query.review === 'due' ? needsReview(day) : undefined,
      pending ? waits(pending, day) : undefined,
      ...words.map(wordMatches),
    );
    const rank = words.length
      ? sql.join(words.map((word) => sql`(word_similarity(${word}, ${articles.searchTitle}) * 2 + word_similarity(${word}, ${articles.searchText}))`), sql` + `)
      : null;
    const order = query.sort === 'views' ? [desc(articles.views), desc(articles.updatedAt)]
      : pending === 'ready' ? [asc(articles.readyAt)]
      : pending === 'review' ? [asc(articles.reviewDue)]
      : rank ? [sql`${rank} desc`, desc(articles.updatedAt)]
      : [desc(articles.updatedAt)];
    const page = Math.max(0, Number.parseInt(query.page ?? '', 10) || 0);
    // Every template is offered at once when an article is started.
    const size = status === 'template' && query.all ? 200 : PAGE_SIZE;
    const rows = await this.db
      .select({ article: articles, needsReview: needsReview(day), total: sql<number>`count(*) over ()::int` })
      .from(articles)
      .where(where)
      .orderBy(...order)
      .limit(size)
      .offset(page * size);
    const tags = await this.db.execute<{ tag: string }>(sql`
      select distinct unnest(${articles.tags}) as tag from ${articles} where ${visible(session)} order by 1`);
    return {
      total: rows[0]?.total ?? 0,
      tags: tags.rows.map((row) => row.tag),
      items: rows.map(({ article, needsReview: due }) => ({
        id: article.id, title: article.title, snippet: snippet(article, words), tags: article.tags,
        categoryId: article.categoryId, systemId: article.systemId, severity: article.severity, status: article.status, ready: article.readyAt !== null,
        updatedAt: article.updatedAt.toISOString(), updatedBy: article.updatedBy, reviewDue: article.reviewDue, needsReview: due, views: article.views,
      })),
    };
  }

  /** How much waits for somebody, and the company's clock for every date of the module. */
  @Get('pending')
  @Permission('kb.write')
  async pending(@Session() session: CurrentSession): Promise<PendingCounts> {
    const publishes = session.permissions.includes('kb.publish');
    const day = await today(this.db, session.orgId);
    const count = (what: Pending) => sql<number>`(count(*) filter (where ${waits(what, day)}))::int`;
    const [row] = await this.db
      .select({ ready: count('ready'), drafts: count('drafts'), review: count('review'), unhelpful: count('unhelpful') })
      .from(articles)
      .where(visible(session));
    return { ...row!, ...(!publishes && { review: 0, unhelpful: 0 }), publishes };
  }

  @Get('config')
  @Permission('kb.read')
  async config(@Session() session: CurrentSession) {
    return { zone: await zoneOf(this.db, session.orgId) };
  }

  @Get('articles/:id')
  @Permission('kb.read')
  async read(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession): Promise<Article> {
    const [row] = await this.db
      .select({ article: articles, needsReview: needsReview(await today(this.db, session.orgId)), complaints })
      .from(articles)
      .where(and(eq(articles.id, id), visible(session)));
    if (!row) throw notFound();
    const attached = await this.db
      .select({ fileId: files.id, name: articleFiles.name, mime: files.mime, size: files.size, attached: articleFiles.attached })
      .from(articleFiles)
      .innerJoin(files, eq(files.id, articleFiles.fileId))
      .where(eq(articleFiles.articleId, id))
      .orderBy(asc(articleFiles.position));
    const votes = await this.db.select({ userId: feedback.userId, useful: feedback.useful }).from(feedback).where(eq(feedback.articleId, id));
    const a = row.article;
    return {
      id: a.id, title: a.title, problem: a.problem, solution: a.solution, notes: a.notes, tags: a.tags, categoryId: a.categoryId,
      systemId: a.systemId, severity: a.severity, status: a.status, ready: a.readyAt !== null, reviewMonths: a.reviewMonths, author: a.author, updatedBy: a.updatedBy,
      createdAt: a.createdAt.toISOString(), updatedAt: a.updatedAt.toISOString(), version: a.version, reviewedOn: a.reviewedOn,
      reviewDue: a.reviewDue, needsReview: row.needsReview, views: a.views, files: attached,
      useful: {
        yes: votes.filter((vote) => vote.useful).length,
        no: votes.filter((vote) => !vote.useful).length,
        mine: votes.find((vote) => vote.userId === session.userId)?.useful ?? null,
        complaints: row.complaints,
      },
    };
  }

  @Post('articles')
  @Permission('kb.write')
  async create(@Body(new Validate(articleSchema)) input: ArticleInput, @Session() session: CurrentSession, @RequestId() requestId: string) {
    this.mayUse(session, input.status);
    const id = await this.failing(session, requestId, 'kb.article.create_failed', input.title, () => this.db.transaction(async (tx) => {
      await this.checkTerms(tx, session.orgId, input);
      const { files: attached, ready, ...values } = input;
      const [created] = await tx.insert(articles).values({
        ...values, ...searchColumns(input), orgId: session.orgId, author: session.email, updatedBy: session.email,
        readyAt: ready && input.status === 'draft' ? new Date() : null,
        reviewDue: input.reviewMonths ? addMonths(await today(tx, session.orgId), input.reviewMonths) : null,
      }).returning({ id: articles.id });
      await setFiles(tx, session.orgId, created!.id, attached, [input.problem, input.solution, input.notes]);
      return created!.id;
    }));
    await this.record(session, requestId, 'kb.article.created', id, { title: input.title, status: input.status });
    return { id, version: 1 };
  }

  @Put('articles/:id')
  @Permission('kb.write')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new Validate(articleUpdateSchema)) input: ArticleUpdate,
    @Session() session: CurrentSession,
    @RequestId() requestId: string,
  ) {
    this.mayUse(session, input.status);
    const version = await this.failing(session, requestId, 'kb.article.update_failed', id, () => this.db.transaction(async (tx) => {
      const current = await this.lock(tx, session, id);
      this.mayUse(session, current.status);
      if (current.version !== input.version && !input.overwrite) {
        throw new ConflictException({ error: 'edit_conflict', updatedBy: current.updatedBy, version: current.version });
      }
      await this.checkTerms(tx, session.orgId, input);
      await keepVersion(tx, current);
      // Parsing again leaves out `version` and `overwrite`, which are not columns.
      const { files: attached, ready, ...values } = articleSchema.parse(input);
      // The due date moves only when the interval changes; "reviewed" is a separate action.
      const reviewDue = input.reviewMonths === current.reviewMonths ? current.reviewDue
        : input.reviewMonths ? addMonths(current.reviewedOn ?? await today(tx, session.orgId), input.reviewMonths) : null;
      await tx.update(articles).set({
        ...values, ...searchColumns(input), reviewDue, readyAt: ready && input.status === 'draft' ? current.readyAt ?? new Date() : null, version: current.version + 1, updatedBy: session.email, updatedAt: new Date(),
      }).where(eq(articles.id, id));
      await setFiles(tx, session.orgId, id, attached, [input.problem, input.solution, input.notes]);
      return current.version + 1;
    }));
    await this.record(session, requestId, 'kb.article.updated', id, { title: input.title, status: input.status, overwrite: input.overwrite === true });
    return { id, version };
  }

  /** Publishes a draft, asks for it, or takes an article away from the readers. Its text stays as it is. */
  @Post('articles/:id/state')
  @Permission('kb.write')
  async state(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new Validate(stateSchema)) { to, version }: StateChange,
    @Session() session: CurrentSession,
    @RequestId() requestId: string,
  ) {
    const status = to === 'published' ? 'published' : 'draft';
    this.mayUse(session, status);
    const action = await this.db.transaction(async (tx) => {
      const current = await this.lock(tx, session, id);
      this.mayUse(session, current.status);
      if (current.status === 'template') throw new BadRequestException({ error: 'is_template' });
      // What is published is what was read, not something saved a moment ago.
      if (current.version !== version) throw new ConflictException({ error: 'edit_conflict', updatedBy: current.updatedBy, version: current.version });
      // The number goes up so that an editor open elsewhere does not undo this; the text did not change, so no earlier version is kept.
      await tx.update(articles).set({ ...CLAIMED, status, readyAt: to === 'ready' ? current.readyAt ?? new Date() : null, version: current.version + 1 }).where(eq(articles.id, id));
      return to === 'published' ? 'kb.article.published' : current.status === 'published' ? 'kb.article.unpublished' : to === 'ready' ? 'kb.article.ready' : 'kb.article.kept_as_draft';
    });
    await this.record(session, requestId, action, id);
    return { ok: true };
  }

  @Delete('articles/:id')
  @Permission('kb.write')
  async remove(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const title = await this.db.transaction(async (tx) => {
      const current = await this.lock(tx, session, id);
      this.mayUse(session, current.status);
      await tx.update(articles).set({ ...CLAIMED, deletedAt: new Date(), deletedBy: session.email }).where(eq(articles.id, id));
      return current.title;
    });
    await this.record(session, requestId, 'kb.article.deleted', id, { title });
    return { ok: true };
  }

  @Get('articles/:id/versions')
  @Permission('kb.write')
  async history(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession): Promise<VersionRow[]> {
    const rows = await this.db
      .select()
      .from(versions)
      .where(and(eq(versions.articleId, id), eq(versions.orgId, session.orgId)))
      .orderBy(desc(versions.version));
    return rows.map((row) => ({ version: row.version, title: row.snapshot.title, savedBy: row.savedBy, savedAt: row.savedAt.toISOString() }));
  }

  @Get('articles/:id/versions/:version')
  @Permission('kb.write')
  async oldVersion(@Param('id', ParseUUIDPipe) id: string, @Param('version', ParseIntPipe) version: number, @Session() session: CurrentSession): Promise<OldVersion> {
    const [row] = await this.db.select().from(versions).where(and(eq(versions.articleId, id), eq(versions.version, version), eq(versions.orgId, session.orgId)));
    if (!row) throw notFound();
    const { title, problem, solution, notes } = row.snapshot;
    return { version, title, problem, solution, notes, savedBy: row.savedBy, savedAt: row.savedAt.toISOString() };
  }

  @Post('articles/:id/versions/:version/restore')
  @Permission('kb.write')
  async restoreVersion(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('version', ParseIntPipe) version: number,
    @Session() session: CurrentSession,
    @RequestId() requestId: string,
  ) {
    await this.db.transaction(async (tx) => {
      const current = await this.lock(tx, session, id);
      this.mayUse(session, current.status);
      const [old] = await tx.select().from(versions).where(and(eq(versions.articleId, id), eq(versions.version, version)));
      if (!old) throw notFound();
      await keepVersion(tx, current);
      const { files: kept, ...content } = old.snapshot;
      // A category or system removed since then is left empty.
      const ids = [content.categoryId, content.systemId].filter((value) => value !== null);
      const known = new Set(ids.length ? (await tx.select({ id: terms.id }).from(terms).where(inArray(terms.id, ids))).map((row) => row.id) : []);
      await tx.update(articles).set({
        ...content,
        categoryId: content.categoryId && known.has(content.categoryId) ? content.categoryId : null,
        systemId: content.systemId && known.has(content.systemId) ? content.systemId : null,
        ...searchColumns(content), version: current.version + 1, updatedBy: session.email, updatedAt: new Date(),
      }).where(eq(articles.id, id));
      await setFiles(tx, session.orgId, id, kept.filter((file) => file.attached), [content.problem, content.solution, content.notes]);
    });
    await this.record(session, requestId, 'kb.article.restored_version', id, { version });
    return { ok: true };
  }

  @Post('articles/:id/reviewed')
  @Permission('kb.publish')
  async reviewed(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession, @RequestId() requestId: string) {
    await this.db.transaction(async (tx) => {
      const current = await this.lock(tx, session, id);
      const day = await today(tx, session.orgId);
      await tx.update(articles).set({
        ...CLAIMED, reviewedOn: day, reviewNotified: false,
        reviewDue: current.reviewMonths ? addMonths(day, current.reviewMonths) : null,
      }).where(eq(articles.id, id));
      // Whoever reviews it has seen what the readers said; the opinions stay counted.
      await tx.update(feedback).set({ votedAt: null }).where(and(eq(feedback.articleId, id), not(feedback.useful)));
    });
    await this.record(session, requestId, 'kb.article.reviewed', id);
    return { ok: true };
  }

  @Post('articles/:id/view')
  @Permission('kb.read')
  async viewed(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession) {
    await this.db.update(articles).set({ views: sql`${articles.views} + 1` }).where(and(eq(articles.id, id), visible(session)));
    return { ok: true };
  }

  @Put('articles/:id/feedback')
  @Permission('kb.read')
  async vote(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new Validate(feedbackSchema)) input: { useful: boolean },
    @Session() session: CurrentSession,
  ) {
    const [article] = await this.db.select({ id: articles.id }).from(articles).where(and(eq(articles.id, id), visible(session)));
    if (!article) throw notFound();
    await this.db
      .insert(feedback)
      .values({ articleId: id, userId: session.userId, orgId: session.orgId, useful: input.useful, votedAt: new Date() })
      .onConflictDoUpdate({ target: [feedback.articleId, feedback.userId], set: { useful: input.useful, votedAt: new Date() } });
    return { ok: true };
  }

  @Get('trash')
  @Permission('kb.admin')
  async trash(@Session() session: CurrentSession): Promise<TrashRow[]> {
    const rows = await this.db
      .select({ id: articles.id, title: articles.title, deletedAt: articles.deletedAt, deletedBy: articles.deletedBy })
      .from(articles)
      .where(and(eq(articles.orgId, session.orgId), isNotNull(articles.deletedAt)))
      .orderBy(desc(articles.deletedAt));
    return rows.map((row) => ({ ...row, deletedAt: row.deletedAt!.toISOString(), deletedBy: row.deletedBy ?? '' }));
  }

  @Post('trash/:id/restore')
  @Permission('kb.admin')
  async recover(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const rows = await this.db
      .update(articles)
      .set({ ...CLAIMED, deletedAt: null, deletedBy: null })
      .where(and(eq(articles.id, id), eq(articles.orgId, session.orgId), isNotNull(articles.deletedAt)))
      .returning({ id: articles.id });
    if (!rows.length) throw notFound();
    await this.record(session, requestId, 'kb.article.recovered', id);
    return { ok: true };
  }

  @Delete('trash/:id')
  @Permission('kb.admin')
  async purge(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const [removed] = await this.db
      .delete(articles)
      .where(and(eq(articles.id, id), eq(articles.orgId, session.orgId), isNotNull(articles.deletedAt)))
      .returning({ title: articles.title });
    if (!removed) throw notFound();
    await this.record(session, requestId, 'kb.article.purged', id, { title: removed.title });
    return { ok: true };
  }

  private mayUse(session: CurrentSession, status: Status) {
    if (status === 'published' && !session.permissions.includes('kb.publish')) throw forbidden();
  }

  private async lock(tx: Tx, session: CurrentSession, id: string) {
    const [current] = await tx
      .select()
      .from(articles)
      .where(and(eq(articles.id, id), eq(articles.orgId, session.orgId), isNull(articles.deletedAt)))
      .for('update');
    if (!current) throw notFound();
    return current;
  }

  private async checkTerms(tx: Tx, orgId: string, input: ArticleInput) {
    for (const [id, kind] of [[input.categoryId, 'category'], [input.systemId, 'system']] as const) {
      if (!id) continue;
      const [term] = await tx.select({ id: terms.id }).from(terms).where(and(eq(terms.id, id), eq(terms.orgId, orgId), eq(terms.kind, kind)));
      if (!term) throw new BadRequestException({ error: `unknown_${kind}` });
    }
  }

  /** A save that fails for a reason nobody expected leaves a trace with the request id; refusals the person can fix do not. */
  private async failing<T>(session: CurrentSession, requestId: string, action: string, target: string, work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      if (!(error instanceof HttpException)) await this.record(session, requestId, action, target).catch(() => undefined);
      throw error;
    }
  }

  private record(session: CurrentSession, requestId: string, action: string, target: string, detail?: Record<string, unknown>) {
    return audit(this.db, { orgId: session.orgId, actor: session.email, action, target, detail, requestId });
  }
}

@Controller('api/knowledge/terms')
@RequiresModule(manifest.id)
class TermsController {
  constructor(@Inject(DB) private readonly db: Db) {}

  @Get()
  @Permission('kb.read')
  async list(@Session() session: CurrentSession): Promise<Term[]> {
    const [rows, uses] = await Promise.all([
      this.db
        .select({ id: terms.id, kind: terms.kind, name: terms.name, parentId: terms.parentId })
        .from(terms)
        .where(eq(terms.orgId, session.orgId))
        .orderBy(asc(sql`lower(${terms.name})`)),
      this.db
        .select({ categoryId: articles.categoryId, systemId: articles.systemId, count: sql<number>`count(*)::int` })
        .from(articles)
        .where(and(visible(session), ne(articles.status, 'template')))
        .groupBy(articles.categoryId, articles.systemId),
    ]);
    return rows.map((term) => ({
      ...term,
      articles: uses.filter((use) => (term.kind === 'category' ? use.categoryId : use.systemId) === term.id).reduce((sum, use) => sum + use.count, 0),
    }));
  }

  @Post()
  @Permission('kb.admin')
  async create(@Body(new Validate(termSchema)) input: TermInput, @Session() session: CurrentSession, @RequestId() requestId: string) {
    if (input.parentId) {
      const [parent] = await this.db.select().from(terms).where(and(eq(terms.id, input.parentId), eq(terms.orgId, session.orgId)));
      // Two levels: a category and its subcategories.
      if (input.kind !== 'category' || parent?.kind !== 'category' || parent.parentId) throw new BadRequestException({ error: 'invalid_parent' });
    }
    const [created] = await this.db.insert(terms).values({ ...input, orgId: session.orgId }).onConflictDoNothing().returning({ id: terms.id });
    if (!created) throw new ConflictException({ error: 'already_exists' });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'kb.term.created', target: input.name, requestId });
    return created;
  }

  @Put(':id')
  @Permission('kb.admin')
  async rename(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new Validate(termRenameSchema)) input: { name: string },
    @Session() session: CurrentSession,
    @RequestId() requestId: string,
  ) {
    const rows = await this.db.update(terms).set({ name: input.name }).where(and(eq(terms.id, id), eq(terms.orgId, session.orgId)))
      .returning({ id: terms.id })
      .catch((error: { cause?: { code?: string } }) => {
        if (error.cause?.code === '23505') throw new ConflictException({ error: 'already_exists' });
        throw error;
      });
    if (!rows.length) throw notFound();
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'kb.term.renamed', target: input.name, requestId });
    return { ok: true };
  }

  @Delete(':id')
  @Permission('kb.admin')
  async remove(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const [removed] = await this.db.delete(terms).where(and(eq(terms.id, id), eq(terms.orgId, session.orgId))).returning({ name: terms.name });
    if (!removed) throw notFound();
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'kb.term.deleted', target: removed.name, requestId });
    return { ok: true };
  }
}

@Controller('api/knowledge/files')
@RequiresModule(manifest.id)
class FilesController {
  constructor(@Inject(DB) private readonly db: Db) {}

  @Post()
  @Permission('kb.write')
  async upload(@Req() request: UploadRequest, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const part = await request.file();
    if (!part) throw new BadRequestException({ error: 'file_required' });
    const content = await part.toBuffer().catch((error: { statusCode?: number }) => {
      if (error.statusCode === 413) throw new PayloadTooLargeException({ error: 'file_too_large' });
      throw error;
    });
    const name = part.filename.replace(/[\p{Cc}\\/]/gu, '_').slice(-255);
    const reason = refusal(name, content);
    if (reason) throw new BadRequestException({ error: reason });
    const { used, quotaMb } = await this.quota(session.orgId);
    if (used + content.length > quotaMb * 1024 * 1024) throw new PayloadTooLargeException({ error: 'storage_quota_exceeded' });
    const stored = await storeFile(this.db, session.orgId, name, mimeFor(name), content, session.email);
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'kb.file.uploaded', target: stored.id, detail: { name }, requestId });
    return { fileId: stored.id, name, mime: stored.mime, size: stored.size };
  }

  /** What the company's files take and what it may take; an administrator can change the limit. */
  private async quota(orgId: string): Promise<Quota> {
    const [[used], [row]] = await Promise.all([
      this.db.select({ bytes: sql<number>`coalesce(sum(${files.size}), 0)::float8` }).from(files).where(eq(files.orgId, orgId)),
      this.db.select({ value: settings.value }).from(settings).where(and(eq(settings.orgId, orgId), eq(settings.key, 'kb.quotaMb'))),
    ]);
    const chosen = Number(row?.value);
    return { used: used?.bytes ?? 0, quotaMb: Number.isFinite(chosen) && chosen >= 1 ? chosen : DEFAULT_QUOTA_MB };
  }

  @Get('quota')
  @Permission('kb.write')
  quotaStatus(@Session() session: CurrentSession) {
    return this.quota(session.orgId);
  }

  @Put('quota')
  @Permission('kb.admin')
  async setQuota(@Body() input: { quotaMb?: unknown }, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const quotaMb = Number(input?.quotaMb);
    if (!Number.isInteger(quotaMb) || quotaMb < 1 || quotaMb > 1_000_000) throw new BadRequestException({ error: 'invalid_quota' });
    await this.db.insert(settings).values({ orgId: session.orgId, key: 'kb.quotaMb', value: quotaMb })
      .onConflictDoUpdate({ target: [settings.orgId, settings.key], set: { value: quotaMb, updatedAt: new Date() } });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'kb.quota.changed', target: 'kb.quotaMb', detail: { quotaMb }, requestId });
    return this.quota(session.orgId);
  }

  @Get()
  @Permission('kb.write')
  async library(@Session() session: CurrentSession, @Query() query: { q?: string; page?: string }): Promise<Library> {
    const search = text(query.q).toLowerCase();
    const page = Math.max(0, Number.parseInt(query.page ?? '', 10) || 0);
    const found = and(eq(files.orgId, session.orgId), search ? sql`position(${search} in lower(${files.name})) > 0` : undefined);
    const [count] = await this.db.select({ total: sql<number>`count(*)::int` }).from(files).where(found);
    const rows = await this.db
      .select({ id: files.id, name: files.name, mime: files.mime, size: files.size, uploadedBy: files.uploadedBy, uploadedAt: files.uploadedAt, inHistory })
      .from(files)
      .where(found)
      .orderBy(desc(files.uploadedAt), asc(files.id))
      .limit(LIBRARY_PAGE_SIZE)
      .offset(page * LIBRARY_PAGE_SIZE);
    const uses = rows.length
      ? await this.db
        .select({ fileId: articleFiles.fileId, id: articles.id, title: articles.title })
        .from(articleFiles)
        .innerJoin(articles, eq(articles.id, articleFiles.articleId))
        .where(inArray(articleFiles.fileId, rows.map((row) => row.id)))
      : [];
    return {
      total: count!.total,
      items: rows.map((row) => ({
        ...row,
        uploadedAt: row.uploadedAt.toISOString(),
        usedBy: uses.filter((use) => use.fileId === row.id).map(({ id, title }) => ({ id, title })),
      })),
    };
  }

  @Get(':id')
  @Permission('kb.read')
  async download(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession, @Res() reply: Reply) {
    const writes = session.permissions.includes('kb.write');
    const [file] = await this.db.select().from(files).where(and(
      eq(files.id, id),
      eq(files.orgId, session.orgId),
      // Readers get a file only through an article they can read.
      writes ? undefined : sql`exists (select 1 from ${articleFiles} join ${articles} on ${articles.id} = ${articleFiles.articleId}
        where ${articleFiles.fileId} = ${files.id} and ${visible(session)})`,
    ));
    if (!file) throw notFound();
    const shown = isImage(file.mime) || file.mime === 'application/pdf';
    reply
      .header('content-type', file.mime)
      .header('content-disposition', `${shown ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(file.name)}`)
      .header('cache-control', 'private, max-age=3600')
      .send(file.content);
  }

  @Delete(':id')
  @Permission('kb.admin')
  async remove(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const name = await this.db.transaction(async (tx) => {
      const [file] = await tx.select({ name: files.name }).from(files).where(and(eq(files.id, id), eq(files.orgId, session.orgId))).for('update');
      if (!file) throw notFound();
      const [use] = await tx.select({ id: articleFiles.articleId }).from(articleFiles).where(eq(articleFiles.fileId, id)).limit(1);
      const [old] = await tx.select({ id: files.id }).from(files).where(and(eq(files.id, id), inHistory));
      if (use || old) throw new ConflictException({ error: 'in_use' });
      await tx.delete(files).where(eq(files.id, id));
      return file.name;
    });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'kb.file.deleted', target: id, detail: { name }, requestId });
    return { ok: true };
  }
}

@Module({ controllers: [ArticlesController, TermsController, FilesController] })
export class KnowledgeBaseModule {}
