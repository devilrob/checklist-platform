import { api, ApiError, Badge, Button, Notice, TabBar } from '@platform/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import type { Batch, Config, Department, PrinterUser, SendResult } from '../pin.js';

export const useDepartments = () => useQuery({ queryKey: ['printers', 'departments'], queryFn: () => api<Department[]>('GET', '/api/printers/departments') });
export const useConfig = () => useQuery({ queryKey: ['printers', 'config'], queryFn: () => api<Config>('GET', '/api/printers/config'), staleTime: 30_000 });
export const nameOf = (user: { firstName: string; lastName: string }) => `${user.firstName} ${user.lastName}`.trim();

export function Tabs({ current }: { current: string }) {
  const { t } = useTranslation();
  const tabs = [['', 'now'], ['/new', 'new'], ['/people', 'people'], ['/history', 'history'], ['/settings', 'settings']].map(([path, label]) => ({ key: `/printers${path}`, label: t(`printers.tabs.${label}`) }));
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

/** A moment in the company's clock, whatever the browser's is. */
export function useWhen(): (value: string | null) => string {
  const { i18n } = useTranslation();
  const zone = useConfig().data?.zone;
  return (value) => (value ? new Date(value).toLocaleString(i18n.language, { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: zone }) : '—');
}

/** Ours are codes; what a mail server answers is shown in its own words. */
export function useMailError(): (error: string) => string {
  const { t } = useTranslation();
  return (error) => (error === 'interrupted' || error === 'left_out' ? t(`printers.mailErrors.${error}`) : error);
}

/** Emails cannot leave until the company's mail server is set up. */
export function MailMissing() {
  const { t } = useTranslation();
  const config = useConfig();
  if (!config.data || config.data.mail) return null;
  return <Notice tone="info">{t('printers.mailMissing')} <Link to="/configuration/mail" className="font-medium underline">{t('printers.openMail')}</Link></Notice>;
}

/** What is left to do for a person, in words. */
export function Left({ user }: { user: PrinterUser }) {
  const { t } = useTranslation();
  if (user.status === 'inactive') return <Badge>{t('printers.statuses.inactive')}</Badge>;
  return (
    <span className="flex flex-wrap gap-1.5">
      {user.loadedAt && user.toldAt && <Badge tone="ok">{t('printers.ready')}</Badge>}
      {!user.loadedAt && <Badge tone="warn">{t('printers.notLoaded')}</Badge>}
      {!user.toldAt && user.mail === null && <Badge tone="warn">{t('printers.notTold')}</Badge>}
      {user.mail === 'sending' && <Badge tone="warn">{t('printers.mailSending')}</Badge>}
      {user.mail === 'failed' && <Badge tone="bad">{t('printers.mailFailed')}</Badge>}
    </span>
  );
}

/** What was queued and how far the emails have got. */
export function Sending({ result }: { result: SendResult }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const reason = useMailError();
  const batch = useQuery({
    queryKey: ['printers', 'batch', result.batchId],
    enabled: result.queued > 0,
    queryFn: () => api<Batch>('GET', `/api/printers/batches/${result.batchId}`),
    refetchInterval: (query) => (query.state.data && query.state.data.pending === 0 ? false : 1500),
  });
  const { data } = batch;
  const finished = data?.pending === 0;
  // The lists say what is left, so they are read again once the emails have gone out.
  useEffect(() => { if (finished) for (const key of ['now', 'list', 'user', 'activity']) void queries.invalidateQueries({ queryKey: ['printers', key] }); }, [finished]);
  return (
    <div className="space-y-1">
      <Notice tone={finished && data.failed === 0 ? 'success' : 'info'}>
        {finished ? t('printers.progress', { sent: data.sent, total: data.total }) : result.queued > 0 && t('printers.queued', { count: result.queued })}
        {result.inProgress > 0 && ` ${t('printers.alreadyQueued', { count: result.inProgress })}`}
        {result.inactive > 0 && ` ${t('printers.skippedInactive', { count: result.inactive })}`}
      </Notice>
      {data?.problems.map((problem) => <Notice key={problem.userId} tone="error">{problem.name}: {reason(problem.error)}</Notice>)}
    </div>
  );
}

export function Pager({ page, total, pageSize, onPage }: { page: number; total: number; pageSize: number; onPage: (page: number) => void }) {
  const { t } = useTranslation();
  const last = Math.max(1, Math.ceil(total / pageSize));
  if (last === 1 && page <= 1) return null;
  return (
    <div className="flex items-center gap-3">
      <Button variant="secondary" disabled={page <= 1} onClick={() => onPage(Math.min(page - 1, last))}>{t('printers.previous')}</Button>
      <span className="text-sm">{page} / {last}</span>
      <Button variant="secondary" disabled={page >= last} onClick={() => onPage(page + 1)}>{t('printers.next')}</Button>
    </div>
  );
}
