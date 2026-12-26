/**
 * Brings the V7 IT service notifications across: the templates, the notices with their updates, the email log and the
 * default recipients, from an extracted V7 backup or a copy of the application folder, which is only read. The public links
 * already sent keep working. Nothing is sent. The mail server settings are not brought: the platform has its own.
 */
import type { ImportReport, ModuleImport } from '@platform/core';
import { audit, writeSetting } from '@platform/core';
import { and, eq } from 'drizzle-orm';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { manifest } from './manifest.js';
import { type IncidentType, isLive, SETTINGS_KEY, SPECS, STATUSES, variablesOf } from './model.js';
import { DEFAULT_TEMPLATES } from './defaults.js';
import { dropDeadImages, sanitizeHtml } from './render.js';
import { emails, incidents, templates, updates } from './schema.js';
import { readSettings } from './store.js';

type Raw = Record<string, unknown>;

/** The same V7 value always becomes the same id in the same company, and another one in another company. */
function idFor(orgId: string, kind: string, value: string): string {
  const hex = createHash('sha256').update(`notifications:${orgId}:${kind}:${value}`).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

const stored = (value: unknown) => String(value ?? '').trim();
const json = (value: unknown): Raw => {
  try {
    const parsed: unknown = JSON.parse(stored(value));
    return parsed && typeof parsed === 'object' ? (parsed as Raw) : {};
  } catch {
    return {};
  }
};
const addresses = (value: unknown): string[] => [...new Set(stored(value).split(/[,;\s]+/).filter((entry) => z.email().safeParse(entry).success))];

/** V7 keeps UTC times as `YYYY-MM-DD HH:MM:SS`. */
function parseTime(value: unknown): Date | null {
  const raw = stored(value);
  if (!raw) return null;
  const date = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(raw) ? raw : `${raw.replace(' ', 'T')}Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Older records hold text escaped for HTML: it is turned back once, so it is escaped once again when shown. */
const unescape = (value: string) => value.replaceAll(String.fromCharCode(0x200b), '').replace(/<br\s*\/?>/gi, '\n').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&');
const looksEscaped = (value: string) => /&(lt|gt|amp|quot|#0?39);|<br\s*\/?>/i.test(value);

/** V7's variable names and the ones they became. A name with no equivalent is dropped. */
const RENAMED: Record<string, string> = {
  incident_number: 'number', reference_number: 'number', reference_change_number: 'number', change_number: 'number', maintenance_id: 'number',
  status_label: 'status', current_status: 'status', services_impacted: 'services', users_impacted: 'users', outage_start: 'started_at', reported_start: 'started_at',
  maintenance_start: 'starts_at', maintenance_end: 'ends_at', message_body: 'description', planned_work: 'description', incident_description_html: 'description',
  service_desk_contact_details: 'service_desk_contact', view_live_status_button: 'view_live_status', notification_title: 'title', detected_data_types: 'detected_data',
  policy_secure_method: 'secure_method', email_details_html: 'details', email_details: 'details',
};

function mapTemplate(type: IncidentType, source: string): { text: string; dropped: string[] } {
  const known = new Set(variablesOf(type));
  const dropped = new Set<string>();
  const out = source.replace(/{{\s*([a-z_]+)\s*}}/g, (_whole, name: string) => {
    const mapped = RENAMED[name] === 'description' && type === 'general' ? 'body' : (RENAMED[name] ?? name);
    if (known.has(mapped)) return `{{${mapped}}}`;
    dropped.add(name);
    return '';
  });
  return { text: out.replace(/<!--\s*ITSN:[^>]*-->/g, ''), dropped: [...dropped] };
}

const TYPE_OF: Record<string, IncidentType> = { OUTAGE: 'outage', MAINTENANCE: 'maintenance', GENERAL: 'general', DLP: 'dlp' };
const typeOf = (value: unknown): IncidentType => TYPE_OF[stored(value).toUpperCase()] ?? 'general';

function statusOf(type: IncidentType, value: unknown): string {
  const key = stored(value).toLowerCase().replace(/[\s-]+/g, '_');
  if (STATUSES[type].includes(key)) return key;
  if (type === 'maintenance' && key === 'closed') return 'completed';
  if (type === 'outage' && ['on_going', 'ongoing'].includes(key)) return 'investigating';
  return STATUSES[type][0]!;
}

/** What V7's placeholders held, under the names this module uses. */
function fieldsOf(type: IncidentType, placeholders: Raw, decode: boolean): Record<string, string> {
  const pick = (...names: string[]) => {
    for (const name of names) {
      const value = stored(placeholders[name]);
      if (value) return decode && looksEscaped(value) ? unescape(value) : value;
    }
    return '';
  };
  const wanted: Record<string, string> = {
    services: pick('services_impacted'), users: pick('users_impacted'), priority: pick('priority'), started_at: pick('reported_start', 'outage_start', 'started_at'),
    starts_at: pick('maintenance_start', 'window_start'), ends_at: pick('maintenance_end', 'window_end'),
    description: pick('message_body', 'incident_description', 'planned_work', 'maintenance_description'), workaround: pick('workaround'),
    title: pick('notification_title', 'services_impacted'), body: pick('message_body', 'incident_description'),
    sender_email: pick('sender_email'), email_subject: pick('email_subject'), detected_data: pick('detected_data_types'), secure_method: pick('secure_method', 'policy_secure_method'),
    details: pick('email_details_html', 'email_details'),
  };
  return Object.fromEntries(SPECS[type].flatMap((spec) => (wanted[spec.key] ? [[spec.key, spec.kind === 'html' ? sanitizeHtml(wanted[spec.key]!) : wanted[spec.key]!.slice(0, spec.max)]] : [])));
}

function openDatabase(folder: string): DatabaseSync {
  const path = [join(folder, 'it-service-notifications', 'database.db'), join(folder, 'database.db')].find((candidate) => existsSync(candidate));
  if (!path) throw new Error(`No V7 notifications database in ${folder}. --from must be an extracted V7 backup or a copy of the V7 application folder.`);
  return new DatabaseSync(path, { readOnly: true });
}

const rows = (database: DatabaseSync, query: string): Raw[] => {
  try {
    return database.prepare(query).all() as Raw[];
  } catch {
    // An older database may not have the table at all.
    return [];
  }
};

export const v7Import: ModuleImport = {
  moduleId: manifest.id,
  async run({ db, orgId, folder, apply, requestId }) {
    const database = openDatabase(folder);
    let source: { templates: Raw[]; settings: Raw[]; notices: Raw[]; updates: Raw[]; emails: Raw[]; audit: Raw[] };
    try {
      source = {
        templates: rows(database, 'select * from templates order by id'),
        settings: rows(database, 'select to_emails, cc_emails, bcc_emails, reply_to, public_base_url from smtp_settings where id = 1'),
        notices: rows(database, 'select * from notifications order by id'),
        updates: rows(database, 'select * from notification_updates order by id'),
        emails: rows(database, 'select * from notification_email_log order by id'),
        audit: rows(database, 'select id from notification_audit_logs'),
      };
    } finally {
      database.close();
    }

    const counts: Record<string, number> = {
      'templates found': source.templates.length, 'templates to import': 0, 'notices found': source.notices.length, 'notices to import': 0, 'notices already here': 0,
      'notices skipped (number already used)': 0, 'updates to import': 0, 'emails to import': 0, 'public links kept': 0, 'template variables dropped': 0,
    };
    const notes: string[] = [];

    // ---- Templates ----
    const hereTemplates = await db.select().from(templates).where(eq(templates.orgId, orgId));
    const templateIds = new Map<number, string>();
    for (const row of source.templates) {
      const type = typeOf(row.type);
      const id = idFor(orgId, 'template', String(row.id));
      templateIds.set(Number(row.id), id);
      if (hereTemplates.some((entry) => entry.id === id)) continue;
      const subject = mapTemplate(type, stored(row.subject));
      const html = mapTemplate(type, stored(row.html));
      counts['templates to import']! += 1;
      counts['template variables dropped']! += subject.dropped.length + html.dropped.length;
      if (!apply) continue;
      const wantsDefault = Number(row.is_default) === 1;
      if (wantsDefault) {
        // The company's own default replaces the plain one that was created for it, but never another that somebody chose.
        const seeded = hereTemplates.find((entry) => entry.type === type && entry.isDefault && entry.version === 1 && entry.name === DEFAULT_TEMPLATES[type].name);
        if (seeded) await db.update(templates).set({ isDefault: false }).where(eq(templates.id, seeded.id));
      }
      const taken = hereTemplates.some((entry) => entry.type === type && entry.isDefault && !(wantsDefault && entry.version === 1 && entry.name === DEFAULT_TEMPLATES[type].name));
      await db.insert(templates).values({
        id, orgId, name: stored(row.name).slice(0, 120) || 'Imported template', type, subject: subject.text.replace(/\s+/g, ' ').trim() || DEFAULT_TEMPLATES[type].subject,
        html: dropDeadImages(sanitizeHtml(html.text)) || DEFAULT_TEMPLATES[type].html, isDefault: wantsDefault && !taken,
      }).onConflictDoNothing();
    }

    // ---- Default recipients and public address: only where nothing was set here ----
    const [config] = source.settings;
    if (config) {
      const current = await readSettings(db, orgId);
      const next = {
        ...current,
        to: current.to.length ? current.to : addresses(config.to_emails), cc: current.cc.length ? current.cc : addresses(config.cc_emails),
        bcc: current.bcc.length ? current.bcc : addresses(config.bcc_emails),
        replyTo: current.replyTo || (addresses(config.reply_to)[0] ?? ''),
        publicBaseUrl: current.publicBaseUrl || (/^https?:\/\//.test(stored(config.public_base_url)) ? stored(config.public_base_url).replace(/\/+$/, '') : ''),
      };
      if (apply) await writeSetting(db, orgId, SETTINGS_KEY, next);
    }

    // ---- Notices, with their updates and email log ----
    const present = new Set((await db.select({ number: incidents.number }).from(incidents).where(eq(incidents.orgId, orgId))).map((entry) => entry.number.toLowerCase()));
    for (const notice of source.notices) {
      const number = stored(notice.incident_number);
      if (!number) continue;
      const id = idFor(orgId, 'incident', number);
      const [already] = await db.select({ id: incidents.id }).from(incidents).where(and(eq(incidents.id, id), eq(incidents.orgId, orgId)));
      if (already) {
        counts['notices already here']! += 1;
        continue;
      }
      if (present.has(number.toLowerCase())) {
        counts['notices skipped (number already used)']! += 1;
        continue;
      }
      present.add(number.toLowerCase());
      const payload = json(notice.payload_json);
      const snapshot = (payload.template_snapshot && typeof payload.template_snapshot === 'object' ? payload.template_snapshot : {}) as Raw;
      const own = source.templates.find((entry) => Number(entry.id) === Number(notice.template_id));
      const type = typeOf(payload.template_type ?? snapshot.type ?? own?.type);
      const decode = payload.placeholders_format !== 'text';
      const placeholders = (payload.placeholders && typeof payload.placeholders === 'object' ? payload.placeholders : {}) as Raw;
      const recipients = (payload.recipients && typeof payload.recipients === 'object' ? payload.recipients : {}) as Raw;
      const subject = mapTemplate(type, stored(snapshot.subject ?? own?.subject ?? DEFAULT_TEMPLATES[type].subject));
      const html = mapTemplate(type, stored(snapshot.html ?? own?.html ?? DEFAULT_TEMPLATES[type].html));
      const token = stored(notice.public_token);
      const keepsLink = isLive(type) && /^[0-9a-f]{48}$/.test(token);
      const noticeUpdates = source.updates.filter((entry) => Number(entry.notification_id) === Number(notice.id));
      const noticeEmails = source.emails.filter((entry) => Number(entry.notification_id) === Number(notice.id));
      const author = stored(noticeUpdates[0]?.author_name) || 'Imported from V7';
      const createdAt = parseTime(notice.sent_at) ?? parseTime(notice.created_at) ?? new Date();
      const archivedAt = parseTime(notice.archived_at);
      counts['notices to import']! += 1;
      counts['updates to import']! += noticeUpdates.length;
      counts['emails to import']! += noticeEmails.length;
      if (keepsLink) counts['public links kept']! += 1;
      if (!apply) continue;
      const fields = fieldsOf(type, placeholders, decode);
      await db.transaction(async (tx) => {
        await tx.insert(incidents).values({
          id, orgId, number, type, status: statusOf(type, notice.status), fields, toList: addresses(recipients.to ?? payload.to), ccList: addresses(recipients.cc ?? payload.cc), bccList: addresses(recipients.bcc ?? payload.bcc),
          templateId: templateIds.get(Number(notice.template_id)) ?? null, templateName: stored(snapshot.name ?? own?.name) || 'Imported template',
          templateSubject: subject.text.replace(/\s+/g, ' ').trim() || DEFAULT_TEMPLATES[type].subject, templateHtml: sanitizeHtml(html.text) || DEFAULT_TEMPLATES[type].html,
          publicToken: keepsLink ? token : null, linkRevokedAt: parseTime(notice.public_link_revoked_at), archivedAt, archivedBy: archivedAt ? stored(notice.archived_by) || 'imported' : null,
          archiveReason: archivedAt ? 'Archived in the earlier version' : null, createdBy: 'imported', createdByName: author, requestHash: 'imported', imported: true,
          searchText: [number, ...Object.values(fields), author].join(' ').toLowerCase().slice(0, 20_000), createdAt, updatedAt: parseTime(notice.updated_at) ?? createdAt,
        });
        for (const entry of noticeUpdates) {
          const note = stored(entry.note);
          const internal = stored(entry.visibility) === 'internal';
          const kind = stored(entry.update_type) === 'initial' ? 'initial' : internal ? 'internal' : stored(entry.update_type) === 'status_change' ? 'status' : 'progress';
          await tx.insert(updates).values({
            id: idFor(orgId, 'update', `${number}:${String(entry.id)}`), incidentId: id, orgId, kind, visibility: internal ? 'internal' : 'public',
            text: (decode && looksEscaped(note) ? unescape(note) : note) || '-', status: internal ? null : statusOf(type, entry.status_snapshot ?? notice.status),
            authorName: stored(entry.author_name) || 'Imported from V7', authorEmail: stored(entry.author_email) || 'imported', createdAt: parseTime(entry.created_at) ?? createdAt,
          });
        }
        for (const entry of noticeEmails) {
          const kind = ['initial', 'update', 'resend'].includes(stored(entry.email_type)) ? (stored(entry.email_type) as 'initial' | 'update' | 'resend') : stored(entry.email_kind) === 'initial' ? 'initial' : 'update';
          const ok = Number(entry.success) !== 0;
          await tx.insert(emails).values({
            id: idFor(orgId, 'email', `${number}:${String(entry.id)}`), orgId, incidentId: id, kind, toList: addresses(entry.recipients_to ?? entry.recipients), ccList: addresses(entry.recipients_cc), bccList: addresses(entry.recipients_bcc),
            subject: stored(entry.subject), messageId: stored(entry.message_id) || `<imported-${String(entry.id)}@notifications.invalid>`, status: ok ? 'sent' : 'failed', error: ok ? null : stored(entry.error_message).slice(0, 300) || 'Failed in the earlier version',
            dueAt: parseTime(entry.sent_at) ?? createdAt, sentAt: ok ? (parseTime(entry.sent_at) ?? createdAt) : null, createdBy: 'imported', createdAt: parseTime(entry.created_at) ?? createdAt,
          });
        }
      });
    }
    if (counts['template variables dropped']!) notes.push('Some templates used variables that no longer exist: they were removed from the text. Check each imported template before using it.');
    if (counts['notices skipped (number already used)']!) notes.push('Notices whose number already exists here were left out.');
    if (source.audit.length) notes.push(`${source.audit.length} audit rows of the earlier version are not brought across: they stay in the V7 backup.`);
    notes.push('The mail server settings and passwords are not imported: set them under Mail. Links already sent keep working once the public address points to this server.');
    if (apply) await audit(db, { orgId, actor: 'system', action: 'notifications.import', detail: counts, requestId: requestId ?? 'import' });
    return { applied: apply, counts, notes } satisfies ImportReport;
  },
};
