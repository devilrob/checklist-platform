import {
  BadRequestException, Body, Controller, Delete, Get, HttpCode, Inject, Module, NotFoundException, Param, ParseUUIDPipe, PayloadTooLargeException, Post, Put, Query, Req, Res,
} from '@nestjs/common';
import { audit, writeSetting } from '@platform/core';
import { type CurrentSession, DB, Permission, RequestId, RequiresModule, Session, Validate } from '@platform/core/nest';
import type { Db } from '@platform/db';
import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { classify } from './classify.js';
import { safe } from './export.js';
import { traceOf } from './trace.js';
import { detectSource } from './source-detector.js';
import { summarize, suggestSophos } from './consolidate.js';
import { issuesOf } from './issues.js';
import { manifest } from './manifest.js';
import {
  type Asset, type AssetPage, DEFAULT_SETTINGS, type Gap, EXPECTED_COLUMNS, type Issue, type Kind, kindOf, KINDS, PAGE_SIZE, SETTINGS_KEY, type Settings, settingsSchema, SOURCES, type SnapshotInfo, type SourceKey,
  type SourceRecord, type ScannerAnswer, type SourceStatus, sourceParam,
} from './model.js';
import { MAX_FILE_BYTES, readTable, Refused } from './readers.js';
import { parseRows, requiredColumns } from './records.js';
import { readScanMonth } from './scan-month.js';
import { scannerStatus } from './scanner-status.js';
import { snapshots } from './schema.js';
import { currentSnapshots, infoOf, loadInventory, notRead, readConnector, readConnectorStatus, readSettings, withoutRecords } from './store.js';
import { ComplianceController } from './compliance-api.js';
import { RegisterSettingsController } from './register-settings-api.js';
import { ImportController } from './import-api.js';
import { PapersController } from './papers-api.js';
import { TemplatesController } from './templates-api.js';

import { InsightsController } from './insights-api.js';
import { NotesController } from './notes-api.js';
import { ConnectorsController, SyncAllController } from './connectors-api.js';
import { DevicesController } from './devices-api.js';
import { DuplicatesController } from './duplicates-api.js';
import { TrashController } from './trash-api.js';
import { VulnerabilitiesController } from './vulnerabilities-api.js';
import { ReportRunsController } from './report-runs-api.js';
import { ExceptionPolicyController } from './exception-policy-api.js';

export { manifest } from './manifest.js';
export { migrations } from './migrations.js';

interface UploadRequest {
  file(): Promise<{ filename: string; toBuffer(): Promise<Buffer> } | undefined>;
}

const DAY = 86_400_000;
const RESET_PARTS = ['classification', 'expectations', 'notes', 'vulnerabilities'] as const;
type ResetPart = (typeof RESET_PARTS)[number];
const resetSchema = z.object({ part: z.enum(RESET_PARTS) });
const classificationFile = z.object({ schema: z.literal(1), hostnamePatterns: settingsSchema.shape.hostnamePatterns, expectations: settingsSchema.shape.expectations, includeIntuneOnly: z.boolean(), includeDefenderOnly: z.boolean() });
const testSchema = z.object({ type: z.string().trim().max(100), os: z.string().trim().max(200), name: z.string().trim().max(200) });
const notFound = () => new NotFoundException({ error: 'not_found' });
const one = (value: string | undefined) => (value ?? '').trim();

@Controller('api/inventory')
@RequiresModule(manifest.id)
class InventoryController {
  constructor(@Inject(DB) private readonly db: Db) {}

  @Get('sources')
  @Permission('inventory.read')
  async sources(@Session() session: CurrentSession): Promise<SourceStatus[]> {
    const [current, settings, unread] = await Promise.all([currentSnapshots(this.db, session.orgId), readSettings(this.db, session.orgId), notRead(this.db, session.orgId)]);
    // Only the sources read by themselves say how the last read went.
    const automatic = new Map(await Promise.all(SOURCES.map(async (source) => [source, (await readConnector(this.db, session.orgId, source)).enabled ? await readConnectorStatus(this.db, session.orgId, source) : undefined] as const)));
    return SOURCES.filter((source) => source !== unread).map((source) => ({
      ...(automatic.get(source) !== undefined ? { automatic: automatic.get(source) } : {}),
      source, required: requiredColumns(source), current: current[source] ?? null,
      staleDays: settings.staleDays,
      stale: current[source] ? Date.now() - Date.parse(current[source]!.at) > settings.staleDays * DAY : false,
    }));
  }

  /** Greenbone is not a list of devices, so it answers apart from the sources: how its last read went and whether its scans are of the company's month, which goes with it. */
  @Get('scanner')
  @Permission('inventory.read')
  async scanner(@Session() session: CurrentSession): Promise<ScannerAnswer> {
    const now = new Date();
    const [scanner, { month, zone }] = await Promise.all([scannerStatus(this.db, session.orgId, now), readScanMonth(this.db, session.orgId, now)]);
    return { scanner, month, zone };
  }

  /** A file is read, checked and kept as the newest upload of its source, or refused with the reason. */
  /** Reads a file only far enough to say which source it looks like. Nothing is stored. */
  @Post('snapshots/detect')
  @HttpCode(200)
  @Permission('inventory.upload')
  async detect(@Req() request: UploadRequest, @Session() session: CurrentSession) {
    const part = await request.file();
    if (!part) throw new BadRequestException({ error: 'file_required' });
    const content = await part.toBuffer().catch((error: { statusCode?: number }) => {
      if (error.statusCode === 413) throw new PayloadTooLargeException({ error: 'file_too_large' });
      throw error;
    });
    if (content.length > MAX_FILE_BYTES) throw new PayloadTooLargeException({ error: 'file_too_large' });
    try {
      const rows = await readTable(content, part.filename);
      return detectSource(Object.keys(rows[0] ?? {}), part.filename, await notRead(this.db, session.orgId));
    } catch (error) {
      if (error instanceof Refused) throw new BadRequestException({ error: error.code });
      throw error;
    }
  }

  @Post('settings/reset')
  @HttpCode(200)
  @Permission('inventory.manage')
  async reset(@Body(new Validate(resetSchema)) input: { part: ResetPart }, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const settings = await readSettings(this.db, session.orgId);
    const next: Settings = { ...settings };
    if (input.part === 'classification') next.hostnamePatterns = DEFAULT_SETTINGS.hostnamePatterns;
    else if (input.part === 'expectations') next.expectations = DEFAULT_SETTINGS.expectations;
    else if (input.part === 'notes') next.notes = DEFAULT_SETTINGS.notes;
    else next.vulnerabilities = DEFAULT_SETTINGS.vulnerabilities;
    await writeSetting(this.db, session.orgId, SETTINGS_KEY, next);
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'inventory.settings.reset', detail: { part: input.part }, requestId });
    return next;
  }

  /** The rules for telling kinds of device apart and what each is expected to be in, as a file to keep or to move to another company. */
  @Get('settings/classification.json')
  @Permission('inventory.manage')
  async exportClassification(@Session() session: CurrentSession) {
    const { hostnamePatterns, expectations, includeIntuneOnly, includeDefenderOnly } = await readSettings(this.db, session.orgId);
    return { schema: 1, hostnamePatterns, expectations, includeIntuneOnly, includeDefenderOnly };
  }

  /** Replaces those rules with a file made by the export above. A file that does not fit changes nothing. */
  @Post('settings/classification/import')
  @HttpCode(200)
  @Permission('inventory.manage')
  async importClassification(@Body(new Validate(classificationFile)) input: z.infer<typeof classificationFile>, @Session() session: CurrentSession, @RequestId() requestId: string) {
    for (const pattern of Object.values(input.hostnamePatterns).flat()) {
      try {
        new RegExp(pattern);
      } catch {
        throw new BadRequestException({ error: 'invalid_pattern', pattern });
      }
    }
    const settings = await readSettings(this.db, session.orgId);
    const next: Settings = { ...settings, hostnamePatterns: input.hostnamePatterns, expectations: input.expectations, includeIntuneOnly: input.includeIntuneOnly, includeDefenderOnly: input.includeDefenderOnly };
    await writeSetting(this.db, session.orgId, SETTINGS_KEY, next);
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'inventory.classification.imported', requestId });
    return next;
  }

  /** How a device would be classified, and what would be expected of it, with the rules as saved. */
  @Post('settings/test-classification')
  @HttpCode(200)
  @Permission('inventory.read')
  async testClassification(@Body(new Validate(testSchema)) input: { type: string; os: string; name: string }, @Session() session: CurrentSession) {
    const settings = await readSettings(this.db, session.orgId);
    const found = classify(input, settings.hostnamePatterns);
    const alone = (await notRead(this.db, session.orgId)) !== null;
    const expected: Gap[] = [...(alone ? ['register' as const] : []), ...EXPECTED_COLUMNS.filter((column) => settings.expectations[found.matrixKey][column] && !(alone && column === 'locationLogic'))];
    return { ...found, expected };
  }

  @Post('snapshots')
  @Permission('inventory.upload')
  async upload(@Query('source') sourceText: string | undefined, @Req() request: UploadRequest, @Session() session: CurrentSession, @RequestId() requestId: string): Promise<SnapshotInfo> {
    const parsedSource = sourceParam.safeParse(sourceText);
    if (!parsedSource.success) throw new BadRequestException({ error: 'unknown_source' });
    const source = parsedSource.data;
    const part = await request.file();
    if (!part) throw new BadRequestException({ error: 'file_required' });
    const content = await part.toBuffer().catch((error: { statusCode?: number }) => {
      if (error.statusCode === 413) throw new PayloadTooLargeException({ error: 'file_too_large' });
      throw error;
    });
    if (content.length > MAX_FILE_BYTES) throw new PayloadTooLargeException({ error: 'file_too_large' });
    const fileName = part.filename.replace(/[\p{Cc}\\/]/gu, '_').slice(-255);
    let parsed;
    try {
      parsed = parseRows(source, await readTable(content, fileName));
    } catch (error) {
      if (error instanceof Refused) throw new BadRequestException({ error: error.code, ...(error.code === 'wrong_columns' ? { expected: requiredColumns(source) } : {}) });
      throw error;
    }
    const [row] = await this.db.insert(snapshots).values({
      orgId: session.orgId, source, fileName, uploadedBy: session.email, rowsRead: parsed.rowsRead, kept: parsed.named, dropped: parsed.dropped, repeated: parsed.repeated,
      warnings: parsed.warnings, records: parsed.records,
    }).returning(withoutRecords);
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'inventory.upload', target: row!.id, detail: { source, fileName, kept: parsed.named, dropped: parsed.dropped }, requestId });
    return infoOf(row!);
  }

  @Get('snapshots')
  @Permission('inventory.read')
  async history(@Session() session: CurrentSession): Promise<SnapshotInfo[]> {
    const rows = await this.db.select(withoutRecords).from(snapshots).where(eq(snapshots.orgId, session.orgId)).orderBy(desc(snapshots.createdAt)).limit(100);
    return rows.map(infoOf);
  }

  /** Takes back an upload made by mistake: the one before it becomes current again. */
  @Delete('snapshots/:id')
  @HttpCode(200)
  @Permission('inventory.upload')
  async remove(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const [gone] = await this.db.delete(snapshots).where(and(eq(snapshots.id, id), eq(snapshots.orgId, session.orgId))).returning({ source: snapshots.source, fileName: snapshots.fileName });
    if (!gone) throw notFound();
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'inventory.upload.removed', target: id, detail: gone, requestId });
    return { ok: true };
  }

  private async assets(session: CurrentSession): Promise<{ assets: Asset[]; alone: boolean; empty: SourceKey[]; records: { source: SourceKey; records: SourceRecord[] }[] }> {
    const loaded = await loadInventory(this.db, session.orgId);
    const { alone } = loaded;
    // Who has a registered device is for who may see people; what the systems say of the others answers as it always did.
    const blind = !session.permissions.includes('inventory.people.read');
    const hide = alone && blind;
    const assets = blind ? loaded.assets.map((asset) => (alone || asset.deviceId ? { ...asset, user: '' } : asset)) : loaded.assets;
    const records = hide ? loaded.records.map((entry) => ({ ...entry, records: entry.records.map((record) => ({ ...record, user: '' })) })) : loaded.records;
    const present = new Set(records.map((entry) => entry.source));
    return { assets, alone, empty: SOURCES.filter((source) => !present.has(source) && !(alone && source === 'locationLogic')), records };
  }

  /** The devices the screen's filters leave, all of them (not one page). */
  private async filtered(session: CurrentSession, q?: string, source?: string, missing?: string, issue?: string, kind?: string) {
    const { assets, empty, alone } = await this.assets(session);
    const needle = one(q).toLowerCase();
    const others = assets.filter((asset) => {
      if (needle && ![asset.name, asset.ip, asset.os, asset.user, asset.serial, asset.model].some((value) => value.toLowerCase().includes(needle))) return false;
      if (source && !(source === 'register' ? asset.deviceId : asset.presence[source as SourceKey])) return false;
      if (missing && !asset.missing.includes(missing as Gap)) return false;
      if (issue && !(issue === 'any' ? issuesOf(asset).length > 0 : issuesOf(asset).includes(issue as Issue))) return false;
      return true;
    });
    const byKind = Object.fromEntries(KINDS.map((name) => [name, others.filter((asset) => kindOf(asset) === name).length])) as Record<Kind, number>;
    return { assets, empty, alone, byKind, list: kind ? others.filter((asset) => kindOf(asset) === kind) : others };
  }

  /** Reading never reaches a provider and never writes: it only joins what was uploaded. */
  @Get('assets')
  @Permission('inventory.read')
  async list(
    @Session() session: CurrentSession,
    @Query('q') q?: string, @Query('source') source?: string, @Query('missing') missing?: string, @Query('issue') issue?: string, @Query('kind') kind?: string, @Query('page') pageText?: string,
  ): Promise<AssetPage> {
    const { assets, empty, alone, byKind, list } = await this.filtered(session, q, source, missing, issue, kind);
    const page = Math.max(1, Math.floor(Number(pageText)) || 1);
    return { items: suggestSophos(assets, list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)), total: list.length, page, pageSize: PAGE_SIZE, summary: summarize(assets), byKind, empty, alone };
  }

  /** The same filters as the screen, as a CSV. Text that could run as a formula is made plain text. */
  @Get('assets/export.csv')
  @Permission('inventory.read')
  async exportCsv(
    @Session() session: CurrentSession, @RequestId() requestId: string, @Res() reply: { header(name: string, value: string): typeof reply; send(body: string): void },
    @Query('q') q?: string, @Query('source') source?: string, @Query('missing') missing?: string, @Query('issue') issue?: string, @Query('kind') kind?: string,
  ) {
    const { list, alone } = await this.filtered(session, q, source, missing, issue, kind);
    const quote = (value: unknown) => `"${String(safe(value as string)).replaceAll('"', '""')}"`;
    const head = ['Name', 'Address', 'Operating system', 'Kind', 'Person', 'Model', 'Serial', 'Known by', 'Missing'];
    const lines = list.map((asset) => [asset.name, asset.ip, asset.os, asset.matrixKey, asset.user, asset.model, asset.serial, [...(alone && asset.deviceId ? ['register'] : []), ...Object.keys(asset.presence)].join(' '), asset.missing.join(' ')].map(quote).join(','));
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'inventory.export.csv', detail: { devices: list.length }, requestId });
    reply
      .header('content-type', 'text/csv; charset=utf-8')
      .header('content-disposition', `attachment; filename="inventory-${new Date().toISOString().slice(0, 10)}.csv"`)
      .header('cache-control', 'no-store')
      .send(`\uFEFF${[head.map(quote).join(','), ...lines].join('\r\n')}\r\n`);
  }

  @Get('assets/:key')
  @Permission('inventory.read')
  async detail(@Param('key') key: string, @Session() session: CurrentSession) {
    const { assets, records, alone } = await this.assets(session);
    const asset = assets.find((entry) => entry.key === key);
    if (!asset) throw notFound();
    return { asset: suggestSophos(assets, [asset])[0]!, issues: issuesOf(asset), trace: traceOf(asset, alone), records: records.flatMap(({ source, records: list }) => { const record = list.find((entry) => entry.name === key); return record ? [{ source, record }] : []; }) };
  }

  @Get('settings')
  @Permission('inventory.read')
  settings(@Session() session: CurrentSession): Promise<Settings> {
    return readSettings(this.db, session.orgId);
  }

  @Put('settings')
  @Permission('inventory.manage')
  async saveSettings(@Body(new Validate(settingsSchema)) input: Settings, @Session() session: CurrentSession, @RequestId() requestId: string) {
    // A pattern that is not a valid expression is refused here, not skipped silently later.
    for (const pattern of Object.values(input.hostnamePatterns).flat()) {
      try {
        new RegExp(pattern);
      } catch {
        throw new BadRequestException({ error: 'invalid_pattern', pattern });
      }
    }
    // The rules for uncovered devices change only through their own screen, which keeps their version.
    const saved = { ...input, exceptionPolicy: (await readSettings(this.db, session.orgId)).exceptionPolicy };
    await writeSetting(this.db, session.orgId, SETTINGS_KEY, saved);
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'inventory.settings.saved', requestId });
    return saved;
  }
}

@Module({ controllers: [InventoryController, ImportController, ComplianceController, RegisterSettingsController, DuplicatesController, TrashController, DevicesController, PapersController, TemplatesController, VulnerabilitiesController, InsightsController, NotesController, ConnectorsController, SyncAllController, ReportRunsController, ExceptionPolicyController] })
export class InventoryModule {}
