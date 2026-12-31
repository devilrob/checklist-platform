import { BadRequestException, Body, ConflictException, Controller, Get, HttpCode, Inject, PayloadTooLargeException, Post, Query, Req, Res } from '@nestjs/common';
import { audit, type SecretStore } from '@platform/core';
import { type CurrentSession, DB, JOBS, Permission, RequestId, RequiresModule, SECRETS, Session, Validate } from '@platform/core/nest';
import type { Db } from '@platform/db';
import type { Jobs } from '@platform/jobs';
import { and, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { askTechnical } from './ask-technical.js';
import { filterSchema } from './device-list.js';
import { exportSheet, exampleSheet, toCsv } from './device-sheets.js';
import { manifest } from './manifest.js';
import { nameOfKey } from './names.js';
import { normalizeName } from './normalize.js';
import { answersSchema } from './register.js';
import { MAX_FILE_BYTES, readTable, Refused } from './readers.js';
import { type Eyes, inputOf, namedIn, orTaken, RegisterWriter, type Saving, type Tx } from './register-writer.js';
import { devices, listValues, live, templates } from './schema.js';
import { byName, columnsFor, exportRow, headingOf, type Imported, type Judged, judgeRow, type Known, MAX_ROWS_AT_ONCE, MAX_SHEET_ROWS, personalColumns, type Preview, proposeNames, readHead, repeated, rowsFrom, type SheetRow, withoutFalseTag } from './sheet.js';
import { readAssets } from './sync.js';
import { otherNames, readTargets, zoneOf } from './store.js';
import { definitionOf } from './templates-api.js';
import { todayIn } from './warranty.js';

type UploadRequest = { file(): Promise<{ filename: string; toBuffer(): Promise<Buffer> } | undefined> };
type Reply = { header(name: string, value: string): Reply; send(content: Buffer): void };

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const language = z.enum(['en', 'es']);
const rowsSchema = z.array(z.object({ line: z.number().int().min(1), cells: z.record(z.string().max(100), z.string().max(5000)), answers: answersSchema })).min(1).max(MAX_ROWS_AT_ONCE);
const exportSchema = z.object({ filter: filterSchema, format: z.enum(['xlsx', 'csv']), people: z.boolean(), language });
const importSchema = z.object({ rows: rowsSchema, update: z.boolean() });

/** Devices that come from a sheet or from Location Logic, and the ones that leave as a sheet. */
@Controller('api/inventory/devices')
@RequiresModule(manifest.id)
export class ImportController extends RegisterWriter {
  constructor(@Inject(DB) db: Db, @Inject(JOBS) private readonly jobs: Jobs, @Inject(SECRETS) private readonly secrets: SecretStore) {
    super(db);
  }

  /** What the list shows, with the same filters. The people go only when asked for by who may see them, and that is written in the audit. */
  @Post('export')
  @HttpCode(200)
  @Permission('inventory.read')
  async export(@Body(new Validate(exportSchema)) input: z.infer<typeof exportSchema>, @Session() session: CurrentSession, @RequestId() requestId: string, @Res() reply: Reply) {
    const { found, eyes, graph, templates: kinds } = await this.find(session, input.filter);
    const people = input.people && eyes.sees;
    const personal = new Set(personalColumns(eyes.own));
    const rows = found.map(({ row }) => ({ device: inputOf(row), person: (row.personId && eyes.people.get(row.personId)) || null }));
    // A column that no device fills says nothing, except the ones needed to bring a sheet in.
    const filled = new Set(rows.flatMap(({ device }) => [...Object.keys(device.values), ...(device.dependsOn ? ['dependsOn'] : [])]));
    const columns = columnsFor(eyes.own).filter((column) => (people || !personal.has(column)) && (ALWAYS_IN_SHEET.has(column) || filled.has(column)));
    const heads = columns.map((column) => headingOf(column, input.language, eyes.own));
    const lines = rows.map(({ device, person }) => exportRow(device, kinds.get(device.template)?.name ?? '', person, columns, input.language, eyes.states, (id) => namedIn(graph, id)));
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'inventory.devices.exported', detail: { devices: lines.length, format: input.format, people }, requestId });
    this.send(reply, input.format === 'csv' ? toCsv(heads, lines) : await exportSheet(heads, lines), `devices-${new Date().toISOString().slice(0, 10)}.${input.format}`, input.format === 'csv' ? 'text/csv; charset=utf-8' : XLSX);
  }

  /** A sheet to fill in, with the kinds, places and words of this company to choose from. */
  @Get('import/example')
  @Permission('inventory.devices.write')
  async example(@Query('language') wanted: string, @Session() session: CurrentSession, @Res() reply: Reply) {
    const [kinds, places, eyes] = await Promise.all([
      this.db.select({ name: templates.name }).from(templates).where(and(eq(templates.orgId, session.orgId), eq(templates.archived, false))).orderBy(templates.name),
      this.db.select({ value: listValues.value }).from(listValues).where(and(eq(listValues.orgId, session.orgId), eq(listValues.list, 'place'))).orderBy(listValues.value),
      this.eyes(this.db, session),
    ]);
    const content = await exampleSheet({ language: wanted === 'es' ? 'es' : 'en', kinds: kinds.map((row) => row.name), places: places.map((row) => row.value), own: eyes.own, sees: eyes.sees, states: eyes.states });
    this.send(reply, content, 'devices-example.xlsx', XLSX);
  }

  private send(reply: Reply, content: Buffer, name: string, type: string) {
    reply.header('content-type', type).header('content-disposition', `attachment; filename="${name}"`).header('cache-control', 'no-store').send(content);
  }

  /** Reads a sheet and says what each row would do. Nothing of it is kept. */
  @Post('import/file')
  @HttpCode(200)
  @Permission('inventory.devices.write')
  async file(@Req() request: UploadRequest, @Session() session: CurrentSession): Promise<Preview> {
    const part = await request.file();
    if (!part) throw new BadRequestException({ error: 'file_required' });
    const content = await part.toBuffer().catch((error: { statusCode?: number }) => {
      if (error.statusCode === 413) throw new PayloadTooLargeException({ error: 'file_too_large' });
      throw error;
    });
    if (content.length > MAX_FILE_BYTES) throw new PayloadTooLargeException({ error: 'file_too_large' });
    try {
      return await this.preview(session, await readTable(content, part.filename));
    } catch (error) {
      if (error instanceof Refused) throw new BadRequestException({ error: error.code });
      throw error;
    }
  }

  /** Reads every asset of Location Logic, once and only to show it here. */
  @Post('import/location-logic')
  @HttpCode(200)
  @Permission('inventory.manage')
  async locationLogic(@Session() session: CurrentSession, @RequestId() requestId: string): Promise<Preview> {
    const read = await readAssets({ db: this.db, orgId: session.orgId, secrets: this.secrets });
    if ('reason' in read) throw new BadRequestException({ error: 'location_logic_failed', ...(read.reason === 'failed' ? {} : { reason: read.reason }) });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'inventory.locationlogic.read', detail: { devices: read.rows.length }, requestId });
    return this.preview(session, read.rows);
  }

  private async preview(session: CurrentSession, table: Record<string, string>[]): Promise<Preview> {
    if (table.length > MAX_SHEET_ROWS) throw new BadRequestException({ error: 'too_many_rows' });
    if (!table.length) throw new BadRequestException({ error: 'no_devices' });
    const eyes = await this.eyes(this.db, session);
    const { columns, ignored } = readHead([...new Set(table.flatMap((row) => Object.keys(row)))], eyes.own);
    if (![...columns.values()].some((column) => column === 'name' || column === 'tag')) throw new BadRequestException({ error: 'import_columns' });
    // Personal data that whoever brings the sheet may not see is not written either.
    const personal = new Set(eyes.sees ? [] : personalColumns(eyes.own));
    for (const [heading, column] of columns) if (personal.has(column)) { columns.delete(heading); ignored.push(heading); }
    const known = { ...await this.whatIsKnown(this.db, session, eyes), alike: (await this.everyone(this.db, session.orgId)).alike };
    const { rows, proposed } = proposeNames(rowsFrom(table, columns).map(withoutFalseTag), known);
    if (!rows.length) throw new BadRequestException({ error: 'no_devices' });
    return { ignored, rows: rows.map((row) => ({ ...judgeRow(row, known).judged, ...(proposed.has(row.line) ? { proposed: true as const } : {}) })) };
  }

  /** The same rows once corrected on the screen. */
  @Post('import/check')
  @HttpCode(200)
  @Permission('inventory.devices.write')
  async check(@Body(new Validate(z.object({ rows: rowsSchema }))) input: { rows: SheetRow[] }, @Session() session: CurrentSession): Promise<Judged[]> {
    const known = { ...await this.whatIsKnown(this.db, session, await this.eyes(this.db, session)), alike: (await this.everyone(this.db, session.orgId)).alike };
    return input.rows.map((row) => judgeRow(row, known).judged);
  }

  /** Brings the rows in, all of them or none. Bringing them again changes nothing. */
  @Post('import')
  @HttpCode(200)
  @Permission('inventory.devices.write')
  async bring(@Body(new Validate(importSchema)) input: z.infer<typeof importSchema>, @Session() session: CurrentSession, @RequestId() requestId: string): Promise<Imported> {
    const { orgId } = session;
    const brought = await orTaken(this.db.transaction(async (tx) => {
      const eyes = await this.eyes(tx, session);
      const known = await this.whatIsKnown(tx, session, eyes);
      const judged = input.rows.map((row) => judgeRow(row, known));
      const twice = repeated(judged.map(({ judged: row }) => row));
      const wrong = judged.filter(({ judged: row }) => row.action === 'fix' || twice.has(row.line)).map(({ judged: row }) => row.name || String(row.line));
      if (wrong.length) throw new BadRequestException({ error: 'import_rows_wrong', devices: wrong.slice(0, 20) });
      const fresh = judged.filter(({ judged: row }) => row.action === 'create').map(({ ready }) => ({ ...ready!.input, disposalLink: ready!.disposalLink }));
      const touched = fresh.length ? await this.register(tx, session, { devices: fresh }, requestId) : [];
      const named = ({ answers }: SheetRow) => answers?.find((entry) => entry.same)?.name;
      const changing = judged.filter(({ judged: row, id }) => (input.update && row.action === 'update') || (id && row.action !== 'create' && named(row)));
      let updated = 0;
      if (changing.length) {
        const rows = new Map((await tx.select().from(devices).where(and(live(orgId), inArray(devices.id, changing.map(({ id }) => id!)))).orderBy(devices.id).for('update')).map((row) => [row.id, row]));
        const list: Saving[] = [];
        const joined = new Set<string>();
        // Someone may have saved one of them since it was read: what the sheet does not say is taken from the device as it is now.
        const now: Known = { ...known, devices: new Map([...known.devices, ...[...rows.values()].map((row) => [row.key, { id: row.id, kept: inputOf(row) }] as const)]) };
        now.groups = byName(now.devices);
        for (const { judged: { line, cells, answers }, id } of changing) {
          const row = rows.get(id!);
          const again = judgeRow({ line, cells }, now);
          if (!row || again.id !== id || !again.ready) throw new ConflictException({ error: 'changed_since' });
          const { ready } = again;
          const other = named({ line, cells, answers });
          if (other && normalizeName(other) !== nameOfKey(row.key)) {
            await this.answer(tx, session, row, answers!);
            joined.add(row.id);
          }
          list.push({
            row, next: input.update ? await this.keep(tx, session, ready.input, inputOf(row), eyes, known.today) : inputOf(row), ...(input.update && ready.disposalLink ? { proof: { url: ready.disposalLink } } : {}),
            ...(joined.has(row.id) ? { called: { from: null, to: other! } } : {}),
          });
        }
        const done = await this.save(tx, session, list, undefined, requestId);
        updated = done.changed;
        // Two that became one are not taken back with the rest: they are separated in the record of the device.
        touched.push(...done.devices.filter((entry) => !joined.has(entry.id)));
      }
      await audit(tx, { orgId, actor: session.email, action: 'inventory.devices.imported', detail: { created: fresh.length, updated }, requestId });
      return { created: fresh.length, updated, same: judged.length - fresh.length - updated, undo: requestId, devices: touched };
    }));
    await askTechnical(this.jobs, orgId, requestId);
    return brought;
  }

  private async whatIsKnown(db: Pick<Tx, 'select'>, { orgId }: CurrentSession, eyes: Eyes): Promise<Known> {
    const [kinds, every, targets, zone, names] = await Promise.all([db.select().from(templates).where(eq(templates.orgId, orgId)), db.select().from(devices).where(eq(devices.orgId, orgId)), readTargets(db, orgId), zoneOf(db, orgId), otherNames(db, orgId)]);
    const rows = every.filter((row) => !row.deletedAt);
    const byKey = new Map(rows.map((row) => [row.key, { id: row.id, kept: inputOf(row) }]));
    return {
      templates: kinds.map((row) => ({ ...definitionOf(row), id: row.id, archived: row.archived })),
      names, devices: byKey, groups: byName(byKey),
      tags: new Map(rows.filter((row) => row.tag).map((row) => [row.tag.toLowerCase(), row.id])), gone: new Set(every.filter((row) => row.deletedAt).map((row) => row.id)), thrown: new Set(every.filter((row) => row.deletedAt && row.tag).map((row) => row.tag.toLowerCase())),
      people: [...eyes.people.values()], own: eyes.own, states: eyes.states, targets, ...(eyes.sees ? {} : { blind: true as const }), today: todayIn(zone),
    };
  }
}

const ALWAYS_IN_SHEET = new Set(['name', 'template', 'tag', 'serial', 'maker', 'model', 'place', 'state', 'category', 'owner', 'person', 'boughtOn', 'warranty', 'notice', 'ip', 'note']);
