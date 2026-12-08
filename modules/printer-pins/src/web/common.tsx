import { api, ApiError, Notice } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { Batch, Department, SendResult } from '../pin.js';

export const useDepartments = () => useQuery({ queryKey: ['printers', 'departments'], queryFn: () => api<Department[]>('GET', '/api/printers/departments') });

export function Problem({ error }: { error: unknown }) {
  const { t } = useTranslation();
  if (!error) return null;
  const code = error instanceof ApiError ? error.code : 'failed';
  return <Notice tone="error">{t(`printers.errors.${code}`, { defaultValue: t('printers.errors.failed') })}</Notice>;
}

/** What was queued and how far the emails have got. */
export function Sending({ result }: { result: SendResult }) {
  const { t } = useTranslation();
  const batch = useQuery({
    queryKey: ['printers', 'batch', result.batchId],
    enabled: result.queued > 0,
    queryFn: () => api<Batch>('GET', `/api/printers/batches/${result.batchId}`),
    refetchInterval: (query) => (query.state.data && query.state.data.pending === 0 ? false : 1500),
  });
  const data = batch.data;
  return (
    <div className="space-y-1">
      <Notice tone="info">
        {t('printers.queued', { count: result.queued })}
        {result.inProgress > 0 && ` ${t('printers.alreadyQueued', { count: result.inProgress })}`}
        {result.inactive > 0 && ` ${t('printers.skippedInactive', { count: result.inactive })}`}
        {data && ` ${data.pending ? t('printers.sending') : t('printers.progress', { sent: data.sent, total: data.total, failed: data.failed, skipped: data.skipped })}`}
      </Notice>
      {data?.problems.map((problem) => <Notice key={problem.userId} tone="error">{problem.name}: {problem.error}</Notice>)}
    </div>
  );
}
