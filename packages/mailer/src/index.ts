import type { SmtpSettings } from '@platform/contracts';
import { createTransport } from 'nodemailer';
import { alignSender, AttachmentPolicyError, decideAttachments, isSizeOrPolicyRejection } from './policy.js';

export * from './brand.js';
export * from './policy.js';

export interface Mail {
  to: string;
  subject: string;
  text: string;
  /** The same message with layout; `text` is what readers without it see. */
  html?: string;
  cc?: string;
  bcc?: string;
  replyTo?: string;
  /** Fixed by the sender so that a later message can answer it and mail programs keep them in one thread. */
  messageId?: string;
  inReplyTo?: string;
  references?: string[];
  attachments?: { filename: string; content: Buffer; contentType: string }[];
  /** Pictures the layout shows by their `cid`; not files to the person who reads it. */
  inline?: { cid: string; filename: string; content: Buffer; contentType: string }[];
}

/** What the mail server did with each address. */
export interface MailResult {
  accepted: string[];
  rejected: string[];
}

export async function sendMail(smtp: SmtpSettings, password: string | null, mail: Mail): Promise<MailResult> {
  const decision = decideAttachments((mail.attachments ?? []).map((file) => ({ filename: file.filename, bytes: file.content.length })));
  if (!decision.allowed) throw new AttachmentPolicyError('ATTACHMENT_LIMIT_EXCEEDED', decision, `The attachments cannot be sent: ${decision.reasons.join(', ')}`);
  const transport = createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.security === 'tls',
    requireTLS: smtp.security === 'starttls',
    ignoreTLS: smtp.security === 'none',
    auth: smtp.username ? { user: smtp.username, pass: password ?? '' } : undefined,
    connectionTimeout: 15_000,
    socketTimeout: 30_000,
  });
  try {
    const sender = alignSender(smtp.from, smtp.username, mail.replyTo);
    const { inline = [], attachments = [], ...rest } = mail;
    const all = [...attachments, ...inline.map((picture) => ({ ...picture, contentDisposition: 'inline' as const }))];
    const { accepted, rejected } = await transport.sendMail({ ...rest, ...sender, attachments: all }).catch((error: unknown) => {
      if (mail.attachments?.length && isSizeOrPolicyRejection(error)) throw new AttachmentPolicyError('SMTP_ATTACHMENT_REJECTED', decision, 'The mail server refused the message because of its size or its attachments');
      throw error;
    });
    const names = (list: unknown[]) => list.map((entry) => (typeof entry === 'string' ? entry : (entry as { address?: string }).address ?? ''));
    return { accepted: names(accepted), rejected: names(rejected) };
  } finally {
    transport.close();
  }
}
