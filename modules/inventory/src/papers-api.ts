import { createHash } from 'node:crypto';
import { BadRequestException, Body, ConflictException, Controller, Delete, ForbiddenException, Get, Inject, NotFoundException, Param, ParseUUIDPipe, PayloadTooLargeException, Post, Put, Req, Res } from '@nestjs/common';
import { audit, mimeFor, readSetting, refusal, writeSetting } from '@platform/core';
import { type CurrentSession, DB, Permission, RequestId, RequiresModule, Session, Validate } from '@platform/core/nest';
import type { Db } from '@platform/db';
import { and, eq, notExists, sql } from 'drizzle-orm';
import { z } from 'zod';
import { dropUnusedFiles } from './compliance-store.js';
import { manifest } from './manifest.js';
import { type Attached, DEFAULT_QUOTA_MB, type PaperInput, paperSchema, type Quota, QUOTA_KEY } from './papers.js';
import { deviceEvents, deviceFiles, devicePapers, devices } from './schema.js';

type UploadRequest = { file(): Promise<{ filename: string; toBuffer(): Promise<Buffer> } | undefined> };
type Reply = { header(name: string, value: string): Reply; send(content: Buffer): void };
type Tx = Pick<Db, 'select' | 'insert' | 'update' | 'delete' | 'execute'>;

const notFound = () => new NotFoundException({ error: 'not_found' });
const quotaSchema = z.object({ quotaMb: z.number().int().min(1).max(1_000_000) });

/** The papers of a device: files kept here, addresses of others, and where its credentials are kept. */
@Controller('api/inventory')
@RequiresModule(manifest.id)
export class PapersController {
  constructor(@Inject(DB) private readonly db: Db) {}

  /** Keeps a file. It belongs to a device once a paper names it; one that none does is deleted the day after. */
  @Post('files')
  @Permission('inventory.devices.write')
  async upload(@Req() request: UploadRequest, @Session() session: CurrentSession, @RequestId() requestId: string): Promise<Attached> {
    const { orgId, email } = session;
    const part = await request.file();
    if (!part) throw new BadRequestException({ error: 'file_required' });
    const content = await part.toBuffer().catch((error: { statusCode?: number }) => {
      if (error.statusCode === 413) throw new PayloadTooLargeException({ error: 'paper_too_large' });
      throw error;
    });
    const name = part.filename.replace(/[\p{Cc}\\/]/gu, '_').slice(-255);
    const reason = refusal(name, content);
    if (reason) throw new BadRequestException({ error: reason });
    await dropUnusedFiles(this.db, orgId);
    const sha256 = createHash('sha256').update(content).digest('hex');
    return this.db.transaction(async (tx) => {
      // Two at once would each see room for itself alone.
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`inventory-files:${orgId}`}))`);
      const [there] = await tx.select({ id: deviceFiles.id }).from(deviceFiles).where(and(eq(deviceFiles.orgId, orgId), eq(deviceFiles.sha256, sha256)));
      const { used, quotaMb } = await this.quota(session, tx);
      // What is already kept takes no more room.
      if (!there && used + content.length > quotaMb * 1024 * 1024) throw new PayloadTooLargeException({ error: 'storage_quota_exceeded' });
      // The same content is kept once; asking for it again gives it another day to be used.
      const [kept] = await tx.insert(deviceFiles).values({ orgId, sha256, size: content.length, content, uploadedBy: email })
        .onConflictDoUpdate({ target: [deviceFiles.orgId, deviceFiles.sha256], set: { uploadedAt: new Date() } }).returning({ id: deviceFiles.id });
      await audit(tx, { orgId, actor: email, action: 'inventory.file.uploaded', target: kept!.id, detail: { size: content.length }, requestId });
      return { fileId: kept!.id, name, size: content.length };
    });
  }

  private unused() {
    return notExists(this.db.select({ one: sql`1` }).from(devicePapers).where(eq(devicePapers.fileId, deviceFiles.id)));
  }

  @Get('files/quota')
  @Permission('inventory.devices.write')
  readQuota(@Session() session: CurrentSession): Promise<Quota> {
    return this.quota(session, this.db);
  }

  private async quota(session: CurrentSession, db: Pick<Db, 'select'>): Promise<Quota> {
    const [[used], chosen] = await Promise.all([
      db.select({ bytes: sql<number>`coalesce(sum(${deviceFiles.size}), 0)::float8` }).from(deviceFiles).where(eq(deviceFiles.orgId, session.orgId)),
      readSetting<number>(db, session.orgId, QUOTA_KEY),
    ]);
    return { used: used?.bytes ?? 0, quotaMb: chosen ?? DEFAULT_QUOTA_MB };
  }

  @Put('files/quota')
  @Permission('inventory.manage')
  async setQuota(@Body(new Validate(quotaSchema)) input: { quotaMb: number }, @Session() session: CurrentSession, @RequestId() requestId: string): Promise<Quota> {
    await writeSetting(this.db, session.orgId, QUOTA_KEY, input.quotaMb);
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'inventory.quota.changed', target: QUOTA_KEY, detail: input, requestId });
    return this.quota(session, this.db);
  }

  @Post('devices/:id/papers')
  @Permission('inventory.devices.write')
  async add(@Param('id', ParseUUIDPipe) id: string, @Body(new Validate(paperSchema)) input: PaperInput, @Session() session: CurrentSession, @RequestId() requestId: string): Promise<{ id: string }> {
    const { orgId, email } = session;
    if (input.kind === 'credential') this.mustSeeCredentials(session);
    return this.db.transaction(async (tx) => {
      await this.device(tx, orgId, id);
      const fileId = 'fileId' in input ? input.fileId : null;
      if (fileId) await heldFile(tx, orgId, fileId);
      const [made] = await tx.insert(devicePapers).values({ orgId, deviceId: id, kind: input.kind, name: input.name, url: 'url' in input ? input.url : null, fileId, createdBy: email }).returning({ id: devicePapers.id });
      await this.told(tx, session, id, { field: input.kind, from: null, to: input.name }, requestId);
      return { id: made!.id };
    });
  }

  @Delete('devices/:id/papers/:paper')
  @Permission('inventory.devices.write')
  async remove(@Param('id', ParseUUIDPipe) id: string, @Param('paper', ParseUUIDPipe) paperId: string, @Session() session: CurrentSession, @RequestId() requestId: string): Promise<{ ok: true }> {
    const { orgId } = session;
    await this.db.transaction(async (tx) => {
      await this.device(tx, orgId, id);
      const [paper] = await tx.select().from(devicePapers).where(and(eq(devicePapers.id, paperId), eq(devicePapers.deviceId, id), eq(devicePapers.orgId, orgId)));
      // Whoever may not see a credential is not told that it exists by trying.
      if (!paper || (paper.kind === 'credential' && !session.permissions.includes('inventory.credentials.read'))) throw notFound();
      if (paper.kind === 'disposal') throw new ConflictException({ error: 'proof_stays' });
      await tx.delete(devicePapers).where(eq(devicePapers.id, paperId));
      if (paper.fileId) await tx.delete(deviceFiles).where(and(eq(deviceFiles.id, paper.fileId), eq(deviceFiles.orgId, orgId), this.unused()));
      await this.told(tx, session, id, { field: paper.kind, from: paper.name, to: null }, requestId);
    });
    return { ok: true };
  }

  /** Always as a download: nothing a person attached opens inside the application. */
  @Get('devices/:id/papers/:paper/file')
  @Permission('inventory.read')
  async download(@Param('id', ParseUUIDPipe) id: string, @Param('paper', ParseUUIDPipe) paperId: string, @Session() session: CurrentSession, @Res() reply: Reply) {
    const [found] = await this.db.select({ name: devicePapers.name, content: deviceFiles.content }).from(devicePapers).innerJoin(deviceFiles, eq(deviceFiles.id, devicePapers.fileId))
      .where(and(eq(devicePapers.id, paperId), eq(devicePapers.deviceId, id), eq(devicePapers.orgId, session.orgId), eq(deviceFiles.orgId, session.orgId)));
    if (!found) throw notFound();
    reply
      .header('content-type', mimeFor(found.name))
      .header('content-disposition', `attachment; filename*=UTF-8''${encodeURIComponent(found.name)}`)
      .header('cache-control', 'private, no-store')
      .send(found.content);
  }

  private mustSeeCredentials(session: CurrentSession): void {
    if (!session.permissions.includes('inventory.credentials.read')) throw new ForbiddenException({ error: 'credentials_hidden' });
  }

  private async device(tx: Tx, orgId: string, id: string): Promise<void> {
    const [row] = await tx.select({ id: devices.id }).from(devices).where(and(eq(devices.id, id), eq(devices.orgId, orgId))).for('update');
    if (!row) throw notFound();
  }

  /** In the history of the device, by its name and never by its address. The version stays: what someone else is editing is not this. */
  private async told(tx: Tx, session: CurrentSession, id: string, change: { field: 'document' | 'credential'; from: string | null; to: string | null }, requestId: string): Promise<void> {
    const { orgId, email } = session;
    await tx.update(devices).set({ updatedBy: email, updatedAt: new Date() }).where(and(eq(devices.id, id), eq(devices.orgId, orgId)));
    await tx.insert(deviceEvents).values({ orgId, deviceId: id, actor: email, action: 'edited', changes: [change], requestId });
    await audit(tx, { orgId, actor: email, action: `inventory.${change.field}.${change.to === null ? 'removed' : 'added'}`, target: id, requestId });
  }
}

/** A file of this company, held until the save ends so that the cleaning does not take it meanwhile. */
export async function heldFile(tx: Pick<Db, 'select'>, orgId: string, fileId: string): Promise<void> {
  const [file] = await tx.select({ id: deviceFiles.id }).from(deviceFiles).where(and(eq(deviceFiles.id, fileId), eq(deviceFiles.orgId, orgId))).for('share');
  if (!file) throw new BadRequestException({ error: 'file_gone' });
}
