import { api, Badge, Boxes, Card, Select, Table } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Analytics } from '../analytics.js';
import { BUCKETS } from '../model.js';
import { SCOPES } from '../scanner-health.js';
import { Bars, Trend } from './charts.js';
import { Problem, when } from './common.js';
import { base, KEY } from './finding.js';

interface CoverageTrendView { days: number; points: { at: string; percent: number | null; byScope: Record<string, number | null> }[]; change: number | null; warning: boolean }

/** The share of the inventory with a valid scan, over a range chosen here. */
function CoverageTrendCard() {
  const { t, i18n } = useTranslation();
  const [days, setDays] = useState(90);
  const data = useQuery({ queryKey: [...KEY, 'coverage-trend', days], queryFn: () => api<CoverageTrendView>('GET', `${base}/coverage-trend?days=${days}`) });
  const trend = data.data;
  const scopes = SCOPES.filter((scope) => trend?.points.some((point) => point.byScope[scope] != null));
  return (
    <Card title={t('inventory.vulns.coverageTrend.title')}>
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
    </Card>
  );
}

interface SummaryView {
  classes: { scope: string; state: 'healthy' | 'attention' | 'critical'; devices: number; coverage: number | null; stale: number; scannerIssues: number; criticalHigh: number; overdue: number }[];
  observations: { code: string; value: number }[];
  summary: { coverage: number | null; openCriticalHigh: number; overdue: number; risksEndingIn30: number; reopenRate: number | null };
}

const STATE_TONE = { healthy: 'ok', attention: 'warn', critical: 'bad' } as const;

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
    <Card title={t('inventory.vulns.executive.title')}>
      <Problem error={data.error} />
      {numbers && (
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {numbers.map(([key, value]) => <div key={key} className="flex flex-col"><dt className="text-sm font-medium">{t(`inventory.vulns.executive.metrics.${key}`)}</dt><dd className="order-first text-2xl font-semibold">{value}</dd><dd className="text-xs opacity-80">{t(`inventory.vulns.executive.defs.${key}`)}</dd></div>)}
        </dl>
      )}
      {view && view.observations.length > 0 && <ul className="list-disc pl-5">{view.observations.map((entry) => <li key={entry.code}>{t(`inventory.vulns.executive.notes.${entry.code}`, { value: entry.value })}</li>)}</ul>}
      {view && view.classes.length > 0 && (
        <Table headings={[t('inventory.kind'), t('inventory.vulns.state'), t('inventory.vulns.executive.devices'), t('inventory.vulns.executive.metrics.coverage'), t('inventory.vulns.executive.metrics.openCriticalHigh'), t('inventory.vulns.executive.metrics.overdue')]}>
          {view.classes.map((entry) => (
            <tr key={entry.scope}><td>{t(`inventory.vulns.scopes.${entry.scope}`)}</td><td><Badge tone={STATE_TONE[entry.state]}>{t(`inventory.vulns.executive.states.${entry.state}`)}</Badge></td><td>{entry.devices}</td><td>{entry.coverage ?? '—'}%</td><td>{entry.criticalHigh}</td><td>{entry.overdue}</td></tr>
          ))}
        </Table>
      )}
      <p><a className="underline" href={`${base}/analysis.csv`}>{t('inventory.vulns.executive.csv')}</a></p>
    </Card>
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
    <Card title={t('inventory.vulns.recurring.title')}>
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
    </Card>
  );
}

/** How the work is going, from the few numbers that matter to every detail. */
export function Analysis() {
  const { t } = useTranslation();
  const data = useQuery({ queryKey: [...KEY, 'analytics'], queryFn: () => api<Analytics>('GET', `${base}/analytics`) });
  const analytics = data.data;
  const states = ['overdue', 'due_soon', 'on_track', 'paused'] as const;
  return (
    <>
      <Problem error={data.error} />
      {analytics && (
        <Boxes name="inventory.analysis">
          <Executive />
          <Card title={t('inventory.vulns.trend')}>{analytics.trend.length === 0 ? <p>{t('inventory.vulns.noReports')}</p> : <Trend points={analytics.trend} />}</Card>
          <Boxes name="inventory.analysis.tables" className="grid items-start gap-4 xl:grid-cols-2">
            <Card title={t('inventory.vulns.aging')}>
              <Bars title={t('inventory.vulns.aging')} items={[
                { label: t('inventory.vulns.age.upTo30'), value: analytics.aging.upTo30 }, { label: t('inventory.vulns.age.upTo90'), value: analytics.aging.upTo90 },
                { label: t('inventory.vulns.age.upTo180'), value: analytics.aging.upTo180 }, { label: t('inventory.vulns.age.over180'), value: analytics.aging.over180 },
              ]} />
            </Card>
            <Card title={t('inventory.vulns.calendar.title')}>
              <Bars title={t('inventory.vulns.calendar.title')} items={(['overdue', 'within7', 'within30', 'within60', 'later', 'pending'] as const).map((key) => ({ label: t(`inventory.vulns.calendar.${key}`), value: analytics.riskCalendar[key] }))} />
            </Card>
            <Card title={t('inventory.vulns.slaTable')}>
              <Table headings={[t('inventory.vulns.bucket'), ...states.map((state) => t(`inventory.vulns.slas.${state}`))]}>
                {BUCKETS.map((bucket) => <tr key={bucket}><td>{t(`inventory.vulns.buckets.${bucket}`)}</td>{states.map((state) => <td key={state}>{analytics.sla[bucket][state]}</td>)}</tr>)}
              </Table>
            </Card>
            <Card title={t('inventory.vulns.fixTable')}>
              <Table headings={[t('inventory.vulns.bucket'), t('inventory.vulns.fixed'), t('inventory.vulns.meanDays'), t('inventory.vulns.withinTerm')]}>
                {BUCKETS.map((bucket) => {
                  const row = analytics.remediation[bucket];
                  return <tr key={bucket}><td>{t(`inventory.vulns.buckets.${bucket}`)}</td><td>{row.count}</td><td>{row.meanDays ?? '—'}</td><td>{row.count ? `${row.withinTerm}/${row.count}` : '—'}</td></tr>;
                })}
              </Table>
            </Card>
          </Boxes>
          <Card title={t('inventory.vulns.reopenTitle')}>
            <p>{analytics.reopen.rate === null ? t('inventory.vulns.reopenNone') : t('inventory.vulns.reopenRate', { reopened: analytics.reopen.reopened, fixed: analytics.reopen.fixed, rate: analytics.reopen.rate })}</p>
            {analytics.reopen.hosts.length > 0 && <p className="text-sm">{t('inventory.vulns.reopenHosts')}: {analytics.reopen.hosts.map((entry) => `${entry.name} (${entry.count})`).join(', ')}</p>}
            {analytics.reopen.oids.length > 0 && <p className="text-sm">{t('inventory.vulns.reopenOids')}: {analytics.reopen.oids.map((entry) => `${entry.name} (${entry.count})`).join(', ')}</p>}
          </Card>
          <CoverageTrendCard />
          <RecurringCard />
        </Boxes>
      )}
    </>
  );
}
