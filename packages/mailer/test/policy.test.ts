import { alignSender, AttachmentPolicyError, decideAttachments, estimateMimeBytes, isSizeOrPolicyRejection, sendMail } from '../dist/index.js';
import { describe, expect, it } from 'vitest';

const MB = 1024 * 1024;

describe('what attachments the platform will send', () => {
  it('counts the size the message will have, not the size of the files', () => {
    expect(estimateMimeBytes(MB)).toBe(Math.ceil(MB * 1.37) + 256 * 1024);
    expect(decideAttachments([{ filename: 'a.pdf', bytes: 10 * MB }])).toMatchObject({ allowed: true, reasons: [] });
    // 19 MB of files is under 25, but about 26 MB on the wire.
    expect(decideAttachments([{ filename: 'a.zip', bytes: 19 * MB }])).toMatchObject({ allowed: false, reasons: ['attachment_too_large', 'total_too_large'] });
  });

  it('refuses an empty file, and says which file is the problem', () => {
    const decision = decideAttachments([{ filename: 'ok.pdf', bytes: 1000 }, { filename: 'empty.pdf', bytes: 0 }]);
    expect(decision).toMatchObject({ allowed: false, reasons: ['empty_attachment'] });
    expect(decision.files.map((file) => file.problem)).toEqual([null, 'empty']);
  });

  it('is a total, not only a per-file limit', () => {
    const files = [10, 10].map((size, index) => ({ filename: `${index}.pdf`, bytes: size * MB }));
    expect(decideAttachments(files)).toMatchObject({ allowed: false, reasons: ['total_too_large'] });
    expect(decideAttachments([])).toMatchObject({ allowed: true, estimatedBytes: 0 });
  });

  it('stops before the mail server is asked, with a code a screen can show', async () => {
    const smtp = { host: 'mail.invalid', port: 25, security: 'none', username: '', from: 'noreply@example.com' } as never;
    const big = Buffer.alloc(20 * MB, 1);
    const error = await sendMail(smtp, null, { to: 'a@example.com', subject: 's', text: 't', attachments: [{ filename: 'big.zip', content: big, contentType: 'application/zip' }] }).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(AttachmentPolicyError);
    expect(error).toMatchObject({ code: 'ATTACHMENT_LIMIT_EXCEEDED' });
  });

  it('tells a refusal for size or policy from any other refusal', () => {
    expect(isSizeOrPolicyRejection({ responseCode: 552, response: '552 5.3.4 Message size exceeds fixed limit' })).toBe(true);
    expect(isSizeOrPolicyRejection({ responseCode: 554, message: 'policy' })).toBe(true);
    expect(isSizeOrPolicyRejection(new Error('Message too large'))).toBe(true);
    expect(isSizeOrPolicyRejection({ responseCode: 550, response: '550 5.1.1 no such user' })).toBe(false);
    expect(isSizeOrPolicyRejection(new Error('connect ECONNREFUSED'))).toBe(false);
  });
});

describe('who a message is from', () => {
  it('uses the account that signed in when the wanted domain is not its own, and keeps the wanted address for replies', () => {
    expect(alignSender('Service <noreply@example.com>', 'smtp-user@relay.example.net')).toEqual({ from: 'smtp-user@relay.example.net', replyTo: 'Service <noreply@example.com>' });
    expect(alignSender('noreply@example.com', 'smtp-user@relay.example.net', 'boss@example.com')).toEqual({ from: 'smtp-user@relay.example.net', replyTo: 'boss@example.com' });
  });

  it('leaves it alone when the domains match, or when the login is not an address', () => {
    expect(alignSender('noreply@example.com', 'Robot@EXAMPLE.com')).toEqual({ from: 'noreply@example.com' });
    expect(alignSender('noreply@example.com', 'apikey')).toEqual({ from: 'noreply@example.com' });
    expect(alignSender('noreply@example.com', '', 'a@example.com')).toEqual({ from: 'noreply@example.com', replyTo: 'a@example.com' });
  });
});
