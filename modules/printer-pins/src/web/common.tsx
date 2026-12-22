import { api, ApiError, Notice, TabBar } from '@platform/ui';
import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { Batch, Department, SendResult } from '../pin.js';

export const useDepartments = () => useQuery({ queryKey: ['printers', 'departments'], queryFn: () => api<Department[]>('GET', '/api/printers/departments') });

export function Tabs({ current }: { current: string }) {
  const { t } = useTranslation();
  const tabs = [
    { key: '/printers', label: t('printers.tabPeople') },
    { key: '/printers/activity', label: t('printers.activity') },
    { key: '/printers/setup', label: t('printers.tabSettings') },
  ];
  return (
    <TabBar
      label={t('printers.title')} current={current} tabs={tabs}
      link={(tab, className, active) => <Link key={tab.key} to={tab.key} className={className} aria-current={active ? 'page' : undefined}>{tab.label}</Link>}
    />
  );
}

export function Problem({ error }: { error: unknown }) {
  const { t } = useTranslation();
  if (!error) return null;
  const code = error instanceof ApiError ? error.code : 'failed';
  return <Notice tone="error">{t(`printers.errors.${code}`, { defaultValue: t(code === 'forbidden' ? 'errors.forbidden' : 'printers.errors.failed') })}</Notice>;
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
