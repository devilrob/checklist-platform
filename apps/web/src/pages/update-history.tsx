import { api, Button, Card, Confirm, Notice, Select } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorNotice } from '../forms.js';

interface Entry { id: string; requestedBy: string; fromVersion: string | null; toVersion: string | null; state: 'running' | 'done' | 'failed'; startedAt: string; steps: number; error: string | null }

/** The updates this installation has done, each with what it did step by step. */
export function UpdateHistoryCard({ canClean }: { canClean: boolean }) {
  const { t, i18n } = useTranslation();
  const queries = useQueryClient();
  const [open, setOpen] = useState<string | null>(null);
  const [age, setAge] = useState('90');
  const refresh = () => void queries.invalidateQueries({ queryKey: ['update-history'] });
  const history = useQuery({ queryKey: ['update-history'], queryFn: () => api<Entry[]>('GET', '/api/system/updates/history') });
  const log = useQuery({ queryKey: ['update-history', open], enabled: open !== null, queryFn: () => api<{ steps: string[]; error: string | null }>('GET', `/api/system/updates/history/${open}/log`) });
  const clean = useMutation({ mutationFn: () => api<{ removed: number }>('POST', '/api/system/updates/history/cleanup', { olderThanDays: age === 'all' ? null : Number(age) }), onSuccess: refresh });
  const reconcile = useMutation({ mutationFn: () => api('POST', '/api/system/updates/history/reconcile'), onSuccess: refresh });
  return (
    <Card title={t('updateHistory.title')}>
      <ErrorNotice error={history.error ?? log.error ?? clean.error ?? reconcile.error} />
      {history.data?.length === 0 && <p className="text-sm">{t('updateHistory.none')}</p>}
      <ul className="space-y-1 text-sm">
        {history.data?.map((entry) => (
          <li key={entry.id}>
            <button type="button" className="underline" aria-expanded={open === entry.id} onClick={() => setOpen(open === entry.id ? null : entry.id)}>
              {new Date(entry.startedAt).toLocaleString(i18n.language)} · {entry.fromVersion ?? '?'} → {entry.toVersion ?? '?'} · {t(`updateHistory.state.${entry.state}`)}
            </button>
            {open === entry.id && log.data && (
              <ol className="mt-1 list-decimal pl-6">
                {log.data.steps.map((step, index) => <li key={`${index}${step}`}>{step}</li>)}
                {log.data.error && <li><strong>{log.data.error}</strong></li>}
              </ol>
            )}
          </li>
        ))}
      </ul>
      {canClean && (
        <div className="flex flex-wrap items-end gap-2">
          <Select label={t('updateHistory.older')} value={age} onChange={(event) => setAge(event.target.value)}>
            <option value="30">30</option><option value="90">90</option><option value="180">180</option><option value="all">{t('updateHistory.all')}</option>
          </Select>
          <Confirm trigger={t('updateHistory.clean')} title={t('updateHistory.confirmClean')} confirm={t('updateHistory.clean')} cancel={t('common.cancel')} onConfirm={() => clean.mutate()} />
          <Button variant="secondary" onClick={() => reconcile.mutate()} disabled={reconcile.isPending}>{t('updateHistory.reconcile')}</Button>
        </div>
      )}
      {clean.data && <Notice tone="info">{t('updateHistory.removed', { count: clean.data.removed })}</Notice>}
    </Card>
  );
}
