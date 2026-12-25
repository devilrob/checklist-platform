import type { Mail } from './index.js';

export interface CompanyLogo { name: string; content: Buffer; type: string }

const MAX_WIDTH = 220;
const MAX_HEIGHT = 64;
const CID = 'company-logo@platform';

/** The size a PNG or JPEG says it has. Other formats are not shown by every mail program, so they have none here. */
export function imageSize(content: Buffer): { width: number; height: number } | null {
  if (content.length > 24 && content.readUInt32BE(0) === 0x89504e47) return { width: content.readUInt32BE(16), height: content.readUInt32BE(20) };
  if (content.length < 4 || content.readUInt16BE(0) !== 0xffd8) return null;
  for (let at = 2; at + 9 < content.length && content[at] === 0xff;) {
    const marker = content[at + 1]!;
    // The frame header, whatever its variant; C4, C8 and CC are other things.
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { width: content.readUInt16BE(at + 7), height: content.readUInt16BE(at + 5) };
    at += 2 + content.readUInt16BE(at + 2);
  }
  return null;
}

const escape = (text: string) => text.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`);

/** Plain words as a letter: the same text, with its line breaks and its links. */
const letter = (text: string) => `<!doctype html><html><body style="margin:0;padding:0;background:#f1f5f9;">
<div style="max-width:640px;margin:0 auto;padding:16px;font-family:Segoe UI,Arial,sans-serif;font-size:15px;line-height:1.5;color:#0f172a;">
<div style="background:#ffffff;border:1px solid #e2e8f0;padding:20px;">${escape(text).replace(/https?:\/\/[^\s<]+[^\s<.,;:)]/g, (url) => `<a href="${url}">${url}</a>`).replace(/\r?\n/g, '<br>')}</div></div></body></html>`;

/**
 * The company's logo at the top of a message. It travels inside it, because the server is often not reachable from where the
 * mail is read and mail programs do not show pictures from outside until asked.
 */
export function withLogo(mail: Mail, logo: CompanyLogo | null): Mail {
  const size = logo && imageSize(logo.content);
  if (!logo || !size?.width || !size.height) return mail;
  const scale = Math.min(MAX_WIDTH / size.width, MAX_HEIGHT / size.height, 1);
  const [width, height] = [Math.max(1, Math.round(size.width * scale)), Math.max(1, Math.round(size.height * scale))];
  // On white: a logo made for light backgrounds would be lost where the mail program turns the page dark.
  const header = `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr><td align="center" style="padding:16px 16px 0;"><table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr><td bgcolor="#ffffff" style="background:#ffffff;padding:10px 16px;"><img src="cid:${CID}" width="${width}" height="${height}" alt="${escape(logo.name)}" style="display:block;border:0;width:${width}px;height:${height}px;"></td></tr></table></td></tr></table>`;
  const html = mail.html ?? letter(mail.text);
  const body = /<body[^>]*>/i.exec(html);
  const at = body ? body.index + body[0].length : 0;
  return {
    ...mail,
    html: html.slice(0, at) + header + html.slice(at),
    inline: [...(mail.inline ?? []), { cid: CID, filename: logo.type === 'image/png' ? 'logo.png' : 'logo.jpg', content: logo.content, contentType: logo.type }],
  };
}
