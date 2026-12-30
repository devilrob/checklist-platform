import { api, Badge, Button, ChoiceTile, EmptyState, Field, FilterFold, type IconName, Notice, Pill, Select, SidePanel, Table, Split } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type CoveragePage, type CoverageRow, type CoverageState, COVERAGE_STATES } from '../model.js';
import { SCOPES, type ScopeKey } from '../scanner-health.js';
import { Check, monthName, Pager, Problem, when } from './common.js';
import { CoverageNotes } from './exceptions.js';
import { base, KEY, SEVERITY_TONE } from './finding.js';

const HEALTH_TONE = { healthy: 'ok', degraded: 'warn', incomplete: 'bad', unknown: 'neutral' } as const;
const STATE_TONE = { clean: 'ok', findings: 'warn', stale: 'warn', not_scanned: 'bad', unknown: 'neutral' } as const;
const STATE_ICONS: Record<CoverageState, IconName> = { clean: 'check', findings: 'shield', stale: 'calendar', not_scanned: 'cross', unknown: 'help' };
const NONE = { q: '', state: '' as CoverageState | '', scope: '', health: '', attention: '' };

/** Old within the month and not scanned in it are both "stale", but they are told apart. */
function State({ row }: { row: CoverageRow }) {
  const { t } = useTranslation();
  return <Badge tone={STATE_TONE[row.state]}>{t(row.state === 'stale' && !row.scannedThisMonth ? 'inventory.vulns.month.notScanned' : `inventory.vulns.states.${row.state}`)}</Badge>;
}

/** Which devices were scanned this month, and what to do about the ones that were not. */
export function Coverage({ canWrite }: { canWrite: boolean }) {
  const { t, i18n } = useTranslation();
  const [filters, setFilters] = useState(NONE);
  const [page, setPage] = useState(1);
  const [device, setDevice] = useState<string | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const query = new URLSearchParams({ ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)), page: String(page) }).toString();
  const view = useQuery({ queryKey: [...KEY, 'coverage', query], queryFn: () => api<CoveragePage>('GET', `${base}/coverage?${query}`), placeholderData: (previous) => previous });
  const data = view.data;
  const change = (changes: Partial<typeof filters>) => { setPage(1); setFilters((current) => ({ ...current, ...changes })); };
  const show = (key: string) => { opener.current = document.activeElement as HTMLElement | null; setDevice(key); };
  if (!data) return <Problem error={view.error} />;
  const month = monthName(data.month, i18n.language);
  const pages = Math.max(1, Math.ceil(data.total / data.pageSize));
  const everyone = COVERAGE_STATES.reduce((sum, state) => sum + data.summary[state], 0);
  return (
    <>
      <p className="text-sm opacity-80">{t('inventory.vulns.coverageHelp')} {data.latestScan && t('inventory.vulns.meta', { reports: data.reports, month, when: when(data.latestScan, i18n.language) })}</p>
      {data.reports === 0 && <Notice tone="info">{data.leftOut.length ? t('inventory.vulns.month.noScans', { month }) : t('inventory.vulns.noCoverage')}</Notice>}
      <CoverageNotes canWrite={canWrite} />
      <div role="group" aria-label={t('inventory.vulns.state')} className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(11rem,1fr))]">
        {(['', ...COVERAGE_STATES] as const).map((state) => (
          <ChoiceTile key={state} icon={state ? STATE_ICONS[state] : 'modules'} pressed={filters.state === state} onClick={() => change({ state })}>
            <strong className="block text-xl leading-6">{state ? data.summary[state] : everyone}</strong> <span className="block text-sm">{t(state ? `inventory.vulns.states.${state}` : 'inventory.views.all')}</span>
          </ChoiceTile>
        ))}
      </div>
      {data.summary.unknown > 0 && <p className="text-sm">{t('inventory.vulns.unknownHelp')}</p>}
      <Split name="inventory.coverage" open={Boolean(device)}>
        <section aria-label={t('inventory.vulns.coverage')} className="min-w-0 space-y-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <Field type="search" label={t('inventory.vulns.search')} value={filters.q} onChange={(event) => change({ q: event.target.value })} />
          {data.byScope.length > 0 && (
            <div role="group" aria-label={t('inventory.vulns.kind')} className="flex flex-wrap gap-2">
              <Pill pressed={!filters.scope} onClick={() => change({ scope: '' })}>{t('inventory.kindNames.all')}</Pill>
              {data.byScope.map((row) => <Pill key={row.scope} pressed={filters.scope === row.scope} onClick={() => change({ scope: row.scope })}>{t(`inventory.vulns.scopes.${row.scope}`)} ({t('inventory.vulns.ofTotal', { scanned: row.scanned, total: row.devices })})</Pill>)}
            </div>
          )}
          <FilterFold label={t('inventory.moreFilters')} active={[filters.health, filters.attention].filter(Boolean).length}>
            <div className="grid items-end gap-3 sm:grid-cols-2">
              <Select label={t('inventory.vulns.scanners.title')} value={filters.health} onChange={(event) => change({ health: event.target.value })}>
                <option value="">{t('inventory.vulns.allStates')}</option>
                {(['healthy', 'degraded', 'incomplete', 'unknown'] as const).map((state) => <option key={state} value={state}>{t(`inventory.vulns.scanners.states.${state}`)}</option>)}
              </Select>
              <Check label={t('inventory.vulns.attention')} checked={filters.attention === '1'} onChange={(value) => change({ attention: value ? '1' : '' })} />
            </div>
          </FilterFold>
          <Problem error={view.error} />
          {data.total === 0 && <EmptyState text={t('inventory.none')} action={query !== 'page=1' && <Button variant="secondary" onClick={() => change(NONE)}>{t('inventory.showAll')}</Button>} />}
          {data.total > 0 && data.items.length === 0 && <Button variant="secondary" onClick={() => setPage(pages)}>{t('inventory.lastPage')}</Button>}
          {data.items.length > 0 && (
            <Table headings={[t('inventory.vulns.device'), t('inventory.address'), t('inventory.vulns.state'), t('inventory.vulns.lastScan'), t('inventory.vulns.open'), t('inventory.vulns.action')]}>
              {data.items.map((row) => (
                <tr key={row.key} className={row.key === device ? 'bg-blue-50 dark:bg-blue-950/50' : undefined}>
                  <td><button type="button" className="font-semibold text-blue-700 underline dark:text-blue-300" aria-expanded={row.key === device} onClick={() => show(row.key)}>{row.name}</button><span className="block text-xs opacity-80">{t(`inventory.classes.${row.assetClass}`)}</span></td>
                  <td>{row.ip || '—'}</td><td><State row={row} /></td><td>{when(row.scannedAt, i18n.language)}</td><td>{row.activeFindings}</td>
                  <td>{t(`inventory.vulns.coverageActions.${row.action}`)}{row.attention && <span className="block text-xs font-medium">{t('inventory.vulns.attention')}</span>}</td>
                </tr>
              ))}
            </Table>
          )}
          <Pager page={page} pages={pages} onPage={setPage} />
        </section>
        {device && <DevicePanel key={device} deviceKey={device} onClose={() => { setDevice(null); opener.current?.focus(); }} />}
      </Split>
      <details className="rounded-lg border border-slate-200 bg-white p-4 text-sm dark:border-slate-800 dark:bg-slate-900">
        <summary className="cursor-pointer font-medium">{t('inventory.vulns.scanDetails')}</summary>
        <div className="space-y-4 pt-3">
          {data.scanners.length > 0 && (
            <Table headings={[t('inventory.vulns.scanners.task'), t('inventory.vulns.scanners.hosts'), t('inventory.vulns.scanners.usual'), t('inventory.vulns.lastScan'), t('inventory.vulns.scanners.title')]}>
              {data.scanners.map((scanner) => <tr key={scanner.taskId}><td>{scanner.taskName || scanner.taskId}</td><td>{scanner.hosts}</td><td>{scanner.usual ?? '—'}</td><td>{when(scanner.scanEnd, i18n.language)}</td><td><Badge tone={HEALTH_TONE[scanner.state]}>{t(`inventory.vulns.scanners.states.${scanner.state}`)}</Badge></td></tr>)}
            </Table>
          )}
          {data.leftOut.length > 0 && <div><h3 className="font-semibold">{t('inventory.vulns.month.leftOut', { month })}</h3><ul className="list-disc pl-5">{data.leftOut.map((scan) => <li key={scan.taskId}>{scan.taskName || scan.taskId} — {when(scan.scanEnd, i18n.language)}</li>)}</ul></div>}
          {data.unmatched.length > 0 && <div><h3 className="font-semibold">{t('inventory.vulns.unmatched')} ({data.unmatched.length})</h3><ul className="list-disc pl-5">{data.unmatched.map((host) => <li key={host.ip}>{host.ip} {host.hostname}{host.reason === 'review' ? ` — ${t('inventory.vulns.reviewMatch')}` : ''}</li>)}</ul></div>}
          {!data.scanners.length && !data.leftOut.length && !data.unmatched.length && <p>{t('inventory.vulns.noReports')}</p>}
        </div>
      </details>
    </>
  );
}

interface DeviceView {
  row: CoverageRow; health: keyof typeof HEALTH_TONE; tasks: { taskId: string; taskName: string; state: string; hosts: number; usual: number | null; scanEnd: string }[]; evidenceDays: number;
  pin: { scope: ScopeKey; reason: string } | null;
  category: string | null; findings: { id: string; title: string; bucket: keyof typeof SEVERITY_TONE; status: string; earlier: boolean }[];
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
    <details className="text-sm" open={Boolean(pin)}>
      <summary className="cursor-pointer font-medium">{t('inventory.vulns.pin.title')}</summary>
      <form className="space-y-2 pt-2" onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
        <Select label={t('inventory.vulns.pin.kind')} value={scope} onChange={(event) => setScope(event.target.value)}>
          <option value="">{t('inventory.vulns.automatic')}</option>
          {SCOPES.map((name) => <option key={name} value={name}>{t(`inventory.vulns.scopes.${name}`)}</option>)}
        </Select>
        {scope !== '' && <Field label={t('inventory.vulns.pin.reason')} value={reason} onChange={(event) => setReason(event.target.value)} />}
        <Button type="submit" busy={save.isPending} disabled={scope !== '' && reason.trim().length < 3}>{t('inventory.vulns.pin.save')}</Button>
        <Problem error={save.error} />
        {save.isSuccess && <Notice tone="success">{t('inventory.saved')}</Notice>}
      </form>
    </details>
  );
}

/** Why a device stands where it does: the report that named it, the sources that see it, how its scanner is, and what is open on it. */
function DevicePanel({ deviceKey, onClose }: { deviceKey: string; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const data = useQuery({ queryKey: [...KEY, 'device', deviceKey], queryFn: () => api<DeviceView>('GET', `${base}/coverage/device?key=${encodeURIComponent(deviceKey)}`) });
  const view = data.data;
  const facts: [string, string][] = view ? [
    [t('inventory.vulns.lastScan'), `${when(view.row.scannedAt, i18n.language)} (${t('inventory.vulns.why.limit', { count: view.evidenceDays })})`],
    [t('inventory.vulns.scanners.task'), [view.row.task, view.row.reportHost].filter(Boolean).join(' · ') || '—'],
    [t('inventory.vulns.activeIn'), view.row.activeIn.map((source) => t(`inventory.sources.${source}`)).join(', ') || '—'],
    [t('inventory.vulns.scanners.title'), `${t(`inventory.vulns.scanners.states.${view.health}`)}${view.tasks.length ? `: ${view.tasks.map((task) => `${task.taskName} (${task.hosts}/${task.usual ?? '—'})`).join(', ')}` : ''}`],
    ...(view.row.candidates.length ? [[t('inventory.vulns.candidates'), view.row.candidates.join('; ')] as [string, string]] : []),
  ] : [];
  return (
    <SidePanel label={`${t('inventory.vulns.why.title')}: ${view?.row.name ?? ''}`} icon="shield" title={view?.row.name ?? t('inventory.vulns.why.title')} subtitle={view?.row.ip || undefined} close={t('inventory.close')} onClose={onClose}>
      <Problem error={data.error} />
      {view && (
        <>
          <div className="flex flex-wrap gap-2"><State row={view.row} />{view.category && <Badge>{t(`inventory.exceptions.categories.${view.category}`)}</Badge>}</div>
          {view.row.action !== 'none' && <p className="rounded-md bg-amber-100 p-3 text-sm text-amber-950 dark:bg-amber-950 dark:text-amber-100"><strong className="block">{t('inventory.vulns.action')}</strong>{t(`inventory.vulns.coverageActions.${view.row.action}`)}</p>}
          {view.findings.length > 0 && (
            <section className="space-y-2 text-sm">
              <h3 className="font-semibold">{t('inventory.vulns.why.open')}</h3>
              <ul className="space-y-1">{view.findings.map((finding) => <li key={finding.id}><Badge tone={SEVERITY_TONE[finding.bucket]}>{t(`inventory.vulns.buckets.${finding.bucket}`)}</Badge> {finding.title}{finding.earlier && ` (${t('inventory.vulns.month.earlierMark')})`}</li>)}</ul>
            </section>
          )}
          <dl className="space-y-2 text-sm">{facts.map(([label, text]) => <div key={label}><dt className="opacity-80">{label}</dt><dd className="break-words">{text}</dd></div>)}</dl>
          <Pin deviceKey={deviceKey} pin={view.pin} />
        </>
      )}
    </SidePanel>
  );
}
