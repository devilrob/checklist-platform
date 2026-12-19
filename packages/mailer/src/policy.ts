/** One rule for every message the platform sends: what the mail server will take, decided before it is asked. */
export const ATTACHMENT_BUDGET_BYTES = 25 * 1024 * 1024;
/** Base64 makes a file about a third bigger, and the message itself and its headers add a little. */
const MIME_FACTOR = 1.37;
const MIME_OVERHEAD = 256 * 1024;

export interface AttachmentInfo { filename: string; bytes: number }

export interface AttachmentDecision {
  allowed: boolean;
  reasons: ('empty_attachment' | 'attachment_too_large' | 'total_too_large')[];
  /** The size the message will have on the wire. */
  estimatedBytes: number;
  files: { filename: string; bytes: number; problem: 'empty' | 'too_large' | null }[];
}

export const estimateMimeBytes = (fileBytes: number): number => Math.ceil(fileBytes * MIME_FACTOR) + MIME_OVERHEAD;

export function decideAttachments(files: AttachmentInfo[], budget = ATTACHMENT_BUDGET_BYTES): AttachmentDecision {
  const total = files.reduce((sum, file) => sum + file.bytes, 0);
  const estimatedBytes = files.length ? estimateMimeBytes(total) : 0;
  const detail = files.map((file) => ({
    ...file,
    problem: file.bytes <= 0 ? ('empty' as const) : estimateMimeBytes(file.bytes) > budget ? ('too_large' as const) : null,
  }));
  const reasons: AttachmentDecision['reasons'] = [];
  if (detail.some((file) => file.problem === 'empty')) reasons.push('empty_attachment');
  if (detail.some((file) => file.problem === 'too_large')) reasons.push('attachment_too_large');
  if (estimatedBytes > budget) reasons.push('total_too_large');
  return { allowed: reasons.length === 0, reasons, estimatedBytes, files: detail };
}

/** The message was not sent because of its attachments. `code` is what a screen or a log can show. */
export class AttachmentPolicyError extends Error {
  constructor(readonly code: 'ATTACHMENT_LIMIT_EXCEEDED' | 'SMTP_ATTACHMENT_REJECTED', readonly decision: AttachmentDecision | null, message: string) {
    super(message);
  }
}

/** Whether the server refused the message for what it carries (its size, or a policy on attachments) rather than for who it is for. */
export function isSizeOrPolicyRejection(error: unknown): boolean {
  const { responseCode, response, message } = (error ?? {}) as { responseCode?: number; response?: string; message?: string };
  const text = `${response ?? ''} ${message ?? ''}`;
  return responseCode === 552 || responseCode === 554 || /\b5\.(2\.3|3\.4|7\.1)\b|message size|too large|exceeds|size limit/i.test(text);
}

/**
 * Mail servers refuse a From that is not the account that signed in. When the sender's domain is not the login's, the login is
 * the sender and the wanted address becomes the one replies go to.
 */
export function alignSender(from: string, username: string, replyTo?: string): { from: string; replyTo?: string } {
  const domainOf = (value: string) => /@([^@>\s]+)>?\s*$/.exec(value.trim())?.[1]?.toLowerCase() ?? null;
  const wanted = domainOf(from);
  const account = domainOf(username);
  if (!wanted || !account || wanted === account) return { from, ...(replyTo ? { replyTo } : {}) };
  return { from: username, replyTo: replyTo ?? from };
}
