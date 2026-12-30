import { api, Badge, Button, ChoiceTile, EmptyState, Field, FilterFold, Notice, Page, Pill, Select, Table, Split } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type Bucket, BUCKETS, type FindingPage } from '../model.js';
import { Analysis } from './analysis.js';
import { monthName, Pager, Problem, ReportLink, Tabs } from './common.js';
import { Coverage } from './coverage.js';
import { base, FindingPanel, KEY, SEVERITY_TONE, SLA_TONE, usePeople } from './finding.js';
import { Scans } from './scans.js';

const STATUS_NAMES = ['OPEN', 'ASSIGNED', 'IN_REMEDIATION', 'PENDING_VALIDATION', 'REMEDIATED', 'RISK_ACCEPTED', 'REOPENED', 'EXCLUDED_BY_POLICY'] as const;
const SLA_NAMES = ['overdue', 'due_soon', 'on_track', 'paused', 'closed'] as const;
const NONE = { q: '', status: '', bucket: '' as Bucket | '', sla: '', assignee: '', period: '' };

function Findings({ permissions }: { permissions: string[] }) {
  const { t, i18n } = useTranslation();
  const [filters, setFilters] = useState(NONE);
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const query = new URLSearchParams({ ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)), page: String(page) }).toString();
  const list = useQuery({ queryKey: [...KEY, 'findings', query], queryFn: () => api<FindingPage>('GET', `${base}/findings?${query}`), placeholderData: (previous) => previous });
  const people = usePeople();
  const change = (changes: Partial<typeof filters>) => { setPage(1); setFilters((current) => ({ ...current, ...changes })); };
  const show = (id: string) => { opener.current = document.activeElement as HTMLElement | null; setOpen(id); };
  const data = list.data;
  if (!data) return <Problem error={list.error} />;
  const { summary } = data;
  const pages = Math.max(1, Math.ceil(data.total / data.pageSize));
  // The quick views; each sets what the others set, so that one is pressed at a time.
  const view = (changes: Partial<typeof filters>) => change({ status: '', sla: '', assignee: '', ...changes });
  const views = [
    { key: 'all', count: summary.open, on: !filters.status && !filters.sla && !filters.assignee, set: () => view({}) },
    { key: 'late', count: summary.overdue, on: filters.sla === 'overdue', set: () => view({ sla: 'overdue' }) },
    { key: 'nobody', count: summary.unassigned, on: filters.assignee === 'none', set: () => view({ assignee: 'none' }) },
    { key: 'confirm', count: summary.byStatus.PENDING_VALIDATION ?? 0, on: filters.status === 'PENDING_VALIDATION', set: () => view({ status: 'PENDING_VALIDATION' }) },
    { key: 'accepted', count: summary.byStatus.RISK_ACCEPTED ?? 0, on: filters.status === 'RISK_ACCEPTED', set: () => view({ status: 'RISK_ACCEPTED' }) },
  ];
  return (
    <>
      <p className="text-sm opacity-80">{t('inventory.vulns.month.rule', { month: monthName(data.month, i18n.language) })}</p>
      {summary.earlierOpen > 0 && filters.period !== 'earlier' && (
        <Notice tone="info">{t('inventory.vulns.month.earlierOpen', { count: summary.earlierOpen })} <button type="button" className="underline" onClick={() => change({ period: 'earlier' })}>{t('inventory.vulns.month.see')}</button></Notice>
      )}
      <div role="group" aria-label={t('inventory.vulns.bucket')} className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))]">
        {(['', ...BUCKETS] as const).map((bucket) => (
          <ChoiceTile key={bucket} icon={bucket ? 'shield' : 'modules'} pressed={filters.bucket === bucket} onClick={() => change({ bucket })}>
            <strong className="block text-xl leading-6">{bucket ? summary.byBucket[bucket] ?? 0 : summary.open}</strong> <span className="block text-sm">{t(`inventory.vulns.summary.${bucket || 'open'}`)}</span>
          </ChoiceTile>
        ))}
      </div>
      <Split name="inventory.vulnerabilities" open={Boolean(open)}>
        <section aria-label={t('inventory.vulns.findings')} className="min-w-0 space-y-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <Field type="search" label={t('inventory.vulns.search')} placeholder={t('inventory.vulns.searchHint')} value={filters.q} onChange={(event) => change({ q: event.target.value })} />
          <div role="group" aria-label={t('inventory.views.title')} className="flex flex-wrap gap-2">
            {views.map((entry) => <Pill key={entry.key} pressed={entry.on} onClick={entry.set}>{t(`inventory.vulns.views.${entry.key}`)} ({entry.count})</Pill>)}
          </div>
          <FilterFold label={t('inventory.moreFilters')} active={[filters.status, filters.sla, filters.assignee, filters.period].filter(Boolean).length}>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Select label={t('inventory.vulns.status')} value={filters.status} onChange={(event) => change({ status: event.target.value })}>
                <option value="">{t('inventory.vulns.anyStatus')}</option>
                {STATUS_NAMES.map((name) => <option key={name} value={name}>{t(`inventory.vulns.statuses.${name}`)}</option>)}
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
          </FilterFold>
          <Problem error={list.error} />
          {data.total === 0 && <EmptyState text={t('inventory.vulns.none')} action={query !== 'page=1' && <Button variant="secondary" onClick={() => change(NONE)}>{t('inventory.vulns.clearFilters')}</Button>} />}
          {data.total > 0 && data.items.length === 0 && <Button variant="secondary" onClick={() => setPage(pages)}>{t('inventory.lastPage')}</Button>}
          {data.items.length > 0 && (
            <Table headings={[t('inventory.vulns.bucket'), t('inventory.vulns.finding'), t('inventory.vulns.device'), t('inventory.vulns.status'), t('inventory.vulns.due'), t('inventory.vulns.person')]}>
              {data.items.map((finding) => (
                <tr key={finding.id} className={finding.id === open ? 'bg-blue-50 dark:bg-blue-950/50' : undefined}>
                  <td><Badge tone={SEVERITY_TONE[finding.bucket]}>{t(`inventory.vulns.buckets.${finding.bucket}`)}</Badge></td>
                  <td><button type="button" className="text-left font-semibold text-blue-700 underline dark:text-blue-300" aria-expanded={finding.id === open} onClick={() => show(finding.id)}>{finding.title}</button></td>
                  <td>{finding.hostname || finding.assetKey}{!finding.inInventory && <span className="block text-xs opacity-80">{t('inventory.vulns.notInInventory')}</span>}</td>
                  <td>{t(`inventory.vulns.statuses.${finding.status}`)}</td>
                  <td><Badge tone={SLA_TONE[finding.sla.state]}>{t(`inventory.vulns.slas.${finding.sla.state}`)}</Badge> <span className="whitespace-nowrap">{new Date(finding.sla.dueAt).toLocaleDateString(i18n.language)}</span></td>
                  <td>{finding.assigneeName ?? t('inventory.vulns.nobody')}</td>
                </tr>
              ))}
            </Table>
          )}
          <Pager page={page} pages={pages} onPage={setPage} />
        </section>
        {open && <FindingPanel key={open} id={open} permissions={permissions} onClose={() => { setOpen(null); opener.current?.focus(); }} />}
      </Split>
    </>
  );
}

const VIEWS = ['findings', 'coverage', 'analytics', 'reports'] as const;

export function VulnerabilitiesPage({ permissions }: { permissions: string[] }) {
  const { t } = useTranslation();
  const [view, setView] = useState<(typeof VIEWS)[number]>('findings');
  return (
    <Page wide title={t('inventory.title')}>
      <Tabs permissions={permissions} current="/inventory/vulnerabilities" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label={t('inventory.vulns.title')} className="flex flex-wrap gap-2">
          {VIEWS.map((name) => <Pill key={name} pressed={view === name} onClick={() => setView(name)}>{t(`inventory.vulns.${name}`)}</Pill>)}
        </div>
        <ReportLink label={t('inventory.vulns.download')} />
      </div>
      {view === 'findings' && <Findings permissions={permissions} />}
      {view === 'coverage' && <Coverage canWrite={permissions.includes('inventory.notes.write')} />}
      {view === 'analytics' && <Analysis />}
      {view === 'reports' && <Scans canUpload={permissions.includes('inventory.vulns.upload')} />}
    </Page>
  );
}
