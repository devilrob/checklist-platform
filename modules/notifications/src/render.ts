/** Turns a template and the typed values into the email. Text is escaped once, here, and nowhere else. */
import { companyMark } from '@platform/mailer/brand';
import { CONTENT_VARIABLES, ENGLISH_STATUS, FINISHED, type FieldSpec, type IncidentType, SPECS, SYSTEM_VARIABLES, variablesOf } from './model.js';

/** A whole tag; a `>` inside a quoted value does not end it. */
const TAG = /<[a-z!/](?:"[^"]*"|'[^']*'|[^'">])*>/gi;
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

const DEAD_IMAGE = /<img\b(?![^>]*\ssrc\s*=\s*["']?(?:https?:|data:|cid:))[^>]*>/gi;
/**
 * Takes out the pictures no mail program could show: without an address, or with one that only means something inside a server.
 * The first that was a logo, as V7 wrote it, leaves its place to the logo and the name of the company.
 */
export function dropDeadImages(html: string): string {
  let placed = false;
  return html.replace(DEAD_IMAGE, (image) => {
    if (placed || !/\ssrc\s*=\s*(?:""|''|["']?[^"'\s>]*logo)/i.test(image)) return '';
    placed = true;
    return '{{organization}}';
  });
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
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#(\d{2,5});/g, (_whole, code: string) => String.fromCharCode(Number(code))).replace(/&amp;/g, '&')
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

/** As the reports of the platform write a moment, with its zone: a notice is read from anywhere. */
const clock = (zone: string) => new Intl.DateTimeFormat('en-US', { timeZone: zone, year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
const plainSpaces = (text: string) => text.replace(/[\u2009\u202f\u00a0]/g, ' ').replace(/ \u2013 /g, ' - ');

/** An instant in the company's zone; text that is not an instant (imported from V7) is shown as it was typed. */
export function formatWhen(value: string, zone: string): string {
  const parsed = /(Z|[+-]\d{2}:?\d{2})$/.test(value.trim()) ? Date.parse(value) : Number.NaN;
  if (Number.isNaN(parsed)) return value;
  return plainSpaces(clock(zone).format(new Date(parsed)));
}

/** From one moment to another; the day is said once when both are on the same one. */
function formatWindow(start: string, end: string, zone: string): string {
  const [from, to] = [Date.parse(start), Date.parse(end)];
  // When the clocks change in between, each end is written whole: together they would share one zone, and even one hour.
  if (!/Z$/.test(start) || !/Z$/.test(end) || !(from <= to) || offsetOf(from, zone) !== offsetOf(to, zone)) return [start, end].filter(Boolean).map((value) => formatWhen(value, zone)).join(' - ');
  // The zone is said once too.
  return plainSpaces(clock(zone).formatRange(new Date(from), new Date(to))).replace(/ (\S+) - (.+ \1)$/, ' - $2');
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

/** What is new, first and apart: green once it is over. */
function latestHtml(entry: TimelineEntry, type: IncidentType, status: string, zone: string): string {
  const [edge, back] = FINISHED[type].includes(status) ? ['#15803d', '#f0fdf4'] : ['#1d4ed8', '#eff6ff'];
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:${back};border-left:4px solid ${edge};"><tr><td style="padding:12px 14px;font-family:Arial,Helvetica,sans-serif;"><div style="font-size:12px;font-weight:bold;text-transform:uppercase;color:${edge};">Latest update: ${escapeHtml(ENGLISH_STATUS[status] ?? status)}</div>`
    + `<div style="margin-top:6px;font-size:16px;line-height:1.5;color:#0f172a;">${multiline(entry.text)}</div><div style="margin-top:6px;font-size:12px;color:#475569;">${escapeHtml(formatWhen(entry.at, zone))}</div></td></tr></table>`;
}

function valuesOf(input: RenderInput): Record<string, string> {
  const html: Record<string, string> = {};
  for (const spec of SPECS[input.type]) {
    const raw = input.fields[spec.key] ?? '';
    // Details typed as plain text keep their line breaks, as every other text does.
    html[spec.key] = spec.kind === 'html' && /<\/?[a-z][^>]*>/i.test(raw) ? sanitizeHtml(raw) : spec.kind === 'when' ? escapeHtml(formatWhen(raw, input.zone)) : multiline(raw);
  }
  // Nobody has to get round something that is over.
  if (FINISHED[input.type].includes(input.status)) html.workaround = '';
  const link = input.statusLink ? escapeHtml(input.statusLink) : '';
  const [latest] = input.timeline;
  // The one announced is already on top.
  const said = input.announce ? input.timeline.slice(1) : input.timeline;
  return {
    ...html,
    number: escapeHtml(input.number),
    status: escapeHtml(ENGLISH_STATUS[input.status] ?? input.status),
    status_link: link,
    view_live_status: link ? `<a href="${link}" style="display:inline-block;background:#1d4ed8;color:#ffffff;text-decoration:none;padding:9px 16px;border-radius:6px;font-size:14px;">View live status</a>` : '',
    latest_update: input.announce && latest ? latestHtml(latest, input.type, input.status, input.zone) : '',
    timeline: said.length
      ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border:1px solid #e2e8f0;border-radius:6px;"><tr><td colspan="2" style="padding:10px 12px;font-size:12px;font-weight:bold;text-transform:uppercase;color:#334155;">${input.announce ? 'What was said before' : 'What has been said'}</td></tr>${said.map((entry) => entryHtml(entry, input.zone)).join('')}</table>`
      : '',
    maintenance_window: escapeHtml(formatWindow(input.fields.starts_at ?? '', input.fields.ends_at ?? '', input.zone)),
    service_desk_contact: multiline(input.serviceDeskContact),
    organization: escapeHtml(input.organization),
  };
}

const plain = (html: string) => htmlToText(html).replace(/\s*\n\s*/g, ' ').trim();

/** Longer than this, the words of a row say something by themselves and stay. */
const LABEL_LENGTH = 60;

/** Takes out each row of a template that only names data nobody typed: a title with nothing under it says nothing. */
function dropEmptyRows(html: string, values: Record<string, string>): string {
  return html.replace(/<tr\b[^>]*>(?:(?!<tr\b)[\s\S])*?<\/tr\s*>/gi, (row) => {
    const names = variablesIn(row);
    // A picture says something by itself.
    if (!names.length || names.some((name) => values[name] !== '') || /<img\b/i.test(row)) return row;
    return plain(row.replace(VARIABLE, '')).length <= LABEL_LENGTH ? '' : row;
  });
}

/** The email of a notice. A template without a place for the latest update or the live link gets them added, so an update is never lost. */
export function render(input: RenderInput): Rendered {
  const values = valuesOf(input);
  const typed = new Set(SPECS[input.type].map((spec) => spec.key));
  const used = variablesIn(input.template.html);
  // What nobody typed is a dash where its place cannot go, such as one of several boxes in a row.
  const source = dropEmptyRows(dropDeadImages(input.template.html), values);
  const opening = Math.max(0, source.search(/<body\b/i));
  const tags = [...source.matchAll(TAG)].map((tag) => [tag.index, tag.index + tag[0].length] as const);
  let marked = false;
  let html = source.replace(VARIABLE, (whole, name: string, at: number) => {
    // The first place of the company, unless it is inside a tag, carries its logo too; the others only name it.
    if (name === 'organization' && !marked && at >= opening && !tags.some(([from, to]) => from < at && at < to)) {
      marked = true;
      return companyMark(input.organization);
    }
    return name in values ? values[name] || (typed.has(name) ? '&mdash;' : '') : whole;
  });
  // What is added is already finished text: it goes in after the template is filled, so a `{{...}}` typed in an update stays as typed.
  if (values.view_live_status && !used.includes('view_live_status')) {
    const link = `<div style="padding:12px 20px;">${values.view_live_status}</div>`;
    html = /<\/body>/i.test(html) ? html.replace(/<\/body>/i, () => `${link}</body>`) : `${html}${link}`;
  }
  // What is new goes before everything: at the end, whoever opens the email reads first what is no longer true.
  if (values.latest_update && !used.includes('latest_update')) {
    const news = `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr><td align="center" style="padding:16px 20px 0;"><table role="presentation" width="640" cellspacing="0" cellpadding="0" border="0" style="max-width:640px;width:100%;"><tr><td>${values.latest_update}</td></tr></table></td></tr></table>`;
    const body = /<body[^>]*>/i.exec(html);
    const at = body ? body.index + body[0].length : 0;
    html = html.slice(0, at) + news + html.slice(at);
  }
  const subject = input.template.subject.replace(VARIABLE, (whole, name: string) => (name in values ? plain(values[name]!) : whole)).replace(/\s+/g, ' ').trim();
  return { subject, html, text: htmlToText(html) };
}

/** The values still missing for a kind of notice: one entry per field that must be typed. */
export function missingFields(type: IncidentType, fields: Record<string, string>): FieldSpec[] {
  return SPECS[type].filter((spec) => spec.required && !(fields[spec.key] ?? '').trim());
}

export const SYSTEM_NAMES: readonly string[] = SYSTEM_VARIABLES;
