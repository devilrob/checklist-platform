/** Turns a template and the typed values into the email. Text is escaped once, here, and nowhere else. */
import { CONTENT_VARIABLES, ENGLISH_STATUS, type FieldSpec, type IncidentType, SPECS, SYSTEM_VARIABLES, variablesOf } from './model.js';

const VARIABLE = /{{\s*([a-z_]+)\s*}}/g;

export function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
const multiline = (value: string) => escapeHtml(value).replace(/\r?\n/g, '<br>');

/** Layout from the person that wrote a notice stays, but nothing that runs. */
export function sanitizeHtml(value: string): string {
  return value
    .replace(/<\s*(script|style|iframe|object|embed|link|meta|form)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<\s*(script|style|iframe|object|embed|link|meta|form)[^>]*\/?>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s(href|src)\s*=\s*("\s*javascript:[^"]*"|'\s*javascript:[^']*'|javascript:[^\s>]+)/gi, '');
}

export function htmlToText(html: string): string {
  return html
    .replace(/<\s*(style|script)[^>]*>[\s\S]*?<\/\1>/gi, '')
    // A link keeps its address next to its words, or a text-only reader could not follow it.
    .replace(/<a\s[^>]*href\s*=\s*"(https?:[^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, (_whole, href: string, label: string) => {
      const words = label.replace(/<[^>]+>/g, '').trim();
      return words && words !== href ? `${words} (${href})` : href;
    })
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\/\s*(p|div|tr|h[1-6]|li)\s*>/gi, '\n')
    .replace(/<\/\s*t[dh]\s*>/gi, '  ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** The variables a template names, in the order they first appear. */
export function variablesIn(...sources: string[]): string[] {
  const found = new Set<string>();
  for (const source of sources) for (const match of source.matchAll(VARIABLE)) found.add(match[1]!);
  return [...found];
}

export interface TemplateRefusal {
  unknown: string[];
  missing: string[];
}
/** What is wrong with a template for its type: a name nobody fills in, or a variable it cannot do without. */
export function templateRefusal(type: IncidentType, subject: string, html: string): TemplateRefusal | null {
  const used = variablesIn(subject, html);
  const known = new Set(variablesOf(type));
  const unknown = used.filter((name) => !known.has(name));
  const missing = CONTENT_VARIABLES[type].filter((name) => !used.includes(name));
  return unknown.length || missing.length ? { unknown, missing } : null;
}

/** Wall-clock offset of a zone at an instant, in milliseconds. */
function offsetOf(instant: number, zone: string): number {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
    .formatToParts(new Date(instant)).filter((part) => part.type !== 'literal').map((part) => [part.type, Number(part.value)]));
  return Date.UTC(parts.year!, parts.month! - 1, parts.day!, parts.hour!, parts.minute!, parts.second!) - Math.floor(instant / 1000) * 1000;
}

/** A date typed as the company's wall clock (`2026-12-09T14:00`) or with its own offset, as an instant; null when it is neither. */
export function toInstant(value: string, zone: string): string | null {
  const text = value.trim();
  if (/(Z|[+-]\d{2}:?\d{2})$/.test(text)) {
    const parsed = Date.parse(text);
    return Number.isNaN(parsed) ? null : new Date(parsed).toISOString();
  }
  const match = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(?::(\d{2}))?$/.exec(text);
  if (!match) return null;
  const guess = Date.parse(`${match[1]}T${match[2]}:${match[3] ?? '00'}Z`);
  if (Number.isNaN(guess)) return null;
  const first = guess - offsetOf(guess, zone);
  const instant = new Date(guess - offsetOf(first, zone));
  // A wall-clock time that does not exist (the hour skipped when clocks go forward) would silently move: it is refused instead.
  const back = new Intl.DateTimeFormat('sv-SE', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).format(instant);
  return back === `${match[1]} ${match[2]}` ? instant.toISOString() : null;
}

/** An instant in the company's zone; text that is not an instant (imported from V7) is shown as it was typed. */
export function formatWhen(value: string, zone: string): string {
  const parsed = /(Z|[+-]\d{2}:?\d{2})$/.test(value.trim()) ? Date.parse(value) : Number.NaN;
  if (Number.isNaN(parsed)) return value;
  const instant = new Date(parsed);
  const wall = new Intl.DateTimeFormat('sv-SE', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).format(instant);
  // The short name of a zone is only an abbreviation in English (EST); other languages give an offset.
  const name = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'short' }).formatToParts(instant).find((part) => part.type === 'timeZoneName')?.value ?? zone;
  return `${wall} ${name}`;
}

export interface TimelineEntry {
  text: string;
  at: string;
  status: string | null;
}
export interface RenderInput {
  type: IncidentType;
  template: { subject: string; html: string };
  number: string;
  status: string;
  fields: Record<string, string>;
  zone: string;
  organization: string;
  serviceDeskContact: string;
  statusLink: string;
  /** Public updates, newest first. */
  timeline: TimelineEntry[];
  /** True for the email that announces an update. */
  announce: boolean;
}
export interface Rendered {
  subject: string;
  html: string;
  text: string;
}

const entryHtml = (entry: TimelineEntry, zone: string) =>
  `<tr><td style="padding:6px 10px;border-top:1px solid #e2e8f0;font-size:13px;color:#475569;white-space:nowrap;vertical-align:top;">${escapeHtml(formatWhen(entry.at, zone))}</td>`
  + `<td style="padding:6px 10px;border-top:1px solid #e2e8f0;font-size:13px;color:#0f172a;">${entry.status ? `<strong>${escapeHtml(ENGLISH_STATUS[entry.status] ?? entry.status)}</strong> · ` : ''}${multiline(entry.text)}</td></tr>`;

function valuesOf(input: RenderInput): Record<string, string> {
  const html: Record<string, string> = {};
  for (const spec of SPECS[input.type]) {
    const raw = input.fields[spec.key] ?? '';
    // Details typed as plain text keep their line breaks, as every other text does.
    html[spec.key] = spec.kind === 'html' && /<\/?[a-z][^>]*>/i.test(raw) ? sanitizeHtml(raw) : spec.kind === 'when' ? escapeHtml(formatWhen(raw, input.zone)) : multiline(raw);
  }
  const start = input.fields.starts_at ? formatWhen(input.fields.starts_at, input.zone) : '';
  const end = input.fields.ends_at ? formatWhen(input.fields.ends_at, input.zone) : '';
  const link = input.statusLink ? escapeHtml(input.statusLink) : '';
  const [latest] = input.timeline;
  return {
    ...html,
    number: escapeHtml(input.number),
    status: escapeHtml(ENGLISH_STATUS[input.status] ?? input.status),
    status_link: link,
    view_live_status: link ? `<a href="${link}" style="display:inline-block;background:#1d4ed8;color:#ffffff;text-decoration:none;padding:9px 16px;border-radius:6px;font-size:14px;">View live status</a>` : '',
    latest_update: input.announce && latest ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border:1px solid #e2e8f0;border-radius:6px;"><tr><td style="padding:10px 12px;font-size:12px;font-weight:bold;text-transform:uppercase;color:#334155;">Latest update</td></tr>${entryHtml(latest, input.zone)}</table>` : '',
    timeline: input.timeline.length > 1 || (!input.announce && input.timeline.length)
      ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border:1px solid #e2e8f0;border-radius:6px;"><tr><td colspan="2" style="padding:10px 12px;font-size:12px;font-weight:bold;text-transform:uppercase;color:#334155;">Timeline</td></tr>${input.timeline.map((entry) => entryHtml(entry, input.zone)).join('')}</table>`
      : '',
    maintenance_window: start && end ? escapeHtml(`${start} - ${end}`) : escapeHtml(start || end),
    service_desk_contact: multiline(input.serviceDeskContact),
    organization: escapeHtml(input.organization),
  };
}

const plain = (html: string) => htmlToText(html).replace(/\s*\n\s*/g, ' ').trim();

/** The email of a notice. A template without a place for the latest update or the live link gets them added, so an update is never lost. */
export function render(input: RenderInput): Rendered {
  const values = valuesOf(input);
  const fill = (source: string) => source.replace(VARIABLE, (whole, name: string) => (name in values ? values[name]! : whole));
  // What is added is already finished text: it goes in after the template is filled, so a `{{...}}` typed in an update stays as typed.
  const extra = ['latest_update', 'view_live_status'].filter((name) => values[name] && !variablesIn(input.template.html).includes(name)).map((name) => `<div style="padding:12px 20px;">${values[name]}</div>`).join('');
  let html = fill(input.template.html);
  if (extra) html = /<\/body>/i.test(html) ? html.replace(/<\/body>/i, () => `${extra}</body>`) : `${html}${extra}`;
  const subject = input.template.subject.replace(VARIABLE, (whole, name: string) => (name in values ? plain(values[name]!) : whole)).replace(/\s+/g, ' ').trim();
  return { subject, html, text: htmlToText(html) };
}

/** The values still missing for a kind of notice: one entry per field that must be typed. */
export function missingFields(type: IncidentType, fields: Record<string, string>): FieldSpec[] {
  return SPECS[type].filter((spec) => spec.required && !(fields[spec.key] ?? '').trim());
}

export const SYSTEM_NAMES: readonly string[] = SYSTEM_VARIABLES;
