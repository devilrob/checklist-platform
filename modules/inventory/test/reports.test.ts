import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { analyse } from '../src/analytics.js';
import { type FindingFacts, hashOf, remediationContent, renderDocx, riskContent } from '../src/documents.js';
import { safe } from '../src/export.js';

const D = (value: string) => new Date(`${value}T10:00:00Z`);

describe('analytics', () => {
  it('keeps a finding no scan of the month looked for in the history, and out of how things stand now', () => {
    const facts = { id: 'a', bucket: 'high' as const, firstSeen: D('2026-01-05'), status: 'OPEN', slaState: 'overdue' as const, hostname: 'h', oid: 'o', risk: null };
    const run = (earlier: boolean) => analyse([{ ...facts, earlier }], [], new Map(), [D('2026-01-05')], { critical: 7, high: 30, medium: 90, low: 180 }, D('2026-03-01'));
    expect(run(false)).toMatchObject({ sla: { high: { overdue: 1 } }, aging: { upTo90: 1 } });
    expect(run(true)).toMatchObject({ sla: { high: { overdue: 0 } }, aging: { upTo90: 0 }, trend: [{ high: 1 }] });
  });

  const slaDays = { critical: 7, high: 30, medium: 90, low: 180 };
  const finding = (id: string, firstSeen: string, status: string, bucket = 'high' as const) => ({ id, bucket, firstSeen: D(firstSeen), status, slaState: 'on_track' as const, hostname: `host-${id}`, oid: `oid-${id}`, risk: null as { status: 'pending' | 'approved'; expiresAt: string } | null });
  const reports = new Map([['r1', D('2026-01-05')], ['r2', D('2026-01-12')], ['r3', D('2026-01-19')]]);

  it('replays what was open at the end of each scan, dating scanner events by their report', () => {
    const result = analyse(
      [finding('a', '2026-01-05', 'REMEDIATED'), finding('b', '2026-01-12', 'OPEN', 'low')],
      [{ findingId: 'a', fromStatus: 'PENDING_VALIDATION', toStatus: 'REMEDIATED', rule: 'FINDING_ABSENT_CONSECUTIVE_SCANS', detail: {}, at: D('2026-03-01'), reportId: 'r3' }],
      reports, [D('2026-01-05'), D('2026-01-12'), D('2026-01-19')], slaDays, D('2026-02-01'),
    );
    expect(result.trend).toEqual([
      { date: '2026-01-05', critical: 0, high: 1, medium: 0, low: 0 },
      { date: '2026-01-12', critical: 0, high: 1, medium: 0, low: 1 },
      { date: '2026-01-19', critical: 0, high: 0, medium: 0, low: 1 },
    ]);
  });

  it('measures time to fix against the term, and the age of what is still open', () => {
    const result = analyse(
      [finding('a', '2026-01-01', 'REMEDIATED'), finding('b', '2026-01-01', 'REMEDIATED'), finding('c', '2025-01-01', 'OPEN'), finding('d', '2026-01-20', 'OPEN')],
      [{ findingId: 'a', fromStatus: 'PENDING_VALIDATION', toStatus: 'REMEDIATED', rule: 'FINDING_ABSENT_CONSECUTIVE_SCANS', detail: {}, at: D('2026-01-11'), reportId: null }, { findingId: 'b', fromStatus: 'PENDING_VALIDATION', toStatus: 'REMEDIATED', rule: 'FINDING_ABSENT_CONSECUTIVE_SCANS', detail: {}, at: D('2026-03-11'), reportId: null }],
      new Map(), [], slaDays, D('2026-02-01'),
    );
    expect(result.remediation.high).toEqual({ count: 2, meanDays: 39.5, withinTerm: 1 });
    expect(result.aging).toEqual({ upTo30: 1, upTo90: 0, upTo180: 0, over180: 1 });
    expect(result.sla.high.on_track).toBe(2);
  });

  it('does not let evidence recorded late reopen a finding the scans closed', () => {
    const result = analyse(
      [finding('a', '2026-01-05', 'REMEDIATED')],
      [
        { findingId: 'a', fromStatus: 'PENDING_VALIDATION', toStatus: 'REMEDIATED', rule: 'FINDING_ABSENT_CONSECUTIVE_SCANS', detail: {}, at: D('2026-03-01'), reportId: 'r2' },
        { findingId: 'a', fromStatus: 'PENDING_VALIDATION', toStatus: 'PENDING_VALIDATION', rule: 'REMEDIATION_EVIDENCE_RECORDED', detail: {}, at: D('2026-03-05'), reportId: null },
      ],
      reports, [D('2026-01-19')], slaDays, D('2026-04-01'),
    );
    expect(result.trend.at(-1)).toMatchObject({ high: 0 });
  });

  it('keeps a closure that scans proved even when a person acted on the finding before those scans were loaded', () => {
    const result = analyse(
      [finding('a', '2026-01-05', 'REMEDIATED')],
      [
        { findingId: 'a', fromStatus: 'OPEN', toStatus: 'REMEDIATED', rule: 'FINDING_ABSENT_CONSECUTIVE_SCANS', detail: {}, at: D('2026-03-01'), reportId: 'r2' },
        { findingId: 'a', fromStatus: 'OPEN', toStatus: 'ASSIGNED', rule: 'FINDING_ASSIGNED', detail: {}, at: D('2026-01-14'), reportId: null },
      ],
      reports, [D('2026-01-19')], slaDays, D('2026-04-01'),
    );
    expect(result.trend.at(-1)).toMatchObject({ high: 0 });
  });

  it('shows a finding under the severity it had on each date', () => {
    const result = analyse(
      [finding('a', '2026-01-05', 'OPEN', 'critical' as never)],
      [{ findingId: 'a', fromStatus: 'OPEN', toStatus: 'OPEN', rule: 'FINDING_SEVERITY_CHANGED', detail: { from: { bucket: 'high' }, to: { bucket: 'critical' } }, at: D('2026-01-12'), reportId: 'r2' }],
      reports, [D('2026-01-05'), D('2026-01-19')], slaDays, D('2026-02-01'),
    );
    expect(result.trend.map((point) => [point.high, point.critical])).toEqual([[1, 0], [0, 1]]);
  });

  it('counts the term from when the finding last came back, without the time a risk was accepted', () => {
    const step = (status: string, from: string, at: string) => ({ findingId: 'a', fromStatus: from, toStatus: status, rule: 'X', detail: {}, at: D(at), reportId: null });
    const result = analyse(
      [finding('a', '2026-01-01', 'REMEDIATED')],
      [step('REMEDIATED', 'PENDING_VALIDATION', '2026-01-10'), step('REOPENED', 'REMEDIATED', '2026-06-01'), step('RISK_ACCEPTED', 'REOPENED', '2026-06-02'), step('OPEN', 'RISK_ACCEPTED', '2026-06-22'), step('REMEDIATED', 'OPEN', '2026-06-28')],
      new Map(), [], slaDays, D('2026-07-01'),
    );
    // 27 days since it came back, 20 of them with the risk accepted: 7 days against a 30 day term.
    expect(result.remediation.high).toEqual({ count: 1, meanDays: 7, withinTerm: 1 });
  });

  it('does not restart the term when a finding comes back before it was ever confirmed fixed', () => {
    const step = (status: string, from: string, at: string) => ({ findingId: 'a', fromStatus: from, toStatus: status, rule: 'X', detail: {}, at: D(at), reportId: null });
    const result = analyse(
      [finding('a', '2026-01-01', 'REMEDIATED')],
      [step('PENDING_VALIDATION', 'OPEN', '2026-02-10'), step('REOPENED', 'PENDING_VALIDATION', '2026-02-11'), step('REMEDIATED', 'REOPENED', '2026-02-13')],
      new Map(), [], slaDays, D('2026-03-01'),
    );
    expect(result.remediation.high).toEqual({ count: 1, meanDays: 43, withinTerm: 0 });
  });

  it('ends a pause where the risk really ended, not when the end was recorded', () => {
    const step = (status: string, from: string, at: string, detail: Record<string, unknown> = {}) => ({ findingId: 'a', fromStatus: from, toStatus: status, rule: 'X', detail, at: D(at), reportId: null });
    const result = analyse(
      [finding('a', '2026-01-01', 'REMEDIATED')],
      [step('RISK_ACCEPTED', 'OPEN', '2026-01-02'), step('OPEN', 'RISK_ACCEPTED', '2026-01-20', { expiredAt: D('2026-01-12').toISOString() }), step('REMEDIATED', 'OPEN', '2026-01-21')],
      new Map(), [], slaDays, D('2026-03-01'),
    );
    // 20 days since first seen, 10 of them accepted (until the 12th), not 18.
    expect(result.remediation.high.meanDays).toBe(10);
  });

  it('keeps only the last 26 scan days', () => {
    const dates = Array.from({ length: 40 }, (_, index) => new Date(Date.UTC(2026, 0, 1 + index)));
    expect(analyse([], [], new Map(), dates, slaDays).trend).toHaveLength(26);
  });
});

const facts = (over: Partial<FindingFacts> = {}): FindingFacts => ({
  id: 'abcdef12-0000-0000-0000-000000000000', title: 'Weak <TLS> & more', hostname: 'srv-1', assetKey: 'SRV-1', ip: '10.0.0.9', port: '443', protocol: 'tcp', oid: '1.2.3', cves: ['CVE-1'], severity: 7.5, bucket: 'high',
  status: 'IN_REMEDIATION', summary: 'Old protocol', solution: 'Disable it', firstSeen: D('2026-01-01'), lastSeen: D('2026-01-20'), assigneeName: 'Ana', evidence: [{ details: 'Disabled TLS 1.0', ticket: 'CHG-9', by: 'ana@example.test', at: '2026-01-21T10:00:00Z' }],
  risk: null, events: [{ at: D('2026-01-01'), actor: 'scanner', rule: 'FINDING_FIRST_OBSERVED', to: 'OPEN' }], ...over,
});

describe('documents', () => {
  it('states only what was recorded and does not claim a scan confirmed a fix that has not been', () => {
    const open = remediationContent(facts());
    const text = JSON.stringify(open);
    expect(text).toContain('CHG-9');
    expect(text).toContain('Not confirmed by the scanner');
    expect(text).not.toMatch(/signed|approved/i);
    const fixed = remediationContent(facts({ status: 'REMEDIATED', events: [
      { at: D('2026-02-01'), actor: 'scanner', rule: 'FINDING_ABSENT_COMPLETED_SCAN', to: 'PENDING_VALIDATION' }, { at: D('2026-02-08'), actor: 'scanner', rule: 'FINDING_ABSENT_CONSECUTIVE_SCANS', to: 'REMEDIATED' },
    ] }));
    expect(JSON.stringify(fixed)).toContain('Confirmed by the scanner: 2 report(s)');
  });

  it('says who approved a risk and when, and that it ends', () => {
    const content = riskContent(facts({ status: 'RISK_ACCEPTED', risk: { requestedBy: 'op@example.test', justification: 'Isolated', controls: 'Firewall', expiresAt: '2026-06-01T00:00:00Z', approvedBy: 'boss@example.test', approvedAt: '2026-02-01T09:00:00Z' } }));
    const text = JSON.stringify(content);
    expect(text).toContain('boss@example.test, 2026-02-01 09:00 UTC');
    expect(text).toContain('2026-06-01 00:00 UTC');
  });

  it('counts only the clean reports since the finding last came back', () => {
    const clean = (day: string) => ({ at: D(day), actor: 'scanner', rule: 'FINDING_ABSENT_COMPLETED_SCAN', to: 'PENDING_VALIDATION' });
    const text = JSON.stringify(remediationContent(facts({ status: 'PENDING_VALIDATION', events: [clean('2026-01-05'), clean('2026-01-12'), { at: D('2026-03-01'), actor: 'scanner', rule: 'FINDING_REOPENED_BY_SCANNER', to: 'REOPENED' }, clean('2026-03-08')] })));
    expect(text).toContain('Waiting for the scanner: 1 report(s) so far');
  });

  it('changes its hash only when its facts change', () => {
    expect(hashOf(remediationContent(facts()))).toBe(hashOf(remediationContent(facts())));
    expect(hashOf(remediationContent(facts()))).not.toBe(hashOf(remediationContent(facts({ assigneeName: 'Luis' }))));
  });

  it('writes a valid package with markup escaped and control characters dropped', async () => {
    const buffer = await renderDocx(remediationContent(facts({ title: `Weak <TLS> & ${String.fromCharCode(0)}more` })), { name: 'Example Co', logo: null }, 'ana@example.test', D('2026-02-01'), 'abcdef12/v001');
    const zip = await JSZip.loadAsync(buffer);
    expect(Object.keys(zip.files).sort()).toEqual(['[Content_Types].xml', '_rels/.rels', 'word/document.xml']);
    const xml = await zip.file('word/document.xml')!.async('string');
    expect(xml).toContain('Weak &lt;TLS&gt; &amp; more');
    expect(xml).not.toContain('<TLS>');
    expect(xml).toContain('Generated by ana@example.test on 2026-02-01 10:00 UTC');
  });

  it('carries the logo of the company in its own proportion', async () => {
    const content = Buffer.from('picture');
    const zip = await JSZip.loadAsync(await renderDocx(remediationContent(facts()), { name: 'Example & Co', logo: { content, type: 'image/png', width: 400, height: 100 } }, 'ana@example.test', D('2026-02-01'), 'abcdef12/v001'));
    expect(await zip.file('word/media/logo.png')!.async('nodebuffer')).toEqual(content);
    expect(await zip.file('word/_rels/document.xml.rels')!.async('string')).toContain('Target="media/logo.png"');
    expect(await zip.file('[Content_Types].xml')!.async('string')).toContain('Extension="png"');
    const xml = await zip.file('word/document.xml')!.async('string');
    expect(xml).toContain('<wp:extent cx="1800000" cy="450000"/>');
    expect(xml).toContain('Example &amp; Co');
  });
});

describe('spreadsheet cells', () => {
  it('shows anything that looks like a formula as text', () => {
    expect(safe('=1+1')).toBe("'=1+1");
    expect(safe('+cmd')).toBe("'+cmd");
    expect(safe('-5x')).toBe("'-5x");
    expect(safe('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(safe('plain')).toBe('plain');
    expect(safe(42)).toBe(42);
    expect(safe(null)).toBe('');
  });
});

describe('what comes back, and what ends soon', () => {
  const D = (text: string) => new Date(`${text}T00:00:00.000Z`);
  const base = (id: string, status: string, risk: { status: 'pending' | 'approved'; expiresAt: string } | null = null) => ({ id, bucket: 'high' as const, firstSeen: D('2026-01-01'), status, slaState: 'on_track' as const, hostname: `host-${id}`, oid: `oid-${id}`, risk });
  const fixed = (id: string) => ({ findingId: id, fromStatus: 'PENDING_VALIDATION', toStatus: 'REMEDIATED', rule: 'FINDING_ABSENT_CONSECUTIVE_SCANS', detail: {}, at: D('2026-01-10'), reportId: null });
  const back = (id: string) => ({ findingId: id, fromStatus: 'REMEDIATED', toStatus: 'REOPENED', rule: 'FINDING_REOPENED_BY_SCANNER', detail: {}, at: D('2026-01-20'), reportId: null });

  it('counts the findings the scanner found again, among those that were fixed', () => {
    const result = analyse([base('a', 'REOPENED'), base('b', 'REMEDIATED'), base('c', 'REMEDIATED')], [fixed('a'), back('a'), fixed('b'), fixed('c')], new Map(), [], { critical: 7, high: 30, medium: 90, low: 180 }, D('2026-02-01'));
    expect(result.reopen).toMatchObject({ fixed: 3, reopened: 1, rate: 33.3, hosts: [{ name: 'host-a', count: 1 }], oids: [{ name: 'oid-a', count: 1 }] });
    expect(analyse([], [], new Map(), [], { critical: 7, high: 30, medium: 90, low: 180 }, D('2026-02-01')).reopen.rate).toBeNull();
  });

  it('puts accepted risks on a calendar and counts the requests waiting', () => {
    const day = (n: number) => new Date(D('2026-02-01').getTime() + n * 86_400_000).toISOString();
    const result = analyse([
      base('a', 'RISK_ACCEPTED', { status: 'approved', expiresAt: day(-1) }), base('b', 'RISK_ACCEPTED', { status: 'approved', expiresAt: day(5) }),
      base('c', 'RISK_ACCEPTED', { status: 'approved', expiresAt: day(20) }), base('d', 'RISK_ACCEPTED', { status: 'approved', expiresAt: day(45) }),
      base('e', 'RISK_ACCEPTED', { status: 'approved', expiresAt: day(300) }), base('f', 'OPEN', { status: 'pending', expiresAt: day(30) }),
    ], [], new Map(), [], { critical: 7, high: 30, medium: 90, low: 180 }, D('2026-02-01'));
    expect(result.riskCalendar).toEqual({ overdue: 1, within7: 1, within30: 1, within60: 1, later: 1, pending: 1 });
  });
});
