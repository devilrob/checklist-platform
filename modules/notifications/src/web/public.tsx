import { api, ApiError, Icon, Notice } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { type PublicIncident, SPECS } from '../model.js';
import { Badge, KIND_ICON, when } from './common.js';

/** The page anyone with the link reads, with no sign-in. It refreshes itself while the notice is open. */
export function StatusPage({ token, logo }: { token: string; logo?: ReactNode }) {
  const { t, i18n } = useTranslation();
  const page = useQuery({
    queryKey: ['status', token], queryFn: () => api<PublicIncident>('GET', `/api/notifications/public/${token}`), refetchInterval: 30_000,
    retry: (count, error) => count < 2 && !(error instanceof ApiError && error.status === 404),
  });
  const gone = page.error instanceof ApiError && page.error.status === 404;
  const data = gone ? undefined : page.data;
  const date = (value: string) => when(value, i18n.language, data?.zone, true);
  const label = (status: string) => t(`notifications.status_.${status}`, { defaultValue: status });
  return (
    <main className="mx-auto max-w-2xl space-y-4 p-4">
      {page.isPending && <p>{t('notifications.loading')}</p>}
      {gone && <p role="alert">{t('notifications.public404')}</p>}
      {/* A connection that fails for a moment says so; it does not mean that the notice is gone. */}
      {page.isError && !gone && <Notice tone="error">{t(data ? 'notifications.publicOld' : 'notifications.publicFailed', { at: new Date(page.dataUpdatedAt).toLocaleTimeString(i18n.language, { hour: 'numeric', minute: '2-digit' }) })}</Notice>}
      {data && (
        <>
          <div className="flex flex-col items-center gap-2 pt-4 text-center">{logo}<p className="font-semibold">{data.organization}</p></div>
          <header className="flex items-start gap-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-slate-200 dark:bg-slate-800"><Icon name={KIND_ICON[data.type]} className="h-7 w-7" /></span>
            <div className="min-w-0 space-y-1">
              <p className="text-sm">{t(`notifications.types.${data.type}`)}</p>
              <h1 className="text-2xl font-semibold break-words">{data.title}</h1>
              <p className="flex flex-wrap items-center gap-3"><Badge state={data.status} label={label(data.status)} /><span className="text-sm opacity-80">{data.number} · {t('notifications.updatedAt', { when: date(data.updatedAt) })}</span></p>
            </div>
          </header>
          <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-lg font-semibold">{t('notifications.timeline')}</h2>
            {data.updates.length === 0 && <p>{t('notifications.noUpdates')}</p>}
            <ol className="space-y-3">
              {data.updates.map((update) => (
                <li key={`${update.at}-${update.text}`} className="border-l-4 border-blue-600 pl-3">
                  <p className="flex flex-wrap items-center gap-2 text-sm"><span className="opacity-80">{date(update.at)}</span>{update.status && <Badge state={update.status} label={label(update.status)} />}</p>
                  <p className="break-words whitespace-pre-wrap">{update.text}</p>
                </li>
              ))}
            </ol>
          </section>
          <dl className="space-y-2 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            {SPECS[data.type].filter((spec) => spec.key !== 'services' && data.fields[spec.key]).map((spec) => (
              <div key={spec.key}><dt className="font-medium">{t(`notifications.fields.${spec.key}`)}</dt><dd className="break-words whitespace-pre-wrap">{spec.kind === 'when' ? date(data.fields[spec.key]!) : data.fields[spec.key]}</dd></div>
            ))}
          </dl>
        </>
      )}
    </main>
  );
}
