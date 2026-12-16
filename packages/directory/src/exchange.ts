/**
 * Shared mailboxes and who may use them, read from Exchange Online with an application certificate. Only reads: nothing
 * here grants or removes a permission.
 */
import type { PowerShellRunner } from './powershell.js';
import { DirectoryError } from './types.js';

export type MailboxRight = 'FullAccess' | 'SendAs' | 'SendOnBehalf';
export interface SharedMailbox { identity: string; name: string; smtp: string }
export interface MailboxGrant { mailbox: string; trustee: string; right: MailboxRight }
export interface MailboxRead {
  mailboxes: SharedMailbox[];
  grants: MailboxGrant[];
  /** Reads that did not work: what was known about them before still stands. */
  failed: { mailbox: string; right: MailboxRight }[];
}

export interface ExchangeReader {
  sharedMailboxes(): Promise<MailboxRead>;
}

export interface ExchangeOptions {
  appId: string;
  /** The tenant's domain, such as example.onmicrosoft.com. */
  organization: string;
  /** Of a certificate in the certificate store of the account the service runs as. */
  thumbprint: string;
}

export class ExchangeOnline implements ExchangeReader {
  constructor(private readonly runner: PowerShellRunner, private readonly options: ExchangeOptions) {}

  async sharedMailboxes(): Promise<MailboxRead> {
    const result = await this.runner.run('shared-mailboxes.ps1', { ...this.options });
    if (!result.ok) {
      const line = (result.stderr || result.stdout).split(/\r?\n/).map((entry) => entry.trim()).find(Boolean);
      throw new DirectoryError(result.timedOut ? 'Exchange did not answer in time.' : (line ?? `The script ended with code ${result.exitCode}.`).slice(0, 300), result.timedOut ? 'timeout' : 'unavailable');
    }
    const last = result.stdout.split(/\r?\n/).map((entry) => entry.trim()).filter(Boolean).at(-1) ?? '';
    try {
      const read = JSON.parse(last) as Partial<MailboxRead>;
      if (!Array.isArray(read.mailboxes) || !Array.isArray(read.grants)) throw new Error('shape');
      return { mailboxes: read.mailboxes, grants: read.grants, failed: read.failed ?? [] };
    } catch {
      throw new DirectoryError('Exchange answered with something that could not be read.');
    }
  }
}
