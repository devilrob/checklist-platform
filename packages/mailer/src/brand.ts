import type { Letter, LetterPart } from '@platform/contracts';
import type { Mail } from './index.js';

export interface MailCompany { name: string; logo: { content: Buffer; type: string; width: number; height: number } | null }

const MAX_WIDTH = 220;
const MAX_HEIGHT = 46;
const CID = 'company-logo@platform';
const ACCENT: Record<Letter['tone'], string> = { ok: '#16a34a', attention: '#dc2626', plain: '#2563eb' };
const PILL: Record<Letter['tone'], string> = { ok: 'background:#dcfce7;color:#166534;', attention: 'background:#fee2e2;color:#991b1b;', plain: 'background:#dbeafe;color:#1e40af;' };

const escape = (text: string) => text.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`);
/** Plain words with their line breaks and their links. */
const words = (text: string) => escape(text).replace(/https?:\/\/[^\s<]+[^\s<.,;:)]/g, (url) => `<a href="${url}" style="color:#1d4ed8;">${url}</a>`).replace(/\r?\n/g, '<br>');

/** Where the logo goes in a layout: before the name, which is already written there and stays when there is no logo. */
const NAME = /<span data-company="">([\s\S]*?)<\/span>/;
/** The name of the company, given as it is, to be shown with its logo. */
export const companyMark = (name: string) => `<span data-company="">${escape(name)}</span>`;

const label = (text: string) => `<div style="font-size:12px;font-weight:bold;text-transform:uppercase;color:#334155;">${escape(text)}</div>`;
const row = (inside: string) => `<tr><td style="padding:8px 20px;font-size:14px;line-height:1.6;color:#0f172a;">${inside}</td></tr>`;

function part(entry: LetterPart): string {
  if ('facts' in entry) {
    const rows = entry.facts.map(([name, value], index) => {
      const line = index ? 'border-top:1px solid #e2e8f0;' : '';
      return `<tr><td style="padding:8px 12px;${line}width:34%;font-size:12px;font-weight:bold;text-transform:uppercase;color:#334155;vertical-align:top;">${escape(name)}</td><td style="padding:8px 12px;${line}font-size:14px;color:#0f172a;">${words(value)}</td></tr>`;
    });
    return row(`<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border:1px solid #e2e8f0;border-radius:6px;">${rows.join('')}</table>`);
  }
  const heading = entry.heading ? label(entry.heading) : '';
  if ('items' in entry) return row(`${heading}<ul style="margin:6px 0 0;padding-left:20px;">${entry.items.map((item) => `<li style="margin:0 0 4px;">${words(item)}</li>`).join('')}</ul>`);
  return row(`${heading}<div style="margin-top:${heading ? 6 : 0}px;">${words(entry.text)}</div>`);
}

/** The same frame the notices to everyone have: a coloured edge, whose it is, what it is, and its parts under it. */
const layout = (letter: Letter, company: string) => `<!doctype html>
<html><body style="margin:0;padding:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr><td align="center" style="padding:20px;">
<table role="presentation" width="640" cellspacing="0" cellpadding="0" border="0" style="max-width:640px;width:100%;background:#ffffff;border:1px solid #e2e8f0;border-top:6px solid ${ACCENT[letter.tone]};border-radius:8px;">
<tr><td style="padding:18px 20px 4px;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr><td style="font-size:18px;font-weight:bold;color:#0f172a;vertical-align:middle;">${companyMark(company)}</td>${letter.status ? `<td align="right" style="vertical-align:middle;"><span style="display:inline-block;padding:6px 12px;border-radius:16px;font-size:12px;font-weight:bold;${PILL[letter.tone]}">${escape(letter.status)}</span></td>` : ''}</tr></table></td></tr>
<tr><td style="padding:8px 20px;"><div style="font-size:22px;font-weight:bold;color:#0f172a;">${escape(letter.title)}</div></td></tr>
${letter.parts.map(part).join('\n')}
<tr><td style="height:12px;font-size:0;line-height:0;">&nbsp;</td></tr>
</table></td></tr></table></body></html>`;

/**
 * A message as it leaves: with the look every email of the platform has, unless it brings its own, and the logo of the company next
 * to its name. A layout with no place for them gets them on top. The logo travels inside the message, because the server is often
 * not reachable from where the mail is read and mail programs do not show pictures from outside until asked.
 */
export function dress({ letter, ...mail }: Mail & { letter?: Letter }, company: MailCompany): Mail {
  const html = mail.html ?? layout(letter ?? { title: mail.subject, tone: 'plain', parts: [{ text: mail.text }] }, company.name);
  const { logo } = company;
  if (!logo) return { ...mail, html };
  const scale = Math.min(MAX_WIDTH / logo.width, MAX_HEIGHT / logo.height, 1);
  const [width, height] = [Math.max(1, Math.round(logo.width * scale)), Math.max(1, Math.round(logo.height * scale))];
  // On white: a logo made for light backgrounds would be lost where the mail program turns the page dark. The name is beside it, so it needs no other words.
  const lockup = (name: string) => `<img src="cid:${CID}" width="${width}" height="${height}" alt="" style="border:0;width:${width}px;height:${height}px;vertical-align:middle;background:#ffffff;"><span style="font-family:Arial,Helvetica,sans-serif;font-size:18px;font-weight:bold;text-transform:none;letter-spacing:normal;color:#0f172a;vertical-align:middle;">&nbsp;&nbsp;${name}</span>`;
  const inline = [...(mail.inline ?? []), { cid: CID, filename: logo.type === 'image/png' ? 'logo.png' : 'logo.jpg', content: logo.content, contentType: logo.type }];
  if (NAME.test(html)) return { ...mail, html: html.replace(NAME, (_whole, name: string) => lockup(name)), inline };
  const header = `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr><td align="center" style="padding:16px 20px 0;"><table role="presentation" width="640" cellspacing="0" cellpadding="0" border="0" style="max-width:640px;width:100%;"><tr><td bgcolor="#ffffff" style="background:#ffffff;padding:12px 20px;">${lockup(escape(company.name))}</td></tr></table></td></tr></table>`;
  const body = /<body[^>]*>/i.exec(html);
  const at = body ? body.index + body[0].length : 0;
  return { ...mail, html: html.slice(0, at) + header + html.slice(at), inline };
}

/** An email as whoever receives it sees it, to be shown on a screen: there the logo has to be written in it. */
export function asSeen(html: string, company: MailCompany): string {
  const { logo } = company;
  const dressed = dress({ to: '', subject: '', text: '', html }, company).html ?? html;
  return logo ? dressed.replace(`cid:${CID}`, () => `data:${logo.type};base64,${logo.content.toString('base64')}`) : dressed;
}
