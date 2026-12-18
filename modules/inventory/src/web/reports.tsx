import { api, Button, Card, Notice, Table } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Problem, when } from './common.js';

interface Run {
  id: string; requestedBy: string; createdAt: string; finishedAt: string | null; status: 'queued' | 'ok' | 'failed'; fileName: string; devices: number; findings: number;
  uploads: { source: string; fileName: string; at: string }[]; error: string; durationMs: number; mail: { state: 'none' | 'sent' | 'failed' | 'skipped'; at: string; to: string[]; reason: string };
}
const KEY = ['inventory', 'report-runs'];
const base = '/api/inventory/report-runs';

/** The reports asked for, with the workbook of each and what happened to its email. */
export function ReportRuns({ canManage }: { canManage: boolean }) {
  const { t, i18n } = useTranslation();
  const queries = useQueryClient();
  const [removing, setRemoving] = useState<string | null>(null);
  const runs = useQuery({ queryKey: KEY, queryFn: () => api<Run[]>('GET', base), refetchInterval: (query) => (query.state.data?.some((run) => run.status === 'queued') ? 3000 : false) });
  const refresh = () => void queries.invalidateQueries({ queryKey: KEY });
  const ask = useMutation({ mutationFn: (send: boolean) => api('POST', base, { send }), onSuccess: refresh });
  const resend = useMutation({ mutationFn: (id: string) => api('POST', `${base}/${id}/send`), onSuccess: () => setTimeout(refresh, 1500) });
  const remove = useMutation({ mutationFn: (id: string) => api('DELETE', `${base}/${id}`), onSuccess: () => { setRemoving(null); refresh(); } });
  return (
    <Card title={t('inventory.runs.title')}>
      <p className="text-sm opacity-80">{t('inventory.runs.help')}</p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => ask.mutate(false)} disabled={ask.isPending}>{t('inventory.runs.generate')}</Button>
        {canManage && <Button variant="secondary" onClick={() => ask.mutate(true)} disabled={ask.isPending}>{t('inventory.runs.generateSend')}</Button>}
      </div>
      <Problem error={ask.error ?? runs.error ?? resend.error ?? remove.error} />
      {runs.data && runs.data.length === 0 && <p>{t('inventory.runs.none')}</p>}
      {runs.data && runs.data.length > 0 && (
        <Table headings={[t('inventory.runs.when'), t('inventory.runs.who'), t('inventory.runs.state'), t('inventory.runs.counts'), t('inventory.runs.mail'), '']}>
          {runs.data.map((run) => (
            <tr key={run.id}>
              <td>{when(run.createdAt, i18n.language)}</td><td>{run.requestedBy === 'automatic' ? t('inventory.connector.automatic') : run.requestedBy}</td>
              <td>{t(`inventory.runs.states.${run.status}`)}{run.error ? `: ${run.error.startsWith('notes_required') ? t('inventory.errors.notes_required') : t('inventory.runs.failed')}` : ''}</td>
              <td>{run.status === 'ok' ? t('inventory.runs.countsText', { devices: run.devices, findings: run.findings }) : '—'}</td>
              <td>{run.mail.state === 'none' ? '—' : `${t(`inventory.runs.mails.${run.mail.state}`)}${run.mail.reason ? ` (${t(`inventory.runs.reasons.${run.mail.reason}`, { defaultValue: run.mail.reason })})` : ''}`}</td>
              <td className="space-x-2">
                {run.status === 'ok' && <a className="underline" href={`${base}/${run.id}/download`}>{t('inventory.runs.download')}</a>}
                {run.status === 'ok' && <a className="ml-2 underline" href={`${base}/${run.id}/sources.zip`}>{t('inventory.runs.sources')}</a>}
                {canManage && run.status === 'ok' && <Button variant="secondary" onClick={() => resend.mutate(run.id)} disabled={resend.isPending}>{t('inventory.runs.resend')}</Button>}
                {canManage && <Button variant="secondary" onClick={() => setRemoving(run.id)}>{t('inventory.runs.remove')}</Button>}
              </td>
            </tr>
          ))}
        </Table>
      )}
      {removing && (
        <div className="space-y-2">
          <Notice tone="info">{t('inventory.runs.removeConfirm')}</Notice>
          <div className="flex gap-2">
            <Button onClick={() => remove.mutate(removing)} disabled={remove.isPending}>{t('inventory.removeNow')}</Button>
            <Button variant="secondary" onClick={() => setRemoving(null)}>{t('inventory.cancel')}</Button>
          </div>
        </div>
      )}
    </Card>
  );
}
