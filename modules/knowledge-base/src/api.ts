import { Body, Controller, Delete, Get, Inject, Module, NotFoundException, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { audit } from '@platform/core';
import { type CurrentSession, DB, Permission, RequestId, RequiresModule, Session, Validate } from '@platform/core/nest';
import type { Db } from '@platform/db';
import { and, desc, eq, sql } from 'drizzle-orm';
import { type ArticleInput, articleSchema } from './article.js';
import { manifest } from './manifest.js';
import { articles } from './schema.js';

export { manifest } from './manifest.js';
export { migrations } from './migrations.js';

const columns = { id: articles.id, title: articles.title, body: articles.body, updatedAt: articles.updatedAt, updatedBy: articles.updatedBy };

@Controller('api/knowledge')
@RequiresModule(manifest.id)
class ArticlesController {
  constructor(@Inject(DB) private readonly db: Db) {}

  @Get()
  @Permission('kb.read')
  list(@Session() session: CurrentSession, @Query('q') query?: string) {
    const search = typeof query === 'string' ? query.trim().slice(0, 200) : '';
    const matches = search
      ? sql`to_tsvector('simple', ${articles.title} || ' ' || ${articles.body}) @@ websearch_to_tsquery('simple', ${search})`
      : undefined;
    return this.db.select(columns).from(articles).where(and(eq(articles.orgId, session.orgId), matches)).orderBy(desc(articles.updatedAt)).limit(100);
  }

  @Post()
  @Permission('kb.write')
  async create(@Body(new Validate(articleSchema)) input: ArticleInput, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const [created] = await this.db.insert(articles).values({ ...input, orgId: session.orgId, updatedBy: session.email }).returning(columns);
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'kb.article.created', target: created!.id, requestId });
    return created;
  }

  @Put(':id')
  @Permission('kb.write')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new Validate(articleSchema)) input: ArticleInput,
    @Session() session: CurrentSession,
    @RequestId() requestId: string,
  ) {
    const [updated] = await this.db
      .update(articles)
      .set({ ...input, updatedBy: session.email, updatedAt: new Date() })
      .where(and(eq(articles.id, id), eq(articles.orgId, session.orgId)))
      .returning(columns);
    if (!updated) throw new NotFoundException({ error: 'not_found' });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'kb.article.updated', target: id, requestId });
    return updated;
  }

  @Delete(':id')
  @Permission('kb.write')
  async remove(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const [removed] = await this.db.delete(articles).where(and(eq(articles.id, id), eq(articles.orgId, session.orgId))).returning(columns);
    if (!removed) throw new NotFoundException({ error: 'not_found' });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'kb.article.deleted', target: id, detail: { title: removed.title }, requestId });
    return { ok: true };
  }
}

@Module({ controllers: [ArticlesController] })
export class KnowledgeBaseModule {}
