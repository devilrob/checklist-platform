import { BadRequestException, Body, Controller, Get, HttpCode, Inject, NotFoundException, Param, Post, Put } from '@nestjs/common';
import { audit, readSetting, writeSetting } from '@platform/core';
import { type CurrentSession, DB, Permission, RequestId, RequiresModule, Session, Validate } from '@platform/core/nest';
import type { Db } from '@platform/db';
import { and, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { coverageNoteItems } from './coverage-notes.js';
import { capabilities, exceptionPolicySchema, materialOf, QUICK_ACTIONS, type QuickAction, quickAction } from './exception-policy.js';
import { manifest } from './manifest.js';
import { MAX_NOTE_LENGTH, SETTINGS_KEY } from './model.js';
import { placeholderReason } from './note-quality.js';
import { coverageNotes } from './schema.js';
import { readSettings } from './store.js';

const PREVIOUS_KEY = 'inventory.exception-policy.previous';
const saveSchema = z.object({ entries: z.array(z.object({ key: z.string().min(1).max(600), note: z.string().trim().max(MAX_NOTE_LENGTH) })).min(1).max(5000) });

/** What happens with a device the scanner did not cover, by the way it was not covered, and the notes that answer for them. */
@Controller('api/inventory/vulnerabilities/exception-policy')
@RequiresModule(manifest.id)
export class ExceptionPolicyController {
  constructor(@Inject(DB) private readonly db: Db) {}

  @Get()
  @Permission('inventory.vulns.read')
  async read(@Session() session: CurrentSession) {
    const { policy, counts, check } = await coverageNoteItems(this.db, session.orgId);
    const hasPrevious = exceptionPolicySchema.safeParse(await readSetting(this.db, session.orgId, PREVIOUS_KEY)).success;
    return { policy, counts, check, capabilities: capabilities(), hasPrevious };
  }

  /** The new version of the rules goes up only when the change alters what a report says. */
  @Put()
  @Permission('inventory.manage')
  async change(@Body(new Validate(exceptionPolicySchema)) input: z.infer<typeof exceptionPolicySchema>, @Session() session: CurrentSession, @RequestId() requestId: string) {
    return this.store(session, requestId, input, 'inventory.exception_policy.changed');
  }

  @Post('quick/:action')
  @HttpCode(200)
  @Permission('inventory.manage')
  async quick(@Param('action') action: string, @Session() session: CurrentSession, @RequestId() requestId: string) {
    if (!QUICK_ACTIONS.includes(action as QuickAction)) throw new BadRequestException({ error: 'unknown_action' });
    const settings = await readSettings(this.db, session.orgId);
    return this.store(session, requestId, quickAction(settings.exceptionPolicy, action as QuickAction), `inventory.exception_policy.${action}`);
  }

  private async store(session: CurrentSession, requestId: string, next: z.infer<typeof exceptionPolicySchema>, action: string) {
    const settings = await readSettings(this.db, session.orgId);
    const before = settings.exceptionPolicy;
    const changed = materialOf(next) !== materialOf(before);
    const policy = { ...next, policyVersion: changed ? before.policyVersion + 1 : before.policyVersion };
    if (changed) await writeSetting(this.db, session.orgId, PREVIOUS_KEY, before);
    await writeSetting(this.db, session.orgId, SETTINGS_KEY, { ...settings, exceptionPolicy: policy });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action, detail: { from: before.policyVersion, to: policy.policyVersion }, requestId });
    return (await coverageNoteItems(this.db, session.orgId)).policy;
  }

  /** Puts back the rules as they were before the last change; doing it again undoes it. */
  @Post('restore-previous')
  @HttpCode(200)
  @Permission('inventory.manage')
  async restore(@Session() session: CurrentSession, @RequestId() requestId: string) {
    const previous = await readSetting<z.infer<typeof exceptionPolicySchema>>(this.db, session.orgId, PREVIOUS_KEY);
    const parsed = exceptionPolicySchema.safeParse(previous);
    if (!parsed.success) throw new NotFoundException({ error: 'nothing_to_restore' });
    return this.store(session, requestId, parsed.data, 'inventory.exception_policy.restored');
  }

  @Get('notes')
  @Permission('inventory.vulns.read')
  async notes(@Session() session: CurrentSession) {
    const { items, check } = await coverageNoteItems(this.db, session.orgId);
    return { items, check };
  }

  /** An empty note removes it. A note that says nothing is refused when the rules ask for one, and allowed otherwise. */
  @Put('notes')
  @Permission('inventory.notes.write')
  async save(@Body(new Validate(saveSchema)) input: z.infer<typeof saveSchema>, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const { items, policy } = await coverageNoteItems(this.db, session.orgId);
    const known = new Map(items.map((item) => [item.key, item]));
    for (const entry of input.entries) {
      const item = known.get(entry.key);
      if (!item) throw new BadRequestException({ error: 'unknown_note', key: entry.key });
      const required = policy.categories[item.category].requiredNotesMode === 'required';
      const reason = entry.note ? placeholderReason(entry.note) : null;
      if (reason && required && policy.placeholderValidation.enabled && policy.placeholderValidation.action === 'block_when_required') throw new BadRequestException({ error: 'note_not_meaningful', key: entry.key, reason });
    }
    const remove = input.entries.filter((entry) => !entry.note).map((entry) => entry.key);
    if (remove.length) await this.db.delete(coverageNotes).where(and(eq(coverageNotes.orgId, session.orgId), inArray(coverageNotes.key, remove)));
    const now = new Date();
    for (const entry of input.entries.filter((candidate) => candidate.note)) {
      await this.db.insert(coverageNotes).values({ orgId: session.orgId, key: entry.key, note: entry.note, updatedBy: session.email, updatedAt: now })
        .onConflictDoUpdate({ target: [coverageNotes.orgId, coverageNotes.key], set: { note: entry.note, updatedBy: session.email, updatedAt: now } });
    }
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'inventory.coverage_notes.saved', detail: { entries: input.entries.length }, requestId });
    return (await coverageNoteItems(this.db, session.orgId)).check;
  }
}
