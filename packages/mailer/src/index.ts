import type { SmtpSettings } from '@platform/contracts';
import { createTransport } from 'nodemailer';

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
}

/** What the mail server did with each address. */
export interface MailResult {
  accepted: string[];
  rejected: string[];
}

export async function sendMail(smtp: SmtpSettings, password: string | null, mail: Mail): Promise<MailResult> {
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
    const { accepted, rejected } = await transport.sendMail({ from: smtp.from, ...mail });
    const names = (list: unknown[]) => list.map((entry) => (typeof entry === 'string' ? entry : (entry as { address?: string }).address ?? ''));
    return { accepted: names(accepted), rejected: names(rejected) };
  } finally {
    transport.close();
  }
}
