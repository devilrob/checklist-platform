import { api, Badge, Button, Card, Field, FilterFold, useToast } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ErrorNotice, onSubmit } from '../forms.js';

interface Alert { id: string; key: string; severity: 'info' | 'warning' | 'critical'; title: string; action: string; status: 'active' | 'acknowledged' | 'resolved'; count: number; lastAt: string }
interface Trail { at: string; method: string; path: string; status: number; milliseconds: number; requestId: string }

interface Overview {
  disk: { free: number; total: number } | null;
  recentErrors: Trail[];
  slowRequests: Trail[];
}

const gigabytes = (bytes: number) => `${(bytes / 1_073_741_824).toFixed(1)} GB`;

/** What a technician looks at when something is slow or fails; out of the way until opened. */
export function TechnicalDetails() {
  const { t, i18n } = useTranslation();
  const overview = useQuery({ queryKey: ['overview'], queryFn: () => api<Overview>('GET', '/api/system/overview'), refetchInterval: 60_000 });
  const data = overview.data;
  if (!data) return null;
  return (
    <FilterFold label={t('alerts.overview')} active={0}>
      <div className="space-y-4">
      {data.disk && <p className="text-sm"><strong>{t('alerts.disk')}</strong>: {t('alerts.diskFree', { free: gigabytes(data.disk.free), total: gigabytes(data.disk.total) })}</p>}
      {([['errors', data.recentErrors], ['slow', data.slowRequests]] as const).map(([name, list]) => (
        <section key={name}>
          <h3 className="font-semibold">{t(`alerts.${name}`)}</h3>
          {list.length === 0 ? <p className="text-sm">{t('alerts.noneSince')}</p> : (
            <ul className="space-y-1 text-sm">
              {list.map((entry) => (
                <li key={`${entry.at}${entry.requestId}`} className="break-all">{new Date(entry.at).toLocaleTimeString(i18n.language)} · {t('alerts.requestFor', { method: entry.method, path: entry.path, status: entry.status, ms: entry.milliseconds, id: entry.requestId })}</li>
              ))}
            </ul>
          )}
        </section>
      ))}
      </div>
    </FilterFold>
  );
}

interface Settings { emailEnabled: boolean; recipients: string[] }

/** Who is told by email when something goes wrong. */
export function AlertEmail() {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const toast = useToast();
  const settings = useQuery({ queryKey: ['alerts', 'settings'], queryFn: () => api<Settings>('GET', '/api/system/alerts/settings') });
  const save = useMutation({
    mutationFn: (values: Record<string, string>) => api('PUT', '/api/system/alerts/settings', { emailEnabled: values.emailEnabled === 'on', recipients: (values.recipients ?? '').split(/[\s,;]+/).filter(Boolean) }),
    onSuccess: () => { void queries.invalidateQueries({ queryKey: ['alerts'] }); toast('success', t('common.saved')); },
  });
  return (
    <Card title={t('alerts.email')}>
      <ErrorNotice error={settings.error ?? save.error} />
      {settings.data && (
        <form key={JSON.stringify(settings.data)} className="space-y-4" onSubmit={onSubmit((values) => save.mutate(values))}>
          <label className="flex items-center gap-2 font-medium"><input type="checkbox" name="emailEnabled" defaultChecked={settings.data.emailEnabled} /> {t('alerts.emailEnabled')}</label>
          <Field label={t('alerts.recipients')} hint={t('alerts.recipientsHint')} name="recipients" defaultValue={settings.data.recipients.join(', ')} />
          <Button type="submit" busy={save.isPending}>{t('common.save')}</Button>
        </form>
      )}
    </Card>
  );
}

/** What is wrong now and what to do about it; nothing when all is well. */
export function AlertsCard() {
  const { t, i18n } = useTranslation();
  const queries = useQueryClient();
  const refresh = () => { void queries.invalidateQueries({ queryKey: ['alerts'] }); void queries.invalidateQueries({ queryKey: ['overview'] }); };
  const list = useQuery({ queryKey: ['alerts', 'list'], queryFn: () => api<{ items: Alert[] }>('GET', '/api/system/alerts') });
  const ack = useMutation({ mutationFn: (id: string) => api('POST', `/api/system/alerts/${id}/ack`), onSuccess: refresh });
  const resolve = useMutation({ mutationFn: (id: string) => api('POST', `/api/system/alerts/${id}/resolve`), onSuccess: refresh });
  const open = (list.data?.items ?? []).filter((item) => item.status !== 'resolved');
  if (open.length === 0 && !list.error) return null;
  return (
    <Card title={t('alerts.title')}>
      <ErrorNotice error={list.error ?? ack.error ?? resolve.error} />
      <ul className="divide-y divide-slate-200 dark:divide-slate-800">
        {open.map((alert) => (
          <li key={alert.id} className="space-y-1 py-3 text-sm">
            <p className="flex flex-wrap items-center gap-2 font-medium"><Badge tone={alert.severity === 'critical' ? 'bad' : alert.severity === 'warning' ? 'warn' : 'neutral'}>{t(`alerts.severity.${alert.severity}`)}</Badge>{alert.title}{alert.status === 'acknowledged' ? ` (${t('alerts.seen')})` : ''}</p>
            {alert.action && <p>{alert.action}</p>}
            <p className="opacity-70">{t('alerts.since', { count: alert.count, when: new Date(alert.lastAt).toLocaleString(i18n.language) })}</p>
            <div className="mt-1 flex gap-2">
              {alert.status === 'active' && <Button variant="secondary" onClick={() => ack.mutate(alert.id)}>{t('alerts.ack')}</Button>}
              <Button variant="secondary" onClick={() => resolve.mutate(alert.id)}>{t('alerts.resolve')}</Button>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
