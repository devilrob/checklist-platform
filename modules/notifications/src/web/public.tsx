import { api, ApiError } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { PublicIncident } from '../model.js';
import { Badge } from './common.js';

/** The page anyone with the link reads, with no sign-in. It refreshes itself while the notice is open. */
export function StatusPage({ token }: { token: string }) {
  const { t, i18n } = useTranslation();
  const page = useQuery({ queryKey: ['status', token], queryFn: () => api<PublicIncident>('GET', `/api/notifications/public/${token}`), refetchInterval: 30_000, retry: false });
  const date = (value: string) => new Date(value).toLocaleString(i18n.language);
  const gone = page.error instanceof ApiError && page.error.status === 404;
  return (
    <main className="mx-auto max-w-2xl space-y-4 p-4">
      {page.isPending && <p>{t('notifications.loading')}</p>}
      {gone && <p role="alert">{t('notifications.public404')}</p>}
      {page.isError && !gone && <p role="alert">{t('notifications.public404')}</p>}
      {page.data && !page.isError && (
        <>
          <p className="text-sm opacity-70">{page.data.organization}</p>
          <h1 className="text-2xl font-semibold">{page.data.title}</h1>
          <p className="flex flex-wrap items-center gap-3"><Badge state={page.data.status} label={t(`notifications.status_.${page.data.status}`, { defaultValue: page.data.status })} /><span className="text-sm opacity-70">{page.data.number} · {t('notifications.updatedAt', { when: date(page.data.updatedAt) })}</span></p>
          <dl className="space-y-2">
            {Object.entries(page.data.fields).filter(([key]) => key !== 'services').map(([key, value]) => (
              <div key={key}><dt className="font-medium">{t(`notifications.fields.${key}`)}</dt><dd className="whitespace-pre-wrap">{/^\d{4}-\d\d-\d\dT.*Z$/.test(value) ? date(value) : value}</dd></div>
            ))}
          </dl>
          <h2 className="text-lg font-semibold">{t('notifications.timeline')}</h2>
          {page.data.updates.length === 0 && <p>{t('notifications.noUpdates')}</p>}
          <ol className="space-y-3">
            {page.data.updates.map((update) => (
              <li key={`${update.at}-${update.text}`} className="border-l-4 border-slate-300 pl-3 dark:border-slate-700">
                <p className="text-sm opacity-80">{date(update.at)}{update.status && ` · ${t(`notifications.status_.${update.status}`, { defaultValue: update.status })}`}</p>
                <p className="whitespace-pre-wrap">{update.text}</p>
              </li>
            ))}
          </ol>
        </>
      )}
    </main>
  );
}
