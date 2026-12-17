/**
 * Exchange Online with an application certificate: reading shared mailboxes and who may use them, and adding one person
 * to distribution lists and shared mailbox permissions. Nothing here removes anything.
 */
import type { GraphOutcome } from './graph.js';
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

/** One thing to give: a distribution list by its identifier, or a permission on a shared mailbox by its address. */
export interface ExchangeGrant { id: string; kind: 'distribution' | 'mailbox'; target: string; right?: MailboxRight }

/** What this application can do in Exchange, found out by trying only reads. */
export interface ExchangeProbe {
  moduleVersion: string;
  certificate: { found: boolean; privateKey: boolean; expiresAt: string };
  reads: { recipient: boolean; distributionGroup: boolean; mailbox: boolean };
  /** Whether each command the application uses was offered to it. */
  commands: Record<string, boolean>;
  /** Why the last read that failed did. */
  error: string;
}

/** What Exchange says about one person: whether it has set them up yet, so that lists and mailboxes can be given. */
export interface Recipient { found: boolean; mailbox: boolean; type: string; hidden: boolean }

export interface Exchange {
  /** A read of one recipient. Throws when Exchange cannot be asked at all. */
  recipient(user: string): Promise<Recipient>;
  probe(): Promise<ExchangeProbe>;
  sharedMailboxes(): Promise<MailboxRead>;
  /** What happened with each grant, by its id. Throws when Exchange cannot be asked at all. */
  apply(user: string, grants: ExchangeGrant[]): Promise<Map<string, GraphOutcome>>;
}

export interface ExchangeOptions {
  appId: string;
  /** The tenant's domain, such as example.onmicrosoft.com. */
  organization: string;
  /** Of a certificate in the certificate store of the account the service runs as. */
  thumbprint: string;
}

export class ExchangeOnline implements Exchange {
  /** Writing gets its own runner: it must give up much sooner than a full read. */
  constructor(private readonly runner: PowerShellRunner, private readonly options: ExchangeOptions, private readonly writer: PowerShellRunner = runner) {}

  private async ask<T>(runner: PowerShellRunner, script: 'shared-mailboxes.ps1' | 'apply-exchange.ps1' | 'probe-exchange.ps1' | 'read-recipient.ps1', input: Record<string, unknown>): Promise<Partial<T>> {
    const result = await runner.run(script, { ...this.options, ...input });
    if (!result.ok) {
      const line = (result.stderr || result.stdout).split(/\r?\n/).map((entry) => entry.trim()).find(Boolean);
      throw new DirectoryError(result.timedOut ? 'Exchange did not answer in time.' : (line ?? `The script ended with code ${result.exitCode}.`).slice(0, 300), result.timedOut ? 'timeout' : 'unavailable');
    }
    const last = result.stdout.split(/\r?\n/).map((entry) => entry.trim()).filter(Boolean).at(-1) ?? '';
    try {
      return JSON.parse(last) as Partial<T>;
    } catch {
      throw new DirectoryError('Exchange answered with something that could not be read.');
    }
  }

  async probe(): Promise<ExchangeProbe> {
    const answer = await this.ask<ExchangeProbe>(this.runner, 'probe-exchange.ps1', {});
    if (!answer.certificate || !answer.reads || !answer.commands) throw new DirectoryError('Exchange answered with something that could not be read.');
    return { moduleVersion: answer.moduleVersion ?? '', certificate: answer.certificate, reads: answer.reads, commands: answer.commands, error: answer.error ?? '' };
  }

  async recipient(user: string): Promise<Recipient> {
    const answer = await this.ask<Recipient>(this.runner, 'read-recipient.ps1', { user });
    if (typeof answer.found !== 'boolean') throw new DirectoryError('Exchange answered with something that could not be read.');
    return { found: answer.found, mailbox: Boolean(answer.mailbox), type: String(answer.type ?? ''), hidden: Boolean(answer.hidden) };
  }

  async sharedMailboxes(): Promise<MailboxRead> {
    const read = await this.ask<MailboxRead>(this.runner, 'shared-mailboxes.ps1', {});
    if (!Array.isArray(read.mailboxes) || !Array.isArray(read.grants)) throw new DirectoryError('Exchange answered with something that could not be read.');
    return { mailboxes: read.mailboxes, grants: read.grants, failed: read.failed ?? [] };
  }

  async apply(user: string, grants: ExchangeGrant[]): Promise<Map<string, GraphOutcome>> {
    const answer = await this.ask<{ results: { id: string; result: string; reason?: string }[] }>(this.writer, 'apply-exchange.ps1', { user, items: grants });
    if (!Array.isArray(answer.results)) throw new DirectoryError('Exchange answered with something that could not be read.');
    return new Map(answer.results.map((entry): [string, GraphOutcome] => [entry.id, entry.result === 'added' || entry.result === 'already'
      ? { result: entry.result }
      : { result: entry.result === 'refused' ? 'refused' : 'wait', reason: (entry.reason ?? '').slice(0, 300) }]));
  }
}
