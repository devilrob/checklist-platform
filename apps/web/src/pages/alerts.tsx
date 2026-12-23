import { api, Button, Card, Field, Notice, Select } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useActionText } from '../action-text.js';
import { ErrorNotice, onSubmit } from '../forms.js';

interface Alert { id: string; key: string; severity: 'info' | 'warning' | 'critical'; title: string; action: string; status: 'active' | 'acknowledged' | 'resolved'; count: number; lastAt: string }
interface Trail { at: string; method: string; path: string; status: number; milliseconds: number; requestId: string }

interface Overview {
  worker: { running: boolean };
  backups: { enabled: boolean; lastSuccessAt: string | null; lastError: string | null };
  disk: { free: number; total: number } | null;
  alerts: { active: number; critical: number; warning: number };
  recentErrors: Trail[];
  slowRequests: Trail[];
  recentActivity: { at: string; actor: string; action: string; target: string }[];
}

const gigabytes = (bytes: number) => `${(bytes / 1_073_741_824).toFixed(1)} GB`;

/** One look at the state of the installation: what is running, what needs attention, and what happened lately. */
export function OverviewCard() {
  const { t, i18n } = useTranslation();
  const actionText = useActionText();
  const overview = useQuery({ queryKey: ['overview'], queryFn: () => api<Overview>('GET', '/api/system/overview'), refetchInterval: 60_000 });
  const data = overview.data;
  if (!data) return null;
  return (
    <Card title={t('alerts.overview')}>
      <dl className="grid gap-2 text-sm sm:grid-cols-[14rem_1fr]">
        <dt className="font-medium">{t('alerts.openAlerts')}</dt>
        <dd>{t('alerts.counts', { critical: data.alerts.critical, warning: data.alerts.warning })}</dd>
        {data.disk && (
          <>
            <dt className="font-medium">{t('alerts.disk')}</dt>
            <dd>{t('alerts.diskFree', { free: gigabytes(data.disk.free), total: gigabytes(data.disk.total) })}</dd>
          </>
        )}
      </dl>
      {([['errors', data.recentErrors], ['slow', data.slowRequests]] as const).map(([name, list]) => (
        <section key={name}>
          <h3 className="font-semibold">{t(`alerts.${name}`)}</h3>
          {list.length === 0 ? <p className="text-sm">{t('alerts.noneSince')}</p> : (
            <ul className="space-y-1 text-sm">
              {list.map((entry) => (
                <li key={`${entry.at}${entry.requestId}`}>{new Date(entry.at).toLocaleTimeString(i18n.language)} · {t('alerts.requestFor', { method: entry.method, path: entry.path, status: entry.status, ms: entry.milliseconds, id: entry.requestId })}</li>
              ))}
            </ul>
          )}
        </section>
      ))}
      <h3 className="font-semibold">{t('alerts.recent')}</h3>
      <ul className="space-y-1 text-sm">
        {data.recentActivity.map((event) => (
          <li key={`${event.at}${event.action}${event.target}`}>{new Date(event.at).toLocaleString(i18n.language)} · {event.actor} · <span title={event.action}>{actionText(event.action)}</span>{event.target ? ` · ${event.target}` : ''}</li>
        ))}
      </ul>
    </Card>
  );
}

export function AlertsCard() {
  const { t, i18n } = useTranslation();
  const queries = useQueryClient();
  const refresh = () => { void queries.invalidateQueries({ queryKey: ['alerts'] }); void queries.invalidateQueries({ queryKey: ['overview'] }); };
  const list = useQuery({ queryKey: ['alerts', 'list'], queryFn: () => api<{ items: Alert[] }>('GET', '/api/system/alerts') });
  const settings = useQuery({ queryKey: ['alerts', 'settings'], queryFn: () => api<{ emailEnabled: boolean; recipients: string[] }>('GET', '/api/system/alerts/settings') });
  const ack = useMutation({ mutationFn: (id: string) => api('POST', `/api/system/alerts/${id}/ack`), onSuccess: refresh });
  const resolve = useMutation({ mutationFn: (id: string) => api('POST', `/api/system/alerts/${id}/resolve`), onSuccess: refresh });
  const save = useMutation({
    mutationFn: (values: Record<string, string>) => api('PUT', '/api/system/alerts/settings', { emailEnabled: values.emailEnabled === 'yes', recipients: (values.recipients ?? '').split(/[\s,;]+/).filter(Boolean) }),
    onSuccess: refresh,
  });
  const open = (list.data?.items ?? []).filter((item) => item.status !== 'resolved');
  return (
    <Card title={t('alerts.title')}>
      <ErrorNotice error={list.error ?? ack.error ?? resolve.error ?? save.error} />
      {open.length === 0 && <Notice tone="success">{t('alerts.noneSince')}</Notice>}
      <ul className="space-y-2">
        {open.map((alert) => (
          <li key={alert.id} className="rounded border p-2 text-sm">
            <p><strong>{t(`alerts.severity.${alert.severity}`)}</strong> · {alert.title}{alert.status === 'acknowledged' ? ` (${t('alerts.seen')})` : ''}</p>
            {alert.action && <p>{alert.action}</p>}
            <p className="opacity-70">{t('alerts.since', { count: alert.count, when: new Date(alert.lastAt).toLocaleString(i18n.language) })}</p>
            <div className="mt-1 flex gap-2">
              {alert.status === 'active' && <Button variant="secondary" onClick={() => ack.mutate(alert.id)}>{t('alerts.ack')}</Button>}
              <Button variant="secondary" onClick={() => resolve.mutate(alert.id)}>{t('alerts.resolve')}</Button>
            </div>
          </li>
        ))}
      </ul>
      {settings.data && (
        <form key={JSON.stringify(settings.data)} className="space-y-3" onSubmit={onSubmit((values) => save.mutate(values))}>
          <h3 className="font-semibold">{t('alerts.email')}</h3>
          <Select label={t('alerts.emailEnabled')} name="emailEnabled" defaultValue={settings.data.emailEnabled ? 'yes' : 'no'}>
            <option value="no">{t('common.no')}</option>
            <option value="yes">{t('common.yes')}</option>
          </Select>
          <Field label={t('alerts.recipients')} hint={t('alerts.recipientsHint')} name="recipients" defaultValue={settings.data.recipients.join(', ')} />
          <Button type="submit" disabled={save.isPending}>{t('common.save')}</Button>
        </form>
      )}
    </Card>
  );
}
