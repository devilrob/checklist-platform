import { exportWarnings } from '../export-warnings.js';
import { ACTION_SECONDARY, api, Badge, Button, Card, Field, Notice, Page, Select, Table, upload } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type Asset, type AssetPage, EXPECTED_COLUMNS, type ExpectedColumn, ISSUES, type Issue, SOURCES, type SnapshotInfo, type SourceKey, type SourceRecord, type ScannerStatus, type SourceStatus } from '../model.js';
import { ReportRuns, useAskReport } from './reports.js';
import { Problem, monthName, ReportLink, Tabs, when } from './common.js';

const SOURCE_FIELDS = ['fqdn', 'os', 'osVersion', 'ips', 'lastSeen', 'user', 'type', 'model', 'manufacturer', 'serial', 'assetTag'] as const;

type SourceState = 'ok' | 'failed' | 'empty' | 'stale';

/** One word for how fresh a source is: an error, nothing loaded and old data all need attention. */
export function stateOf(status: SourceStatus): SourceState {
  if (status.automatic?.state === 'failed') return 'failed';
  if (!status.current) return 'empty';
  return status.stale ? 'stale' : 'ok';
}
const TONES = { ok: 'ok', failed: 'bad', empty: 'neutral', stale: 'warn' } as const;

function Source({ status, canUpload, canRead }: { status: SourceStatus; canUpload: boolean; canRead: boolean }) {
  const { t, i18n } = useTranslation();
  const queries = useQueryClient();
  const [done, setDone] = useState(false);
  const [removing, setRemoving] = useState(false);
  const refresh = () => void queries.invalidateQueries({ queryKey: ['inventory'] });
  const send = useMutation({
    mutationFn: (file: File) => upload<SnapshotInfo>(`/api/inventory/snapshots?source=${status.source}`, file),
    onSuccess: () => { setDone(true); refresh(); },
  });
  const remove = useMutation({ mutationFn: (id: string) => api('DELETE', `/api/inventory/snapshots/${id}`), onSuccess: () => { setRemoving(false); refresh(); } });
  const read = useMutation({ mutationFn: () => api('POST', `/api/inventory/connectors/${status.source}/run`, {}), onSuccess: refresh });
  const current = status.current;
  const state = stateOf(status);
  const queued = status.automatic?.state === 'queued';
  return (
    <section className="flex min-h-40 flex-col gap-2 rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-semibold">{t(`inventory.sources.${status.source}`)}</h3>
        <Badge tone={TONES[state]}>{t(`inventory.state.${state}`)}</Badge>
      </div>
      {current ? (
        <>
          <p className="text-sm">{t('inventory.fileInfo', { name: current.fileName, kept: current.kept, rows: current.rowsRead })}</p>
          <p className="text-sm opacity-80">{t('inventory.uploadedAt', { when: when(current.at, i18n.language), who: current.uploadedBy === 'automatic' ? t('inventory.connector.automatic') : current.uploadedBy })}</p>
          {status.stale && <p className="text-sm font-medium">{t('inventory.stale', { days: status.staleDays })}</p>}
          {current.warnings.map((warning) => (
            <p key={warning} className="text-sm">{t(`inventory.warnings.${warning}`, { count: warning === 'rows_without_name' ? current.dropped : current.repeated })}</p>
          ))}
        </>
      ) : <p className="text-sm">{t('inventory.neverUploaded')}</p>}
      {status.automatic?.state === 'failed' && <p className="text-sm font-medium text-red-800 dark:text-red-200">{t('inventory.connector.failed', { when: when(status.automatic.at, i18n.language), reason: t(`inventory.errors.${status.automatic.error}`, { defaultValue: status.automatic.error }) })}</p>}
      <details className="text-sm opacity-80">
        <summary className="cursor-pointer">{t('inventory.needsTitle')}</summary>
        <p>{t('inventory.needs', { columns: status.required.join(', ') })}</p>
      </details>
      <div className="mt-auto flex flex-wrap items-center gap-2">
        {canRead && status.automatic !== undefined && <Button variant="secondary" busy={read.isPending || queued} onClick={() => read.mutate()}>{t('inventory.readNow')}</Button>}
        {canUpload && (
          <label className="cursor-pointer rounded-md border border-slate-400 bg-white px-3 py-2 text-sm font-medium focus-within:outline-2 dark:border-slate-600 dark:bg-slate-900">
            {t('inventory.upload')}
            <input
              type="file" accept=".csv,.txt,.xlsx,.zip" className="sr-only" aria-label={`${t('inventory.upload')}: ${t(`inventory.sources.${status.source}`)}`}
              onChange={(event) => { const file = event.target.files?.[0]; setDone(false); if (file) send.mutate(file); event.target.value = ''; }}
            />
          </label>
        )}
        {canUpload && current && !removing && <Button variant="secondary" onClick={() => setRemoving(true)}>{t('inventory.removeUpload')}</Button>}
      </div>
      {removing && current && (
        <div className="space-y-2">
          <p className="text-sm">{t('inventory.removeConfirm', { name: current.fileName })}</p>
          <div className="flex gap-2">
            <Button onClick={() => remove.mutate(current.id)} disabled={remove.isPending}>{t('inventory.removeNow')}</Button>
            <Button variant="secondary" onClick={() => setRemoving(false)}>{t('inventory.cancel')}</Button>
          </div>
        </div>
      )}
      <Problem error={send.error ?? remove.error ?? read.error} />
      {done && !send.error && <Notice tone="success">{t('inventory.uploaded')}</Notice>}
    </section>
  );
}

/** The first thing to know: is every source fresh, or does something need attention. */
function Verdict({ sources, scanner }: { sources: SourceStatus[]; scanner: ScannerStatus | null }) {
  const { t, i18n } = useTranslation();
  if (sources.length === 0) return null;
  const states = [...sources.map(stateOf), ...(scanner ? [scanner.state] : [])];
  const count = (state: SourceState) => states.filter((entry) => entry === state).length;
  const attention = states.some((entry) => entry !== 'ok');
  const newest = sources.map((entry) => entry.current?.at).filter((value): value is string => Boolean(value)).sort().at(-1) ?? null;
  const parts = [t('inventory.verdict.upToDate', { ok: count('ok'), total: states.length })];
  for (const state of ['failed', 'empty', 'stale'] as const) if (count(state) > 0) parts.push(t(`inventory.verdict.${state}`, { count: count(state) }));
  if (scanner && scanner.state !== 'ok') parts.push(t(`inventory.scanner.verdict.${scanner.state}`, { month: monthName(scanner.month, i18n.language) }));
  if (newest) parts.push(t('inventory.verdict.lastData', { when: when(newest, i18n.language) }));
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm dark:border-slate-800 dark:bg-slate-900" role="status">
      <Badge tone={attention ? 'warn' : 'ok'}>{attention ? t('inventory.verdict.attention') : t('inventory.verdict.allGood')}</Badge>
      <span>{parts.join(' · ')}</span>
      <a className="ml-auto underline" href="#sources">{t('inventory.verdict.see')}</a>
    </div>
  );
}

/** Greenbone gives scans, not devices: when it was last read, its newest scan, and whether this month has any. */
function Scanner({ scanner, canOpen }: { scanner: ScannerStatus; canOpen: boolean }) {
  const { t, i18n } = useTranslation();
  const month = monthName(scanner.month, i18n.language);
  return (
    <section className="flex min-h-40 flex-col gap-2 rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-semibold">Greenbone</h3>
        <Badge tone={TONES[scanner.state]}>{t(`inventory.state.${scanner.state}`)}</Badge>
      </div>
      <p className="text-sm">{scanner.latestScan ? t('inventory.scanner.latest', { when: when(scanner.latestScan, i18n.language) }) : t('inventory.scanner.none')}</p>
      <p className="text-sm">{scanner.counted ? t('inventory.scanner.counted', { count: scanner.counted, month }) : t('inventory.scanner.noneThisMonth', { month })}</p>
      {scanner.automatic?.state === 'ok' && <p className="text-sm opacity-80">{t('inventory.scanner.read', { when: when(scanner.automatic.at, i18n.language) })}</p>}
      {scanner.automatic?.state === 'queued' && <p className="text-sm opacity-80">{t('inventory.connector.queued')}</p>}
      {scanner.enabled && !scanner.automatic && <p className="text-sm opacity-80">{t('inventory.scanner.neverRead')}</p>}
      {!scanner.enabled && <p className="text-sm opacity-80">{t('inventory.scanner.byHand')}</p>}
      {scanner.automatic?.state === 'failed' && <p className="text-sm font-medium text-red-800 dark:text-red-200">{t('inventory.scanner.failed', { when: when(scanner.automatic.at, i18n.language), reason: t(`inventory.errors.${scanner.automatic.error}`, { defaultValue: scanner.automatic.error }) })}</p>}
      {canOpen && <Link className="mt-auto text-sm underline" to="/inventory/vulnerabilities">{t('inventory.scanner.open')}</Link>}
    </section>
  );
}

const first = (value: unknown) => (Array.isArray(value) ? value.join(', ') : String(value ?? ''));

function Detail({ assetKey, onClose }: { assetKey: string; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const detail = useQuery({ queryKey: ['inventory', 'asset', assetKey], queryFn: () => api<{ asset: Asset; trace: { class: string; rows: { system: ExpectedColumn; state: string; lastSeen: string }[] }; records: { source: SourceKey; record: SourceRecord }[] }>('GET', `/api/inventory/assets/${encodeURIComponent(assetKey)}`) });
  // What is shown comes from this answer, so an upload made while it is open refreshes it.
  const asset = detail.data?.asset;
  if (!asset) return <Problem error={detail.error} />;
  const [kind, value] = asset.evidence.split(':');
  return (
    <Card title={`${t('inventory.detail')}: ${asset.name}`}>
      <p>{t('inventory.evidenceTitle')}: {kind === 'none' ? t('inventory.evidence.none') : t(`inventory.evidence.${kind}`, { value: value ?? '' })}</p>
      <p>{t('inventory.expectedTitle')}: {asset.expected.length ? asset.expected.map((column) => t(`inventory.columns.${column}`)).join(', ') : '—'}</p>
      {asset.ip && <p>{t('inventory.addressFrom', { source: asset.ipSource ? t(`inventory.sources.${asset.ipSource}`) : '', state: t(`inventory.ipStates.${asset.ipValidation}`) })}: {asset.ip}</p>}
      {asset.os && <p>{t('inventory.osFrom', { source: asset.osSource ? t(`inventory.sources.${asset.osSource}`) : '' })}: {asset.os}</p>}
      <h3 className="font-semibold">{t('inventory.trace.title')}</h3>
      <table className="w-full text-sm">
        <thead><tr><th className="text-left">{t('inventory.trace.system')}</th><th className="text-left">{t('inventory.trace.state')}</th><th className="text-left">{t('inventory.trace.seen')}</th></tr></thead>
        <tbody>
          {detail.data!.trace.rows.map((row) => (
            <tr key={row.system}><td>{t(`inventory.columns.${row.system}`)}</td><td>{t(`inventory.trace.states.${row.state}`)}</td><td>{row.lastSeen ? when(row.lastSeen, i18n.language) : '—'}</td></tr>
          ))}
        </tbody>
      </table>
      <h3 className="font-semibold">{t('inventory.byEachSystem')}</h3>
      {detail.data!.records.map(({ source, record }) => (
        <div key={source} className="rounded border border-slate-300 p-2 dark:border-slate-700">
          <p className="font-medium">{t(`inventory.sources.${source}`)}</p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 text-sm">
            {SOURCE_FIELDS.filter((field) => first(record[field])).map((field) => (
              <div key={field} className="contents"><dt className="opacity-70">{t(`inventory.fields.${field}`)}</dt><dd>{field === 'lastSeen' ? when(record.lastSeen, i18n.language) : first(record[field])}</dd></div>
            ))}
          </dl>
        </div>
      ))}
      <Button variant="secondary" onClick={onClose}>{t('inventory.close')}</Button>
    </Card>
  );
}

interface Suggestion { best: { source: SourceKey; confidence: number } | null; candidates: { source: SourceKey; confidence: number }[]; ambiguous: boolean }

/** One file, not yet sent to any source: the columns and the name say which it looks like, and a click loads it there. */
function Detect() {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [loaded, setLoaded] = useState(false);
  const detect = useMutation({ mutationFn: (chosen: File) => upload<Suggestion>('/api/inventory/snapshots/detect', chosen) });
  const load = useMutation({
    mutationFn: (source: SourceKey) => upload<SnapshotInfo>(`/api/inventory/snapshots?source=${source}`, file!),
    onSuccess: () => { setLoaded(true); void queries.invalidateQueries({ queryKey: ['inventory'] }); },
  });
  const found = detect.data;
  return (
    <Card title={t('inventory.detect.title')}>
      <p className="text-sm opacity-80">{t('inventory.detect.help')}</p>
      <label className="cursor-pointer underline">
        {t('inventory.detect.choose')}
        <input type="file" accept=".csv,.txt,.xlsx,.zip" className="sr-only" aria-label={t('inventory.detect.choose')}
          onChange={(event) => { const chosen = event.target.files?.[0]; setLoaded(false); load.reset(); if (chosen) { setFile(chosen); detect.mutate(chosen); } event.target.value = ''; }} />
      </label>
      {file && <p className="text-sm">{file.name}</p>}
      <Problem error={detect.error ?? load.error} />
      {found && (
        <div className="space-y-2">
          {!found.best && <p>{t('inventory.detect.none')}</p>}
          {found.best && found.ambiguous && <p>{t('inventory.detect.ambiguous')}</p>}
          <div className="flex flex-wrap gap-2">
            {(found.ambiguous ? found.candidates.slice(0, 3) : found.best ? [found.best] : []).map((candidate) => (
              <Button key={candidate.source} onClick={() => load.mutate(candidate.source)} disabled={load.isPending}>
                {t('inventory.detect.load', { source: t(`inventory.sources.${candidate.source}`) })} ({t('inventory.detect.confidence', { percent: `${Math.round(candidate.confidence * 100)}%` })})
              </Button>
            ))}
          </div>
        </div>
      )}
      {loaded && !load.error && <Notice tone="success">{t('inventory.uploaded')}</Notice>}
    </Card>
  );
}

export function InventoryPage({ permissions }: { permissions: string[] }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const [filters, setFilters] = useState({ q: '', source: '', missing: '', issue: '', class: '' });
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(null);
  const scan = useQuery({ queryKey: ['inventory', 'scanner'], queryFn: () => api<{ scanner: ScannerStatus | null }>('GET', '/api/inventory/scanner'), refetchInterval: (query) => (query.state.data?.scanner?.automatic?.state === 'queued' ? 3000 : false) });
  const scanner = scan.data?.scanner ?? null;
  const sources = useQuery({ queryKey: ['inventory', 'sources'], queryFn: () => api<SourceStatus[]>('GET', '/api/inventory/sources'), refetchInterval: (query) => (query.state.data?.some((entry) => entry.automatic?.state === 'queued') ? 3000 : false) });
  const ask = useAskReport();
  const syncAll = useMutation({ mutationFn: () => api('POST', '/api/inventory/sync', {}), onSuccess: () => void queries.invalidateQueries({ queryKey: ['inventory'] }) });
  const query = new URLSearchParams({ ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)), page: String(page) }).toString();
  const assets = useQuery({ queryKey: ['inventory', 'assets', query], queryFn: () => api<AssetPage & { empty: SourceKey[] }>('GET', `/api/inventory/assets?${query}`), placeholderData: (previous) => previous });
  const change = (changes: Partial<typeof filters>) => { setPage(1); setFilters((current) => ({ ...current, ...changes })); };
  const data = assets.data;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  return (
    <Page
      title={t('inventory.title')}
      actions={(
        <>
          {permissions.includes('inventory.manage') && <Button busy={syncAll.isPending || (sources.data ?? []).some((entry) => entry.automatic?.state === 'queued')} onClick={() => syncAll.mutate()}>{t('inventory.syncAll')}</Button>}
          {permissions.includes('inventory.vulns.read') && <Button variant="secondary" onClick={() => ask.mutate(false)} busy={ask.isPending}>{t('inventory.runs.generate')}</Button>}
          {permissions.includes('inventory.manage') && <Button variant="secondary" onClick={() => ask.mutate(true)} busy={ask.isPending}>{t('inventory.runs.generateSend')}</Button>}
        </>
      )}
    >
      <Tabs permissions={permissions} current="/inventory" />
      <Verdict sources={sources.data ?? []} scanner={scanner} />
      <section aria-labelledby="inventory-devices" className="space-y-3">
        <h2 id="inventory-devices" className="text-lg font-semibold">{t('inventory.devices')}</h2>
        <div className="flex flex-wrap items-center gap-2">
          {permissions.includes('inventory.vulns.read') && <ReportLink label={t('inventory.report')} />}
          <a className={ACTION_SECONDARY} href={`/api/inventory/assets/export.csv?${new URLSearchParams(Object.entries(filters).filter(([, value]) => value)).toString()}`}>{t('inventory.exportCsv')}</a>
        </div>
        {exportWarnings(sources.data ?? []).map((warning) => <Notice key={warning.source} tone="error">{t(`inventory.exportWarning.${warning.reason}`, { name: t(`inventory.sources.${warning.source}`) })}</Notice>)}
        {data && data.empty.length > 0 && data.empty.length < SOURCES.length && <Notice tone="info">{t('inventory.emptySources', { names: data.empty.map((source) => t(`inventory.sources.${source}`)).join(', ') })}</Notice>}
        {data && (
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"><dt className="text-sm opacity-80">{t('inventory.summary.devices')}</dt><dd className="text-2xl font-semibold">{data.summary.devices}</dd></div>
            {ISSUES.map((issue) => (
              <div key={issue} className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"><dt className="text-sm opacity-80">{t(`inventory.summary.${issue}`)}</dt><dd className="text-2xl font-semibold">{data.summary.byIssue[issue]}</dd></div>
            ))}
          </dl>
        )}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Field label={t('inventory.search')} hint={t('inventory.searchHint')} value={filters.q} onChange={(event) => change({ q: event.target.value })} />
          <Select label={t('inventory.inSource')} value={filters.source} onChange={(event) => change({ source: event.target.value })}>
            <option value="">{t('inventory.allSources')}</option>
            {SOURCES.map((source) => <option key={source} value={source}>{t(`inventory.sources.${source}`)}</option>)}
          </Select>
          <Select label={t('inventory.kind')} value={filters.class} onChange={(event) => change({ class: event.target.value })}>
            <option value="">{t('inventory.allClasses')}</option>
            {(['endpoint', 'server', 'network', 'peripheral', 'unknown'] as const).map((kind) => <option key={kind} value={kind}>{t(`inventory.classes.${kind}`)}</option>)}
          </Select>
          <Select label={t('inventory.gap')} value={filters.missing} onChange={(event) => change({ missing: event.target.value })}>
            <option value="">{t('inventory.allGaps')}</option>
            {EXPECTED_COLUMNS.map((column) => <option key={column} value={column}>{t(`inventory.columns.${column}`)}</option>)}
          </Select>
          <Select label={t('inventory.issue')} value={filters.issue} onChange={(event) => change({ issue: event.target.value as Issue | '' })}>
            <option value="">{t('inventory.allIssues')}</option>
            {ISSUES.map((issue) => <option key={issue} value={issue}>{t(`inventory.issues.${issue}`)}</option>)}
          </Select>
        </div>
        <Problem error={assets.error} />
        {Object.values(filters).some(Boolean) && <Button variant="secondary" onClick={() => change({ q: '', source: '', missing: '', issue: '', class: '' })}>{t('inventory.clear')}</Button>}
        {data && data.total === 0 && <p>{t('inventory.none')}</p>}
        {data && data.total > 0 && (
          <>
            {data.items.length === 0 && <Button variant="secondary" onClick={() => setPage(pages)}>{t('inventory.lastPage')}</Button>}
            {data.items.length > 0 && <Table headings={[t('inventory.name'), t('inventory.kind'), t('inventory.os'), t('inventory.address'), t('inventory.present'), t('inventory.gaps'), t('inventory.person')]}>
              {data.items.map((asset) => (
                <tr key={asset.key}>
                  <td><button type="button" className="underline" onClick={() => setOpen(asset.key)}>{asset.name}</button>{asset.possibleSophos && <p className="text-sm opacity-80">{t('inventory.possibleSophos', { name: asset.possibleSophos })}</p>}</td>
                  <td>{t(`inventory.classes.${asset.assetClass}`)}</td>
                  <td>{asset.os || '—'}{asset.osConflict && ' ⚠'}</td>
                  <td>{asset.ip || '—'}</td>
                  <td>{SOURCES.filter((source) => asset.presence[source]).map((source) => `${t(`inventory.sources.${source}`)}${asset.presence[source]!.stale ? '*' : ''}`).join(', ')}</td>
                  <td>{asset.missing.map((column) => t(`inventory.columns.${column}`)).join(', ') || '—'}</td>
                  <td>{asset.user || '—'}</td>
                </tr>
              ))}
            </Table>}
            <div className="flex items-center gap-3">
              <Button variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t('inventory.previous')}</Button>
              <span className="text-sm">{t('inventory.page', { page, pages })}</span>
              <Button variant="secondary" disabled={page >= pages} onClick={() => setPage(page + 1)}>{t('inventory.next')}</Button>
            </div>
          </>
        )}
        {open && <Detail assetKey={open} onClose={() => setOpen(null)} />}
      </section>
      <section id="sources" aria-labelledby="inventory-uploads" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="inventory-uploads" className="text-lg font-semibold">{t('inventory.uploads')}</h2>
          <p className="text-sm opacity-80">{t('inventory.uploadHelp')}</p>
        </div>
        <Problem error={sources.error ?? scan.error ?? syncAll.error} />
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {sources.data?.map((status) => <Source key={status.source} status={status} canUpload={permissions.includes('inventory.upload')} canRead={permissions.includes('inventory.manage')} />)}
          {scanner && <Scanner scanner={scanner} canOpen={permissions.includes('inventory.vulns.read')} />}
          {permissions.includes('inventory.upload') && <Detect />}
        </div>
      </section>
      {permissions.includes('inventory.vulns.read') && <ReportRuns canManage={permissions.includes('inventory.manage')} ask={ask} />}
    </Page>
  );
}
