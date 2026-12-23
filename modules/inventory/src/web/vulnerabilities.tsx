import { api, Button, Card, Field, Notice, Page, Select, Table, TextArea, upload } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BUCKETS, type CoveragePage, type CoverageState, COVERAGE_STATES, type FindingDetail, type FindingPage, type FindingView, type ReportInfo } from '../model.js';
import type { Analytics } from '../analytics.js';
import { Bars, Trend } from './charts.js';
import { SCOPES, type ScopeKey } from '../scanner-health.js';
import { ExceptionRules } from './exceptions.js';
import { Problem, monthName, ReportLink, Tabs, when } from './common.js';

const KEY = ['inventory', 'vulns'];
type Assignee = { id: string; name: string };
const STATUS_NAMES = ['OPEN', 'ASSIGNED', 'IN_REMEDIATION', 'PENDING_VALIDATION', 'REMEDIATED', 'RISK_ACCEPTED', 'REOPENED', 'EXCLUDED_BY_POLICY'] as const;
const SLA_NAMES = ['overdue', 'due_soon', 'on_track', 'paused', 'closed'] as const;
const WORKING = ['OPEN', 'ASSIGNED', 'IN_REMEDIATION', 'REOPENED'];
const base = '/api/inventory/vulnerabilities';

function Pager({ page, total, size, onPage }: { page: number; total: number; size: number; onPage: (page: number) => void }) {
  const { t } = useTranslation();
  const pages = Math.max(1, Math.ceil(total / size));
  return (
    <div className="flex items-center gap-3">
      <Button variant="secondary" disabled={page <= 1} onClick={() => onPage(page - 1)}>{t('inventory.vulns.previous')}</Button>
      <span className="text-sm">{t('inventory.vulns.page', { page, pages })}</span>
      <Button variant="secondary" disabled={page >= pages} onClick={() => onPage(page + 1)}>{t('inventory.vulns.next')}</Button>
    </div>
  );
}

function Actions({ detail, permissions }: { detail: FindingDetail; permissions: string[] }) {
  const { t, i18n } = useTranslation();
  const queries = useQueryClient();
  const finding = detail.finding;
  const [form, setForm] = useState({ userId: '', reason: '', details: '', ticket: '', justification: '', controls: '', expires: '' });
  const set = (changes: Partial<typeof form>) => setForm((current) => ({ ...current, ...changes }));
  const people = useQuery({ queryKey: [...KEY, 'assignees'], queryFn: () => api<Assignee[]>('GET', `${base}/assignees`), enabled: permissions.includes('inventory.vulns.work') });
  const done = () => { void queries.invalidateQueries({ queryKey: KEY }); };
  const send = useMutation({
    mutationFn: (body: object) => api<FindingDetail>('POST', `${base}/findings/${finding.id}/actions`, { ...body, clientId: crypto.randomUUID() }),
    onSuccess: () => { setForm({ userId: '', reason: '', details: '', ticket: '', justification: '', controls: '', expires: '' }); done(); },
  });
  const decide = useMutation({
    mutationFn: (decision: 'approve' | 'reject') => api<FindingDetail>('POST', `${base}/findings/${finding.id}/risk/${decision}`, { reason: form.reason || undefined, clientId: crypto.randomUUID() }),
    onSuccess: done,
  });
  const canWork = permissions.includes('inventory.vulns.work') && finding.status !== 'REMEDIATED';
  const risk = finding.risk;
  return (
    <div className="space-y-3">
      {risk?.status === 'pending' && (
        <Notice tone="info">
          <p className="font-medium">{t('inventory.vulns.riskPending')}</p>
          <p>{t('inventory.vulns.riskBy', { who: risk.requestedBy, when: when(risk.expiresAt, i18n.language) })}</p>
          <p>{risk.justification}</p>
          <p>{risk.controls}</p>
          {permissions.includes('inventory.vulns.approve') && (
            <div className="flex flex-wrap items-end gap-2">
              <Field label={t('inventory.vulns.reason')} value={form.reason} onChange={(event) => set({ reason: event.target.value })} />
              <Button onClick={() => decide.mutate('approve')} disabled={decide.isPending}>{t('inventory.vulns.approve')}</Button>
              <Button variant="secondary" onClick={() => decide.mutate('reject')} disabled={decide.isPending || form.reason.trim().length < 5}>{t('inventory.vulns.reject')}</Button>
            </div>
          )}
        </Notice>
      )}
      {risk?.status === 'approved' && finding.status === 'RISK_ACCEPTED' && <Notice tone="info">{t('inventory.vulns.riskApproved', { when: when(risk.expiresAt, i18n.language), who: risk.approvedBy ?? '' })}</Notice>}
      <Problem error={send.error ?? decide.error} />
      {canWork && (
        <div className="space-y-3">
          <h3 className="font-semibold">{t('inventory.vulns.actions')}</h3>
          <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => { event.preventDefault(); send.mutate({ action: 'assign', userId: form.userId, reason: form.reason || undefined }); }}>
            <Select label={t('inventory.vulns.assignTo')} value={form.userId} onChange={(event) => set({ userId: event.target.value })}>
              <option value="">{t('inventory.vulns.choose')}</option>
              {people.data?.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
            </Select>
            {finding.assigneeId && <Field label={t('inventory.vulns.reason')} value={form.reason} onChange={(event) => set({ reason: event.target.value })} />}
            <Button type="submit" disabled={!form.userId || send.isPending}>{finding.assigneeId ? t('inventory.vulns.reassign') : t('inventory.vulns.assign')}</Button>
            {finding.assigneeId && <Button variant="secondary" disabled={form.reason.trim().length < 5 || send.isPending} onClick={() => send.mutate({ action: 'unassign', reason: form.reason })}>{t('inventory.vulns.unassign')}</Button>}
          </form>
          {finding.assigneeId && ['OPEN', 'ASSIGNED', 'REOPENED'].includes(finding.status) && <Button onClick={() => send.mutate({ action: 'start_remediation' })} disabled={send.isPending}>{t('inventory.vulns.start')}</Button>}
          {['IN_REMEDIATION', 'PENDING_VALIDATION'].includes(finding.status) && (
            <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); send.mutate({ action: 'record_evidence', details: form.details, ticket: form.ticket }); }}>
              <TextArea label={t('inventory.vulns.details')} rows={2} value={form.details} onChange={(event) => set({ details: event.target.value })} />
              <Field label={t('inventory.vulns.ticket')} value={form.ticket} onChange={(event) => set({ ticket: event.target.value })} />
              <Button type="submit" disabled={form.details.trim().length < 5 || !form.ticket.trim() || send.isPending}>{t('inventory.vulns.record')}</Button>
            </form>
          )}
          {WORKING.includes(finding.status) && risk?.status !== 'pending' && (
            <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); send.mutate({ action: 'request_risk', justification: form.justification, controls: form.controls, expiresAt: new Date(`${form.expires}T23:59:59Z`).toISOString() }); }}>
              <h4 className="font-medium">{t('inventory.vulns.risk')}</h4>
              <TextArea label={t('inventory.vulns.riskJustification')} rows={2} value={form.justification} onChange={(event) => set({ justification: event.target.value })} />
              <TextArea label={t('inventory.vulns.riskControls')} rows={2} value={form.controls} onChange={(event) => set({ controls: event.target.value })} />
              <Field label={t('inventory.vulns.riskExpires')} type="date" value={form.expires} onChange={(event) => set({ expires: event.target.value })} />
              <Button type="submit" disabled={form.justification.trim().length < 10 || form.controls.trim().length < 10 || !form.expires || send.isPending}>{t('inventory.vulns.riskAsk')}</Button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

type DocumentInfo = { id: string; kind: 'remediation' | 'risk'; version: number; fileName: string; sha256: string; createdBy: string; createdAt: string };

function Documents({ finding, permissions }: { finding: FindingView; permissions: string[] }) {
  const { t, i18n } = useTranslation();
  const queries = useQueryClient();
  const docs = useQuery({ queryKey: [...KEY, 'documents', finding.id], queryFn: () => api<DocumentInfo[]>('GET', `${base}/findings/${finding.id}/documents`) });
  const make = useMutation({
    mutationFn: (kind: 'remediation' | 'risk') => api<DocumentInfo & { reused: boolean }>('POST', `${base}/findings/${finding.id}/documents`, { kind }),
    onSuccess: () => { void queries.invalidateQueries({ queryKey: [...KEY, 'documents', finding.id] }); },
  });
  const kinds: ('remediation' | 'risk')[] = [];
  if (['IN_REMEDIATION', 'PENDING_VALIDATION', 'REMEDIATED'].includes(finding.status)) kinds.push('remediation');
  if (finding.status === 'RISK_ACCEPTED' && finding.risk?.status === 'approved') kinds.push('risk');
  return (
    <div className="space-y-2">
      <h3 className="font-semibold">{t('inventory.vulns.documents')}</h3>
      <Problem error={docs.error ?? make.error} />
      {permissions.includes('inventory.vulns.work') && kinds.map((kind) => <Button key={kind} variant="secondary" disabled={make.isPending} onClick={() => make.mutate(kind)}>{t(`inventory.vulns.make.${kind}`)}</Button>)}
      {make.data && <p className="text-sm">{make.data.reused ? t('inventory.vulns.documentSame') : t('inventory.vulns.documentMade')}</p>}
      {docs.data && docs.data.length === 0 && <p className="text-sm">{t('inventory.vulns.noDocuments')}</p>}
      <ul className="space-y-1 text-sm">
        {docs.data?.map((doc) => <li key={doc.id}><a className="underline" href={`${base}/documents/${doc.id}`}>{t(`inventory.vulns.make.${doc.kind}`)} v{doc.version}</a> · {doc.createdBy} · {when(doc.createdAt, i18n.language)}</li>)}
      </ul>
    </div>
  );
}

function Detail({ id, permissions, onClose }: { id: string; permissions: string[]; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const detail = useQuery({ queryKey: [...KEY, 'finding', id], queryFn: () => api<FindingDetail>('GET', `${base}/findings/${id}`) });
  if (!detail.data) return <Problem error={detail.error} />;
  const finding = detail.data.finding;
  return (
    <Card title={`${t('inventory.vulns.detail')}: ${finding.title}`}>
      <p>{finding.hostname || finding.assetKey} · {finding.ip} · {finding.port}/{finding.protocol} · {t(`inventory.vulns.buckets.${finding.bucket}`)} ({finding.severity})</p>
      <p>{t(`inventory.vulns.statuses.${finding.status}`)} · {t(`inventory.vulns.slas.${finding.sla.state}`)} · {t('inventory.vulns.due')}: {when(finding.sla.dueAt, i18n.language)}</p>
      <p className="text-sm">{t('inventory.vulns.firstSeen')}: {when(finding.firstSeen, i18n.language)} · {t('inventory.vulns.lastSeen')}: {when(finding.lastSeen, i18n.language)}</p>
      {finding.cves.length > 0 && <p>{t('inventory.vulns.cves')}: {finding.cves.join(', ')}</p>}
      {finding.summary && <p>{finding.summary}</p>}
      {finding.solution && <p><span className="font-medium">{t('inventory.vulns.solution')}:</span> {finding.solution}</p>}
      <Actions key={finding.id} detail={detail.data} permissions={permissions} />
      {finding.evidence.length > 0 && (
        <div>
          <h3 className="font-semibold">{t('inventory.vulns.evidence')}</h3>
          <ul className="list-disc pl-5">{finding.evidence.map((item) => <li key={item.at}>{item.ticket}: {item.details} ({item.by}, {when(item.at, i18n.language)})</li>)}</ul>
        </div>
      )}
      <Documents finding={finding} permissions={permissions} />
      <h3 className="font-semibold">{t('inventory.vulns.history')}</h3>
      <ul className="space-y-1 text-sm">
        {detail.data.events.map((event) => <li key={`${event.at}-${event.rule}`}>{when(event.at, i18n.language)} · {t(`inventory.vulns.rules.${event.rule}`, { defaultValue: event.rule })} · {event.actor}</li>)}
      </ul>
      <Button variant="secondary" onClick={onClose}>{t('inventory.vulns.close')}</Button>
    </Card>
  );
}

function Findings({ permissions }: { permissions: string[] }) {
  const { t, i18n } = useTranslation();
  const [filters, setFilters] = useState({ q: '', status: '', bucket: '', sla: '', assignee: '', period: '' });
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(null);
  const query = new URLSearchParams({ ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)), page: String(page) }).toString();
  const list = useQuery({ queryKey: [...KEY, 'findings', query], queryFn: () => api<FindingPage>('GET', `${base}/findings?${query}`), placeholderData: (previous) => previous });
  const people = useQuery({ queryKey: [...KEY, 'assignees'], queryFn: () => api<Assignee[]>('GET', `${base}/assignees`) });
  const change = (changes: Partial<typeof filters>) => { setPage(1); setFilters((current) => ({ ...current, ...changes })); };
  const data = list.data;
  const tile = (name: string, value: number) => <div key={name}><dt className="text-sm opacity-80">{t(`inventory.vulns.summary.${name}`)}</dt><dd className="text-2xl font-semibold">{value}</dd></div>;
  return (
    <section className="space-y-3">
      {data && (
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {tile('open', data.summary.open)}{tile('overdue', data.summary.overdue)}{tile('unassigned', data.summary.unassigned)}
          {BUCKETS.map((bucket) => tile(bucket, data.summary.byBucket[bucket] ?? 0))}
        </dl>
      )}
      {data && <p className="text-sm opacity-80">{t('inventory.vulns.month.rule', { month: monthName(data.month, i18n.language) })}</p>}
      {data && data.summary.earlierOpen > 0 && filters.period !== 'earlier' && (
        <Notice tone="info">{t('inventory.vulns.month.earlierOpen', { count: data.summary.earlierOpen })} <button type="button" className="underline" onClick={() => change({ period: 'earlier' })}>{t('inventory.vulns.month.see')}</button></Notice>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Field label={t('inventory.vulns.search')} hint={t('inventory.vulns.searchHint')} value={filters.q} onChange={(event) => change({ q: event.target.value })} />
        <Select label={t('inventory.vulns.status')} value={filters.status} onChange={(event) => change({ status: event.target.value })}>
          <option value="">{t('inventory.vulns.anyStatus')}</option>
          {STATUS_NAMES.map((name) => <option key={name} value={name}>{t(`inventory.vulns.statuses.${name}`)}</option>)}
        </Select>
        <Select label={t('inventory.vulns.bucket')} value={filters.bucket} onChange={(event) => change({ bucket: event.target.value })}>
          <option value="">{t('inventory.vulns.anyBucket')}</option>
          {BUCKETS.map((name) => <option key={name} value={name}>{t(`inventory.vulns.buckets.${name}`)}</option>)}
        </Select>
        <Select label={t('inventory.vulns.sla')} value={filters.sla} onChange={(event) => change({ sla: event.target.value })}>
          <option value="">{t('inventory.vulns.anySla')}</option>
          {SLA_NAMES.map((name) => <option key={name} value={name}>{t(`inventory.vulns.slas.${name}`)}</option>)}
        </Select>
        <Select label={t('inventory.vulns.assignee')} value={filters.assignee} onChange={(event) => change({ assignee: event.target.value })}>
          <option value="">{t('inventory.vulns.anyone')}</option>
          <option value="none">{t('inventory.vulns.nobody')}</option>
          {people.data?.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
        </Select>
        <Select label={t('inventory.vulns.month.period')} value={filters.period} onChange={(event) => change({ period: event.target.value })}>
          <option value="">{t('inventory.vulns.month.this')}</option>
          <option value="earlier">{t('inventory.vulns.month.earlier')}</option>
          <option value="all">{t('inventory.vulns.month.all')}</option>
        </Select>
      </div>
      <Problem error={list.error} />
      {data && data.total === 0 && <p>{t('inventory.vulns.none')}</p>}
      {data && data.total > 0 && (
        <>
          {data.items.length === 0 && <Button variant="secondary" onClick={() => setPage(Math.max(1, Math.ceil(data.total / data.pageSize)))}>{t('inventory.lastPage')}</Button>}
          {data.items.length > 0 && (
            <Table headings={[t('inventory.vulns.bucket'), t('inventory.vulns.finding'), t('inventory.vulns.device'), t('inventory.vulns.service'), t('inventory.vulns.status'), t('inventory.vulns.due'), t('inventory.vulns.person')]}>
              {data.items.map((finding: FindingView) => (
                <tr key={finding.id}>
                  <td>{t(`inventory.vulns.buckets.${finding.bucket}`)}</td>
                  <td><button type="button" className="underline" onClick={() => setOpen(finding.id)}>{finding.title}</button></td>
                  <td>{finding.hostname || finding.assetKey}{!finding.inInventory && <span title={t('inventory.vulns.notInInventory')}> ⚠</span>}</td>
                  <td>{finding.port}/{finding.protocol}</td>
                  <td>{t(`inventory.vulns.statuses.${finding.status}`)}</td>
                  <td>{t(`inventory.vulns.slas.${finding.sla.state}`)} · {when(finding.sla.dueAt, i18n.language).split(',')[0]}</td>
                  <td>{finding.assigneeName ?? '—'}</td>
                </tr>
              ))}
            </Table>
          )}
          <Pager page={page} total={data.total} size={data.pageSize} onPage={setPage} />
        </>
      )}
      {open && <Detail id={open} permissions={permissions} onClose={() => setOpen(null)} />}
    </section>
  );
}

function Coverage() {
  const { t, i18n } = useTranslation();
  const [filters, setFilters] = useState({ q: '', state: '', scope: '', health: '', attention: '' });
  const [page, setPage] = useState(1);
  const [device, setDevice] = useState<string | null>(null);
  const query = new URLSearchParams({ ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)), page: String(page) }).toString();
  const view = useQuery({ queryKey: [...KEY, 'coverage', query], queryFn: () => api<CoveragePage>('GET', `${base}/coverage?${query}`), placeholderData: (previous) => previous });
  const data = view.data;
  // Old within the month and not scanned in it are both "stale", but they are told apart.
  const stateName = (row: CoveragePage['items'][number]) => (row.state === 'stale' && !row.scannedThisMonth ? t('inventory.vulns.month.notScanned') : t(`inventory.vulns.states.${row.state}`));
  const change = (changes: Partial<typeof filters>) => { setPage(1); setFilters((current) => ({ ...current, ...changes })); };
  return (
    <section className="space-y-3">
      <p className="text-sm opacity-80">{t('inventory.vulns.coverageHelp')}</p>
      <Problem error={view.error} />
      {data && data.reports === 0 && <Notice tone="info">{data.leftOut.length ? t('inventory.vulns.month.noScans', { month: monthName(data.month, i18n.language) }) : t('inventory.vulns.noCoverage')}</Notice>}
      {data && (
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {COVERAGE_STATES.map((state: CoverageState) => <div key={state}><dt className="text-sm opacity-80">{t(`inventory.vulns.states.${state}`)}</dt><dd className="text-2xl font-semibold">{data.summary[state]}</dd></div>)}
        </dl>
      )}
      {data && data.latestScan && <p className="text-sm opacity-80">{t('inventory.vulns.meta', { reports: data.reports, month: monthName(data.month, i18n.language), when: when(data.latestScan, i18n.language) })}</p>}
      {data && data.byScope.length > 0 && (
        <Table headings={[t('inventory.vulns.kind'), t('inventory.summary.devices'), t('inventory.vulns.withScan'), t('inventory.vulns.scanners.title')]}>
          {data.byScope.map((row) => <tr key={row.scope}><td><button type="button" className="underline" onClick={() => change({ scope: row.scope })}>{t(`inventory.vulns.scopes.${row.scope}`)}</button></td><td>{row.devices}</td><td>{row.scanned}</td><td>{t(`inventory.vulns.scanners.states.${row.health}`)}</td></tr>)}
        </Table>
      )}
      {data && data.scanners.length > 0 && (
        <div>
          <h3 className="font-semibold">{t('inventory.vulns.scanners.title')}</h3>
          <Table headings={[t('inventory.vulns.scanners.task'), t('inventory.vulns.scanners.hosts'), t('inventory.vulns.scanners.usual'), t('inventory.vulns.lastScan'), t('inventory.vulns.state')]}>
            {data.scanners.map((scanner) => <tr key={scanner.taskId}><td>{scanner.taskName || scanner.taskId}</td><td>{scanner.hosts}</td><td>{scanner.usual ?? '—'}</td><td>{when(scanner.scanEnd, i18n.language)}</td><td>{t(`inventory.vulns.scanners.states.${scanner.state}`)}</td></tr>)}
          </Table>
        </div>
      )}
      {data && data.leftOut.length > 0 && (
        <details>
          <summary>{t('inventory.vulns.month.leftOut', { month: monthName(data.month, i18n.language) })} ({data.leftOut.length})</summary>
          <ul className="list-disc pl-5">{data.leftOut.map((scan) => <li key={scan.taskId}>{scan.taskName || scan.taskId} — {when(scan.scanEnd, i18n.language)}</li>)}</ul>
        </details>
      )}
      {data && data.summary.unknown > 0 && <p className="text-sm">{t('inventory.vulns.unknownHelp')}</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('inventory.vulns.search')} value={filters.q} onChange={(event) => change({ q: event.target.value })} />
        <Select label={t('inventory.vulns.state')} value={filters.state} onChange={(event) => change({ state: event.target.value })}>
          <option value="">{t('inventory.vulns.allStates')}</option>
          {COVERAGE_STATES.map((state) => <option key={state} value={state}>{t(`inventory.vulns.states.${state}`)}</option>)}
        </Select>
        <Select label={t('inventory.vulns.kind')} value={filters.scope} onChange={(event) => change({ scope: event.target.value })}>
          <option value="">{t('inventory.vulns.allStates')}</option>
          {SCOPES.map((scope) => <option key={scope} value={scope}>{t(`inventory.vulns.scopes.${scope}`)}</option>)}
        </Select>
        <Select label={t('inventory.vulns.scanners.title')} value={filters.health} onChange={(event) => change({ health: event.target.value })}>
          <option value="">{t('inventory.vulns.allStates')}</option>
          {(['healthy', 'degraded', 'incomplete', 'unknown'] as const).map((state) => <option key={state} value={state}>{t(`inventory.vulns.scanners.states.${state}`)}</option>)}
        </Select>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={filters.attention === '1'} onChange={(event) => change({ attention: event.target.checked ? '1' : '' })} />{t('inventory.vulns.attention')}</label>
      </div>
      {data && data.items.length > 0 && (
        <>
          <Table headings={[t('inventory.vulns.device'), t('inventory.kind'), t('inventory.address'), t('inventory.vulns.state'), t('inventory.vulns.lastScan'), t('inventory.vulns.open'), t('inventory.vulns.activeIn'), t('inventory.vulns.action')]}>
            {data.items.map((row) => (
              <tr key={row.key}>
                <td><button type="button" className="underline" onClick={() => setDevice(row.key)}>{row.name}</button></td><td>{t(`inventory.classes.${row.assetClass}`)}</td><td>{row.ip || '—'}</td><td>{stateName(row)}</td>
                <td>{when(row.scannedAt, i18n.language)}</td><td>{row.activeFindings}</td><td>{row.activeIn.map((source) => t(`inventory.sources.${source}`, { defaultValue: source })).join(', ') || '—'}{row.attention && <span className="block text-xs font-medium">{t('inventory.vulns.attention')}</span>}</td><td>{t(`inventory.vulns.coverageActions.${row.action}`)}</td>
              </tr>
            ))}
          </Table>
          <Pager page={page} total={data.total} size={data.pageSize} onPage={setPage} />
        </>
      )}
      {device && <DeviceWhy deviceKey={device} onClose={() => setDevice(null)} />}
      {data && data.unmatched.length > 0 && (
        <details>
          <summary>{t('inventory.vulns.unmatched')} ({data.unmatched.length})</summary>
          <ul className="list-disc pl-5">{data.unmatched.map((host) => <li key={host.ip}>{host.ip} {host.hostname}{host.reason === 'review' ? ` — ${t('inventory.vulns.reviewMatch')}` : ''}</li>)}</ul>
        </details>
      )}
    </section>
  );
}

interface DeviceView {
  row: CoveragePage['items'][number]; health: string; tasks: { taskId: string; taskName: string; state: string; hosts: number; usual: number | null; scanEnd: string }[]; evidenceDays: number;
  pin: { scope: ScopeKey; reason: string } | null;
  category: string | null; findings: { id: string; title: string; bucket: string; status: string; earlier: boolean }[];
}

/** Judge one device's scan age as another kind of device, with the reason; or go back to what its class implies. */
function Pin({ deviceKey, pin }: { deviceKey: string; pin: { scope: ScopeKey; reason: string } | null }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const [scope, setScope] = useState<string>(pin?.scope ?? '');
  const [reason, setReason] = useState(pin?.reason ?? '');
  const save = useMutation({
    mutationFn: () => api('PUT', `${base}/coverage/device/scope`, { key: deviceKey, scope: scope || null, reason }),
    onSuccess: () => void queries.invalidateQueries({ queryKey: KEY }),
  });
  return (
    <form className="mt-3 grid gap-2 sm:grid-cols-3" onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
      <Select label={t('inventory.vulns.pin.kind')} value={scope} onChange={(event) => setScope(event.target.value)}>
        <option value="">{t('inventory.vulns.automatic')}</option>
        {SCOPES.map((name) => <option key={name} value={name}>{t(`inventory.vulns.scopes.${name}`)}</option>)}
      </Select>
      <Field label={t('inventory.vulns.pin.reason')} value={reason} onChange={(event) => setReason(event.target.value)} />
      <div className="self-end"><Button type="submit" disabled={save.isPending || (scope !== '' && reason.trim().length < 3)}>{t('inventory.vulns.pin.save')}</Button></div>
      <Problem error={save.error} />
    </form>
  );
}

/** Why a device stands where it does: the report that named it, the sources that see it, how its scanner is, and what is open on it. */
function DeviceWhy({ deviceKey, onClose }: { deviceKey: string; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const data = useQuery({ queryKey: [...KEY, 'device', deviceKey], queryFn: () => api<DeviceView>('GET', `${base}/coverage/device?key=${encodeURIComponent(deviceKey)}`) });
  const view = data.data;
  const box = useRef<HTMLDivElement>(null);
  // The panel takes the keyboard when it opens, and Escape closes it.
  useEffect(() => { box.current?.focus(); box.current?.scrollIntoView({ block: 'nearest' }); }, [deviceKey]);
  return (
    <div ref={box} tabIndex={-1} onKeyDown={(event) => { if (event.key === 'Escape') onClose(); }} aria-label={t('inventory.vulns.why.title')} role="region" className="outline-none">
    <Card title={view ? view.row.name : t('inventory.vulns.why.title')}>
      <Problem error={data.error} />
      {view && (
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          <div><dt className="font-medium">{t('inventory.vulns.state')}</dt><dd>{view.row.state === 'stale' && !view.row.scannedThisMonth ? t('inventory.vulns.month.notScanned') : t(`inventory.vulns.states.${view.row.state}`)}{view.category ? ` · ${t(`inventory.exceptions.categories.${view.category}`)}` : ''}</dd></div>
          <div><dt className="font-medium">{t('inventory.vulns.lastScan')}</dt><dd>{when(view.row.scannedAt, i18n.language)} ({t('inventory.vulns.why.limit', { count: view.evidenceDays })})</dd></div>
          <div><dt className="font-medium">{t('inventory.vulns.scanners.task')}</dt><dd>{view.row.task || '—'}{view.row.reportHost ? ` · ${view.row.reportHost}` : ''}</dd></div>
          {view.row.candidates.length > 0 && <div><dt className="font-medium">{t('inventory.vulns.candidates')}</dt><dd>{view.row.candidates.join('; ')}</dd></div>}
          <div><dt className="font-medium">{t('inventory.vulns.activeIn')}</dt><dd>{view.row.activeIn.map((source) => t(`inventory.sources.${source}`, { defaultValue: source })).join(', ') || '—'}</dd></div>
          <div><dt className="font-medium">{t('inventory.vulns.scanners.title')}</dt><dd>{t(`inventory.vulns.scanners.states.${view.health}`)}: {view.tasks.map((task) => `${task.taskName} (${task.hosts}/${task.usual ?? '—'})`).join(', ') || '—'}</dd></div>
          <div><dt className="font-medium">{t('inventory.vulns.action')}</dt><dd>{t(`inventory.vulns.coverageActions.${view.row.action}`)}</dd></div>
          <div className="sm:col-span-2"><dt className="font-medium">{t('inventory.vulns.why.open')}</dt><dd>{view.findings.length ? <ul className="list-disc pl-5">{view.findings.map((finding) => <li key={finding.id}>{t(`inventory.vulns.buckets.${finding.bucket}`)} · {finding.title}{finding.earlier && ` (${t('inventory.vulns.month.earlierMark')})`}</li>)}</ul> : '—'}</dd></div>
        </dl>
      )}
      {view && <Pin deviceKey={deviceKey} pin={view.pin} />}
      <Button variant="secondary" onClick={onClose}>{t('inventory.cancel')}</Button>
    </Card>
    </div>
  );
}

interface CoverageTrendView { days: number; points: { at: string; percent: number | null; byScope: Record<string, number | null> }[]; change: number | null; warning: boolean }

/** The share of the inventory with a valid scan, over a range chosen here. */
function CoverageTrendCard() {
  const { t, i18n } = useTranslation();
  const [days, setDays] = useState(90);
  const data = useQuery({ queryKey: [...KEY, 'coverage-trend', days], queryFn: () => api<CoverageTrendView>('GET', `${base}/coverage-trend?days=${days}`) });
  const trend = data.data;
  const scopes = SCOPES.filter((scope) => trend?.points.some((point) => point.byScope[scope] != null));
  return (
    <div className="space-y-2">
      <h3 className="font-semibold">{t('inventory.vulns.coverageTrend.title')}</h3>
      <Select label={t('inventory.vulns.coverageTrend.range')} value={String(days)} onChange={(event) => setDays(Number(event.target.value))}>
        {[7, 30, 90, 180, 365].map((option) => <option key={option} value={option}>{t('inventory.vulns.coverageTrend.lastDays', { count: option })}</option>)}
      </Select>
      <Problem error={data.error} />
      {trend && trend.points.length === 0 && <p>{t('inventory.vulns.coverageTrend.none')}</p>}
      {trend && trend.change !== null && <p className={trend.warning ? 'font-medium' : ''}>{t('inventory.vulns.coverageTrend.change', { value: trend.change > 0 ? `+${trend.change}` : trend.change })}{trend.warning ? ` — ${t('inventory.vulns.coverageTrend.warning')}` : ''}</p>}
      {trend && trend.points.length > 0 && (
        <Table headings={[t('inventory.vulns.coverageTrend.date'), t('inventory.vulns.coverageTrend.all'), ...scopes.map((scope) => t(`inventory.vulns.scopes.${scope}`))]}>
          {trend.points.map((point) => (
            <tr key={point.at}><td>{when(point.at, i18n.language)}</td><td>{point.percent ?? '—'}%</td>{scopes.map((scope) => <td key={scope}>{point.byScope[scope] ?? '—'}{point.byScope[scope] != null ? '%' : ''}</td>)}</tr>
          ))}
        </Table>
      )}
    </div>
  );
}

interface SummaryView {
  classes: { scope: string; state: 'healthy' | 'attention' | 'critical'; devices: number; coverage: number | null; stale: number; scannerIssues: number; criticalHigh: number; overdue: number }[];
  observations: { code: string; value: number }[];
  summary: { coverage: number | null; openCriticalHigh: number; overdue: number; risksEndingIn30: number; reopenRate: number | null };
}

/** The few numbers an executive reads, what is worth saying first, and how each kind of device stands. */
function Executive() {
  const { t } = useTranslation();
  const data = useQuery({ queryKey: [...KEY, 'summary'], queryFn: () => api<SummaryView>('GET', `${base}/summary`) });
  const view = data.data;
  const numbers = view && [
    ['coverage', view.summary.coverage === null ? '—' : `${view.summary.coverage}%`], ['openCriticalHigh', view.summary.openCriticalHigh], ['overdue', view.summary.overdue],
    ['risksEndingIn30', view.summary.risksEndingIn30], ['reopenRate', view.summary.reopenRate === null ? '—' : `${view.summary.reopenRate}%`],
  ] as const;
  return (
    <div className="space-y-3">
      <h3 className="font-semibold">{t('inventory.vulns.executive.title')}</h3>
      <Problem error={data.error} />
      {numbers && (
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {numbers.map(([key, value]) => <div key={key}><dt className="text-sm opacity-80" title={t(`inventory.vulns.executive.defs.${key}`)}>{t(`inventory.vulns.executive.metrics.${key}`)}</dt><dd className="text-2xl font-semibold">{value}</dd></div>)}
        </dl>
      )}
      {view && view.observations.length > 0 && <ul className="list-disc pl-5">{view.observations.map((entry) => <li key={entry.code}>{t(`inventory.vulns.executive.notes.${entry.code}`, { value: entry.value })}</li>)}</ul>}
      {view && view.classes.length > 0 && (
        <Table headings={[t('inventory.kind'), t('inventory.vulns.state'), t('inventory.vulns.executive.devices'), t('inventory.vulns.executive.metrics.coverage'), t('inventory.vulns.executive.metrics.openCriticalHigh'), t('inventory.vulns.executive.metrics.overdue')]}>
          {view.classes.map((entry) => (
            <tr key={entry.scope}><td>{t(`inventory.vulns.scopes.${entry.scope}`)}</td><td>{t(`inventory.vulns.executive.states.${entry.state}`)}</td><td>{entry.devices}</td><td>{entry.coverage ?? '—'}%</td><td>{entry.criticalHigh}</td><td>{entry.overdue}</td></tr>
          ))}
        </Table>
      )}
      <p><a className="underline" href={`${base}/analysis.csv`}>{t('inventory.vulns.executive.csv')}</a></p>
    </div>
  );
}

interface RecurringRow { key: string; name: string; category: string; count: number; firstAt: string; latestAt: string; stillUncovered: boolean }
interface ScannerHistory { days: number; scopes: { scope: string; snapshots: number; healthy: number; degraded: number; incomplete: number; unknown: number }[] }

/** Devices that keep coming back without a valid scan, and how often each kind of device could be trusted. */
function RecurringCard() {
  const { t, i18n } = useTranslation();
  const rows = useQuery({ queryKey: [...KEY, 'recurring'], queryFn: () => api<RecurringRow[]>('GET', `${base}/recurring-exceptions?days=90`) });
  const history = useQuery({ queryKey: [...KEY, 'scanner-history'], queryFn: () => api<ScannerHistory>('GET', `${base}/scanner-history?days=90`) });
  return (
    <div className="space-y-2">
      <h3 className="font-semibold">{t('inventory.vulns.recurring.title')}</h3>
      <p className="text-sm opacity-80">{t('inventory.vulns.recurring.help')}</p>
      <Problem error={rows.error ?? history.error} />
      {rows.data && rows.data.length === 0 && <p>{t('inventory.vulns.recurring.none')}</p>}
      {rows.data && rows.data.length > 0 && (
        <Table headings={[t('inventory.vulns.device'), t('inventory.exceptions.category'), t('inventory.vulns.recurring.times'), t('inventory.vulns.recurring.first'), t('inventory.vulns.recurring.now')]}>
          {rows.data.map((row) => (
            <tr key={`${row.key}|${row.category}`}><td>{row.name}</td><td>{t(`inventory.exceptions.categories.${row.category}`)}</td><td>{row.count}</td><td>{when(row.firstAt, i18n.language)}</td><td>{row.stillUncovered ? t('inventory.vulns.recurring.yes') : t('inventory.vulns.recurring.no')}</td></tr>
          ))}
        </Table>
      )}
      {history.data && history.data.scopes.length > 0 && (
        <Table headings={[t('inventory.vulns.kind'), t('inventory.vulns.recurring.reports'), t('inventory.vulns.scanners.states.healthy'), t('inventory.vulns.scanners.states.degraded'), t('inventory.vulns.scanners.states.incomplete'), t('inventory.vulns.scanners.states.unknown')]}>
          {history.data.scopes.map((row) => (
            <tr key={row.scope}><td>{t(`inventory.vulns.scopes.${row.scope}`)}</td><td>{row.snapshots}</td><td>{row.healthy}</td><td>{row.degraded}</td><td>{row.incomplete}</td><td>{row.unknown}</td></tr>
          ))}
        </Table>
      )}
    </div>
  );
}

function Analysis() {
  const { t } = useTranslation();
  const data = useQuery({ queryKey: [...KEY, 'analytics'], queryFn: () => api<Analytics>('GET', `${base}/analytics`) });
  const analytics = data.data;
  const states = ['overdue', 'due_soon', 'on_track', 'paused'] as const;
  return (
    <section className="space-y-4">
      <Problem error={data.error} />
      {analytics && (
        <>
          <Executive />
          <CoverageTrendCard />
          <RecurringCard />
          <h3 className="font-semibold">{t('inventory.vulns.trend')}</h3>
          {analytics.trend.length === 0 ? <p>{t('inventory.vulns.noReports')}</p> : <Trend points={analytics.trend} />}
          <Bars title={t('inventory.vulns.aging')} items={[
            { label: t('inventory.vulns.age.upTo30'), value: analytics.aging.upTo30 }, { label: t('inventory.vulns.age.upTo90'), value: analytics.aging.upTo90 },
            { label: t('inventory.vulns.age.upTo180'), value: analytics.aging.upTo180 }, { label: t('inventory.vulns.age.over180'), value: analytics.aging.over180 },
          ]} />
          <div>
            <h3 className="font-semibold">{t('inventory.vulns.reopenTitle')}</h3>
            <p>{analytics.reopen.rate === null ? t('inventory.vulns.reopenNone') : t('inventory.vulns.reopenRate', { reopened: analytics.reopen.reopened, fixed: analytics.reopen.fixed, rate: analytics.reopen.rate })}</p>
            {analytics.reopen.hosts.length > 0 && <p className="text-sm">{t('inventory.vulns.reopenHosts')}: {analytics.reopen.hosts.map((entry) => `${entry.name} (${entry.count})`).join(', ')}</p>}
            {analytics.reopen.oids.length > 0 && <p className="text-sm">{t('inventory.vulns.reopenOids')}: {analytics.reopen.oids.map((entry) => `${entry.name} (${entry.count})`).join(', ')}</p>}
          </div>
          <Bars title={t('inventory.vulns.calendar.title')} items={(['overdue', 'within7', 'within30', 'within60', 'later', 'pending'] as const).map((key) => ({ label: t(`inventory.vulns.calendar.${key}`), value: analytics.riskCalendar[key] }))} />
          <div>
            <h3 className="font-semibold">{t('inventory.vulns.slaTable')}</h3>
            <Table headings={[t('inventory.vulns.bucket'), ...states.map((state) => t(`inventory.vulns.slas.${state}`))]}>
              {BUCKETS.map((bucket) => <tr key={bucket}><td>{t(`inventory.vulns.buckets.${bucket}`)}</td>{states.map((state) => <td key={state}>{analytics.sla[bucket][state]}</td>)}</tr>)}
            </Table>
          </div>
          <div>
            <h3 className="font-semibold">{t('inventory.vulns.fixTable')}</h3>
            <Table headings={[t('inventory.vulns.bucket'), t('inventory.vulns.fixed'), t('inventory.vulns.meanDays'), t('inventory.vulns.withinTerm')]}>
              {BUCKETS.map((bucket) => {
                const row = analytics.remediation[bucket];
                return <tr key={bucket}><td>{t(`inventory.vulns.buckets.${bucket}`)}</td><td>{row.count}</td><td>{row.meanDays ?? '—'}</td><td>{row.count ? `${row.withinTerm}/${row.count}` : '—'}</td></tr>;
              })}
            </Table>
          </div>
        </>
      )}
    </section>
  );
}

function Reports({ canUpload }: { canUpload: boolean }) {
  const { t, i18n } = useTranslation();
  const queries = useQueryClient();
  const [message, setMessage] = useState<ReportInfo & { alreadyLoaded: boolean } | null>(null);
  const reports = useQuery({ queryKey: [...KEY, 'reports'], queryFn: () => api<ReportInfo[]>('GET', `${base}/reports`) });
  const send = useMutation({
    mutationFn: (file: File) => upload<ReportInfo & { alreadyLoaded: boolean }>(`${base}/reports`, file),
    onSuccess: (result) => { setMessage(result); void queries.invalidateQueries({ queryKey: KEY }); },
  });
  return (
    <section className="space-y-3">
      <p className="text-sm opacity-80">{t('inventory.vulns.uploadHelp')}</p>
      {canUpload && (
        <label className="inline-block cursor-pointer underline">
          {t('inventory.vulns.upload')}
          <input type="file" accept=".xml,text/xml" className="sr-only" aria-label={t('inventory.vulns.upload')} onChange={(event) => { const file = event.target.files?.[0]; setMessage(null); if (file) send.mutate(file); event.target.value = ''; }} />
        </label>
      )}
      <Problem error={send.error ?? reports.error} />
      {message && (
        <Notice tone="success">
          <p>{message.alreadyLoaded ? t('inventory.vulns.already') : t('inventory.vulns.loaded')}</p>
          {!message.alreadyLoaded && <ul>{Object.entries(message.outcome).filter(([key, value]) => value > 0 && key !== 'results').map(([key, value]) => <li key={key}>{value} {t(`inventory.vulns.outcome.${key}`, { defaultValue: key })}</li>)}</ul>}
        </Notice>
      )}
      {reports.data && reports.data.length === 0 && <p>{t('inventory.vulns.noReports')}</p>}
      {reports.data && reports.data.length > 0 && (
        <Table headings={[t('inventory.vulns.task'), t('inventory.vulns.scanned'), t('inventory.vulns.hosts'), t('inventory.vulns.results'), t('inventory.vulns.duration'), t('inventory.vulns.file'), t('inventory.vulns.by')]}>
          {reports.data.map((report) => (
            <tr key={report.id}>
              <td>{report.taskName || report.taskId}</td><td>{when(report.scanEnd, i18n.language)}</td>
              <td>{report.hosts}{!report.hostsComplete && <span title={t('inventory.vulns.hostsIncomplete')}> ⚠</span>}</td>
              <td>{report.resultCount}{report.severity.critical !== undefined && <span className="block text-xs opacity-70">{(['critical', 'high', 'medium', 'low', 'log'] as const).map((key) => `${t(`inventory.vulns.severityShort.${key}`)} ${report.severity[key] ?? 0}`).join(' · ')}</span>}</td>
              <td>{report.durationSeconds === null ? '—' : t('inventory.vulns.minutes', { count: Math.max(1, Math.round(report.durationSeconds / 60)) })}</td><td>{report.fileName}</td><td>{report.uploadedBy}</td>
            </tr>
          ))}
        </Table>
      )}
    </section>
  );
}

export function VulnerabilitiesPage({ permissions }: { permissions: string[] }) {
  const { t } = useTranslation();
  const [view, setView] = useState<'findings' | 'coverage' | 'analytics' | 'reports'>('findings');
  return (
    <Page title={t('inventory.title')}>
      <Tabs permissions={permissions} current="/inventory/vulnerabilities" />
      <h2 className="text-lg font-semibold">{t('inventory.vulns.title')}</h2>
      <ReportLink label={t('inventory.vulns.download')} />
      <div role="group" aria-label={t('inventory.vulns.title')} className="flex gap-3">
        {(['findings', 'coverage', 'analytics', 'reports'] as const).map((name) => <button key={name} type="button" className={`underline ${view === name ? 'font-semibold' : ''}`} aria-pressed={view === name} onClick={() => setView(name)}>{t(`inventory.vulns.${name}`)}</button>)}
      </div>
      {view === 'findings' && <Findings permissions={permissions} />}
      {view === 'coverage' && <><Coverage /><ExceptionRules canManage={permissions.includes('inventory.manage')} canWrite={permissions.includes('inventory.notes.write')} /></>}
      {view === 'analytics' && <Analysis />}
      {view === 'reports' && <Reports canUpload={permissions.includes('inventory.vulns.upload')} />}
    </Page>
  );
}
