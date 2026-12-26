import { ACTION_PRIMARY, api, Badge, Button, Confirm, EmptyState, Notice, Page, Table } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { exportWarnings } from '../export-warnings.js';
import { monthReader } from '../report-name.js';
import { monthName, Problem, ReportLink, Tabs, when } from './common.js';
import { useScanner, useSources } from './sources.js';

interface Run {
  id: string; requestedBy: string; createdAt: string; finishedAt: string | null; status: 'queued' | 'ok' | 'failed'; fileName: string; devices: number; findings: number;
  uploads: { source: string; fileName: string; at: string }[]; error: string; durationMs: number; mail: { state: 'none' | 'sent' | 'failed' | 'skipped'; at: string; to: string[]; reason: string };
}
const KEY = ['inventory', 'report-runs'];
const base = '/api/inventory/report-runs';

export const useRuns = (enabled = true) => useQuery({ queryKey: KEY, queryFn: () => api<Run[]>('GET', base), enabled, refetchInterval: (query) => (query.state.data?.some((run) => run.status === 'queued') ? 3000 : false) });

/** Asks for a report; the list of reports shows the result. */
export function useAskReport() {
  const queries = useQueryClient();
  return useMutation({ mutationFn: (send: boolean) => api('POST', base, { send }), onSuccess: () => void queries.invalidateQueries({ queryKey: KEY }) });
}

const STATE_TONE = { queued: 'neutral', ok: 'ok', failed: 'bad' } as const;
const MAIL_TONE = { sent: 'ok', failed: 'bad', skipped: 'warn' } as const;

/** Why a report could not be made, in words. */
function useFailure() {
  const { t } = useTranslation();
  return (run: Run) => t(run.error.startsWith('notes_required') ? 'inventory.errors.notes_required' : 'inventory.runs.failed');
}

/** What became of the email of a report. */
function Mail({ mail }: { mail: Run['mail'] }) {
  const { t } = useTranslation();
  if (mail.state === 'none') return <>—</>;
  return <><Badge tone={MAIL_TONE[mail.state]}>{t(`inventory.runs.mails.${mail.state}`)}</Badge>{mail.reason && <span className="block text-xs opacity-80">{t(`inventory.runs.reasons.${mail.reason}`, { defaultValue: mail.reason })}</span>}</>;
}

/** Making the report, the one of this month, and every report made before. */
export function ReportsPage({ permissions }: { permissions: string[] }) {
  const { t, i18n } = useTranslation();
  const queries = useQueryClient();
  const canManage = permissions.includes('inventory.manage');
  const runs = useRuns();
  const scan = useScanner();
  const ask = useAskReport();
  const failure = useFailure();
  const refresh = () => void queries.invalidateQueries({ queryKey: KEY });
  const resend = useMutation({ mutationFn: (id: string) => api('POST', `${base}/${id}/send`), onSuccess: () => setTimeout(refresh, 1500) });
  const remove = useMutation({ mutationFn: (id: string) => api('DELETE', `${base}/${id}`), onSuccess: refresh });
  const warnings = exportWarnings(useSources().data ?? []);
  const list = runs.data ?? [];
  const monthOf = scan.data && monthReader(scan.data.zone);
  const ofMonth = monthOf ? list.filter((run) => monthOf(new Date(run.createdAt)) === scan.data!.month) : [];
  const ready = ofMonth.find((run) => run.status === 'ok');
  const waiting = ofMonth.some((run) => run.status === 'queued');
  const failed = !ready && !waiting && ofMonth[0]?.status === 'failed' ? ofMonth[0] : null;
  return (
    <Page wide title={t('inventory.title')}>
      <Tabs permissions={permissions} current="/inventory/reports" />
      {warnings.map((warning) => <Notice key={warning.source} tone="error">{t(`inventory.exportWarning.${warning.reason}`, { name: t(`inventory.sources.${warning.source}`) })}</Notice>)}
      <Problem error={ask.error ?? runs.error ?? scan.error ?? resend.error ?? remove.error} />
      {runs.data && scan.data && (
        <section aria-label={t('inventory.runs.thisMonth')} className="space-y-4 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-semibold">{t('inventory.steps.report', { month: monthName(scan.data.month, i18n.language) })}</h2>
            <Badge tone={ready ? 'ok' : failed ? 'bad' : 'neutral'}>{t(`inventory.runs.states.${ready ? 'ok' : waiting ? 'queued' : failed ? 'failed' : 'missing'}`)}</Badge>
          </div>
          <p className="text-sm">{ready ? t(ready.mail.state === 'sent' ? 'inventory.steps.reportSent' : 'inventory.steps.reportReady', { when: when(ready.createdAt, i18n.language) }) : waiting ? t('inventory.steps.reportWaiting') : failed ? failure(failed) : t('inventory.runs.missingHelp')}</p>
          <div className="flex flex-wrap gap-3">
            {ready && <a className={ACTION_PRIMARY} href={`${base}/${ready.id}/download`}>{t('inventory.runs.download')}</a>}
            <Button variant={ready ? 'secondary' : 'primary'} busy={ask.isPending || waiting} onClick={() => ask.mutate(false)}>{t(ready ? 'inventory.runs.again' : 'inventory.runs.generate')}</Button>
            {canManage && <Button variant="secondary" busy={ask.isPending || waiting} onClick={() => ask.mutate(true)}>{t('inventory.runs.generateSend')}</Button>}
          </div>
          <details className="text-sm">
            <summary className="cursor-pointer font-medium">{t('inventory.runs.nowTitle')}</summary>
            <div className="space-y-3 pt-3"><p className="opacity-80">{t('inventory.runs.nowHelp')}</p><ReportLink label={t('inventory.report')} /></div>
          </details>
        </section>
      )}
      {runs.data && (
        <section aria-label={t('inventory.runs.earlier')} className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-semibold">{t('inventory.runs.earlier')}</h2>
          <p className="text-sm opacity-80">{t('inventory.runs.help')}</p>
          {list.length === 0 && <EmptyState text={t('inventory.runs.none')} />}
          {list.length > 0 && (
            <Table headings={[t('inventory.runs.when'), t('inventory.runs.state'), t('inventory.runs.counts'), t('inventory.runs.mail'), '']}>
              {list.map((run) => (
                <tr key={run.id}>
                  <td>{when(run.createdAt, i18n.language)}<span className="block text-xs opacity-80">{run.requestedBy === 'automatic' ? t('inventory.connector.automatic') : run.requestedBy}</span></td>
                  <td><Badge tone={STATE_TONE[run.status]}>{t(`inventory.runs.states.${run.status}`)}</Badge>{run.status === 'failed' && <span className="block text-xs opacity-80">{failure(run)}</span>}</td>
                  <td>{run.status === 'ok' ? t('inventory.runs.countsText', { devices: run.devices, findings: run.findings }) : '—'}</td>
                  <td><Mail mail={run.mail} /></td>
                  <td>
                    <div className="flex flex-wrap items-center gap-3 md:justify-end">
                      {run.status === 'ok' && <a className="underline" href={`${base}/${run.id}/download`}>{t('inventory.runs.download')}</a>}
                      {run.status === 'ok' && <a className="underline" href={`${base}/${run.id}/sources.zip`}>{t('inventory.runs.sources')}</a>}
                      {canManage && run.status === 'ok' && <Button variant="secondary" busy={resend.isPending && resend.variables === run.id} onClick={() => resend.mutate(run.id)}>{t('inventory.runs.resend')}</Button>}
                      {canManage && <Confirm trigger={t('inventory.runs.remove')} title={t('inventory.runs.removeConfirm')} confirm={t('inventory.runs.remove')} cancel={t('inventory.cancel')} busy={remove.isPending && remove.variables === run.id} onConfirm={() => remove.mutate(run.id)} />}
                    </div>
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </section>
      )}
    </Page>
  );
}
