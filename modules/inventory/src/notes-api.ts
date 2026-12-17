import { BadRequestException, Body, Controller, Get, HttpCode, Inject, Post, Query } from '@nestjs/common';
import { audit } from '@platform/core';
import { type CurrentSession, DB, Permission, RequestId, RequiresModule, Session, Validate } from '@platform/core/nest';
import type { Db } from '@platform/db';
import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { manifest } from './manifest.js';
import { MAX_NOTE_LENGTH, NOTE_STATUSES, type NotesAnswer } from './model.js';
import { placeholderReason } from './note-quality.js';
import { missingRequired, noteItems, resolvedNotes } from './notes.js';
import { noteRevisions, notes } from './schema.js';
import { loadAssets, loadNotes, readSettings } from './store.js';

const saveSchema = z.object({
  entries: z.array(z.object({ key: z.string().min(1).max(600), status: z.enum(NOTE_STATUSES), note: z.string().trim().min(1).max(MAX_NOTE_LENGTH) })).min(1).max(5000),
});

@Controller('api/inventory/notes')
@RequiresModule(manifest.id)
export class NotesController {
  constructor(@Inject(DB) private readonly db: Db) {}

  private async current(orgId: string) {
    const [settings, assets, saved] = await Promise.all([readSettings(this.db, orgId), loadAssets(this.db, orgId), loadNotes(this.db, orgId)]);
    return { settings, saved, items: noteItems(assets, saved, settings.notes) };
  }

  @Get()
  @Permission('inventory.read')
  async list(@Session() session: CurrentSession): Promise<NotesAnswer> {
    const { settings, saved, items } = await this.current(session.orgId);
    const missing = missingRequired(items).length;
    return {
      items: items.map(({ asset, ...item }) => ({ ...item, assetKey: asset.key, device: asset.name, subClass: asset.subClass, os: asset.os, ip: asset.ip })),
      resolved: resolvedNotes(saved.values(), items),
      missingRequired: missing,
      blocksReport: settings.notes.requireBeforeReport && missing > 0,
    };
  }

  /**
   * Anyone who keeps the inventory may say why something is missing; only someone who may approve turns it
   * into an approved exception. Changing an approved note sends it back to review.
   */
  @Post()
  @HttpCode(200)
  @Permission('inventory.notes.write')
  async save(@Body(new Validate(saveSchema)) input: z.infer<typeof saveSchema>, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const orgId = session.orgId;
    const { saved, items } = await this.current(orgId);
    const known = new Map(items.map((item) => [item.key, item]));
    const approves = session.permissions.includes('inventory.notes.approve');
    // A note that says nothing is refused, unless it is one already kept sent back as it was.
    for (const entry of input.entries) {
      // A key nobody can write to is reported as unknown below, not as a bad note.
      const reason = !known.has(entry.key) && !saved.has(entry.key) ? null : saved.get(entry.key)?.note === entry.note ? null : placeholderReason(entry.note, entry.status);
      if (reason) throw new BadRequestException({ error: 'note_not_meaningful', reason, key: entry.key });
    }
    const awaitingApproval: string[] = [];
    const unknown: string[] = [];
    let changed = 0;
    await this.db.transaction(async (tx) => {
      for (const entry of input.entries) {
        const item = known.get(entry.key);
        const before = saved.get(entry.key);
        // Only a gap that exists now, or a note already kept, can be written to.
        if (!item && !before) { unknown.push(entry.key); continue; }
        let status = entry.status;
        if (status === 'Approved Exception' && !approves) {
          // Sending an approval back unchanged keeps it, and its approver.
          if (before?.status === 'Approved Exception' && before.note === entry.note) continue;
          status = 'Needs Review';
          awaitingApproval.push(entry.key);
        }
        const now = new Date();
        const values = {
          assetKey: item?.asset.key ?? before!.assetKey, device: item?.asset.name ?? before!.device, problem: item?.problem ?? before!.problem,
          status, note: entry.note, updatedBy: session.email, updatedAt: now,
        };
        const [row] = await tx.select().from(notes).where(and(eq(notes.orgId, orgId), eq(notes.noteKey, entry.key))).for('update');
        if (row && (row.status !== status || row.note !== entry.note)) {
          const [last] = await tx.select({ revision: noteRevisions.revision }).from(noteRevisions).where(and(eq(noteRevisions.orgId, orgId), eq(noteRevisions.noteKey, entry.key))).orderBy(desc(noteRevisions.revision)).limit(1);
          await tx.insert(noteRevisions).values({ orgId, noteKey: entry.key, revision: (last?.revision ?? 0) + 1, status: row.status, note: row.note, updatedBy: row.updatedBy, updatedAt: row.updatedAt, supersededAt: now });
        }
        await tx.insert(notes).values({ orgId, noteKey: entry.key, ...values }).onConflictDoUpdate({ target: [notes.orgId, notes.noteKey], set: values });
        changed += 1;
      }
    });
    await audit(this.db, { orgId, actor: session.email, action: 'inventory.notes.saved', detail: { changed, awaitingApproval: awaitingApproval.length }, requestId });
    return { changed, awaitingApproval, unknown };
  }

  @Get('history')
  @Permission('inventory.read')
  async history(@Query('key') key: string | undefined, @Session() session: CurrentSession) {
    if (!key) throw new BadRequestException({ error: 'key_required' });
    const rows = await this.db.select().from(noteRevisions).where(and(eq(noteRevisions.orgId, session.orgId), eq(noteRevisions.noteKey, key))).orderBy(desc(noteRevisions.revision));
    return rows.map((row) => ({ revision: row.revision, status: row.status, note: row.note, updatedBy: row.updatedBy, updatedAt: row.updatedAt.toISOString(), supersededAt: row.supersededAt.toISOString() }));
  }
}
