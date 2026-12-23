import { api, Badge, Button, Card, Notice, Page, upload } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ScannerStatus, SnapshotInfo, SourceKey, SourceStatus } from '../model.js';
import { monthName, Problem, Tabs, when } from './common.js';

export type SourceState = 'ok' | 'failed' | 'empty' | 'stale';

/** One word for how fresh a source is: an error, nothing loaded and old data all need attention. */
export function stateOf(status: SourceStatus): SourceState {
  if (status.automatic?.state === 'failed') return 'failed';
  if (!status.current) return 'empty';
  return status.stale ? 'stale' : 'ok';
}
const TONES = { ok: 'ok', failed: 'bad', empty: 'neutral', stale: 'warn' } as const;

export const useSources = () => useQuery({ queryKey: ['inventory', 'sources'], queryFn: () => api<SourceStatus[]>('GET', '/api/inventory/sources'), refetchInterval: (query) => (query.state.data?.some((entry) => entry.automatic?.state === 'queued') ? 3000 : false) });
export const useScanner = () => useQuery({ queryKey: ['inventory', 'scanner'], queryFn: () => api<{ scanner: ScannerStatus | null }>('GET', '/api/inventory/scanner'), refetchInterval: (query) => (query.state.data?.scanner?.automatic?.state === 'queued' ? 3000 : false) });

/** One line of the list: what the source is, what it last gave, how it stands, and what can be done about it. */
function Row({ name, brings, state, facts, actions, children }: { name: string; brings: string; state: SourceState; facts: ReactNode; actions?: ReactNode; children?: ReactNode }) {
  const { t } = useTranslation();
  return (
    <li className="space-y-2 p-4">
      <div className="grid items-start gap-x-6 gap-y-2 md:grid-cols-[13rem_1fr_6rem_19rem]">
        <div><h3 className="font-semibold">{name}</h3><p className="text-sm opacity-80">{brings}</p></div>
        <div className="space-y-1 text-sm">{facts}</div>
        <div><Badge tone={TONES[state]}>{t(`inventory.state.${state}`)}</Badge></div>
        <div className="flex flex-wrap gap-2 md:justify-end">{actions}</div>
      </div>
      {children}
    </li>
  );
}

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
  const { current, automatic } = status;
  const name = t(`inventory.sources.${status.source}`);
  const byHand = canUpload && (
    <>
      <label className="cursor-pointer rounded-md border border-slate-400 bg-white px-3 py-2 text-sm font-medium focus-within:outline-2 dark:border-slate-600 dark:bg-slate-900">
        {t('inventory.upload')}
        <input
          type="file" accept=".csv,.txt,.xlsx,.zip" className="sr-only" aria-label={`${t('inventory.upload')}: ${name}`}
          onChange={(event) => { const file = event.target.files?.[0]; setDone(false); if (file) send.mutate(file); event.target.value = ''; }}
        />
      </label>
      {current && !removing && <Button variant="secondary" onClick={() => setRemoving(true)}>{t('inventory.removeUpload')}</Button>}
    </>
  );
  const needs = <p className="text-sm opacity-80">{t('inventory.needs', { columns: status.required.join(', ') })}</p>;
  return (
    <Row
      name={name} brings={t(`inventory.brings.${status.source}`)} state={stateOf(status)}
      facts={(
        <>
          {current ? (
            <>
              <p>{t('inventory.devicesCount', { count: current.kept })} · {when(current.at, i18n.language)}</p>
              <p className="break-words opacity-80">{current.uploadedBy === 'automatic' ? t('inventory.readByItself') : t('inventory.uploadedFrom', { name: current.fileName, who: current.uploadedBy })}</p>
              {status.stale && <p className="font-medium">{t('inventory.stale', { days: status.staleDays })}</p>}
              {current.warnings.map((warning) => <p key={warning}>{t(`inventory.warnings.${warning}`, { count: warning === 'rows_without_name' ? current.dropped : current.repeated })}</p>)}
            </>
          ) : <p>{t('inventory.neverUploaded')}</p>}
          {automatic?.state === 'failed' && <p className="font-medium text-red-800 dark:text-red-200">{t('inventory.connector.failed', { when: when(automatic.at, i18n.language), reason: t(`inventory.errors.${automatic.error}`, { defaultValue: automatic.error }) })}</p>}
        </>
      )}
      actions={automatic === undefined ? byHand : canRead && <Button variant="secondary" aria-label={`${t('inventory.readNow')}: ${name}`} busy={read.isPending || automatic?.state === 'queued'} onClick={() => read.mutate()}>{t('inventory.readNow')}</Button>}
    >
      {/* A source read by itself needs no file: uploading one stays at hand for the day it does not answer. */}
      {byHand && (automatic === undefined ? !current && needs : <details className="text-sm"><summary className="cursor-pointer">{t('inventory.byHand')}</summary><div className="space-y-2 pt-2">{needs}<div className="flex flex-wrap gap-2">{byHand}</div></div></details>)}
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
    </Row>
  );
}

/** Greenbone gives scans, not devices: when it was last read, its newest scan, and whether this month has any. */
function Scanner({ scanner, canOpen }: { scanner: ScannerStatus; canOpen: boolean }) {
  const { t, i18n } = useTranslation();
  const month = monthName(scanner.month, i18n.language);
  return (
    <Row
      name="Greenbone" brings={t('inventory.brings.greenbone')} state={scanner.state}
      facts={(
        <>
          <p>{scanner.latestScan ? t('inventory.scanner.latest', { when: when(scanner.latestScan, i18n.language) }) : t('inventory.scanner.none')}</p>
          <p>{scanner.counted ? t('inventory.scanner.counted', { count: scanner.counted, month }) : t('inventory.scanner.noneThisMonth', { month })}</p>
          {scanner.automatic?.state === 'ok' && <p className="opacity-80">{t('inventory.scanner.read', { when: when(scanner.automatic.at, i18n.language) })}</p>}
          {scanner.automatic?.state === 'queued' && <p className="opacity-80">{t('inventory.connector.queued')}</p>}
          {scanner.enabled && !scanner.automatic && <p className="opacity-80">{t('inventory.scanner.neverRead')}</p>}
          {!scanner.enabled && <p className="opacity-80">{t('inventory.scanner.byHand')}</p>}
          {scanner.automatic?.state === 'failed' && <p className="font-medium text-red-800 dark:text-red-200">{t('inventory.scanner.failed', { when: when(scanner.automatic.at, i18n.language), reason: t(`inventory.errors.${scanner.automatic.error}`, { defaultValue: scanner.automatic.error }) })}</p>}
        </>
      )}
      actions={canOpen && <Link className="text-sm underline" to="/inventory/vulnerabilities">{t('inventory.scanner.open')}</Link>}
    />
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

export function SourcesPage({ permissions }: { permissions: string[] }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const sources = useSources();
  const scan = useScanner();
  const scanner = scan.data?.scanner ?? null;
  const syncAll = useMutation({ mutationFn: () => api('POST', '/api/inventory/sync', {}), onSuccess: () => void queries.invalidateQueries({ queryKey: ['inventory'] }) });
  const automatic = (sources.data ?? []).filter((entry) => entry.automatic !== undefined);
  const reading = automatic.some((entry) => entry.automatic?.state === 'queued');
  const byItself = automatic.length > 0 || scanner?.enabled;
  return (
    <Page wide title={t('inventory.title')}>
      <Tabs permissions={permissions} current="/inventory/sources" />
      {sources.data && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <h2 className="font-semibold">{t(byItself ? 'inventory.sourcesPage.byItself' : 'inventory.sourcesPage.byHand')}</h2>
            <p className="text-sm opacity-80">{t(byItself ? 'inventory.sourcesPage.byItselfHelp' : 'inventory.sourcesPage.byHandHelp')}</p>
          </div>
          {byItself && permissions.includes('inventory.manage') && <Button busy={syncAll.isPending || reading} onClick={() => syncAll.mutate()}>{t('inventory.syncAll')}</Button>}
        </div>
      )}
      <Problem error={sources.error ?? scan.error ?? syncAll.error} />
      <section aria-label={t('inventory.sourcesPage.title')}>
        <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          {sources.data?.map((status) => <Source key={status.source} status={status} canUpload={permissions.includes('inventory.upload')} canRead={permissions.includes('inventory.manage')} />)}
          {scanner && <Scanner scanner={scanner} canOpen={permissions.includes('inventory.vulns.read')} />}
        </ul>
      </section>
      {permissions.includes('inventory.upload') && <Detect />}
    </Page>
  );
}
