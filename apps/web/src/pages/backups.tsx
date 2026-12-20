import { api, Button, Card, Confirm, Field, Notice, Page, Select, useToast } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ErrorNotice, onSubmit } from '../forms.js';

interface Schedule { enabled: boolean; hour: number; keep: number; extraDirectory: string | null }
interface Backups {
  enabled: boolean;
  schedule: Schedule;
  state: { lastAttemptAt: string | null; lastSuccessAt: string | null; lastError: string | null };
  files: { name: string; bytes: number; createdAt: string }[];
}
interface Retention { auditDays: number; lastRun: { at: string; organizations: { auditEvents: number }[]; sessions: number; loginAttempts: number } | null }
interface Preview { dryRun: boolean; organizations: { auditEvents: number }[]; sessions: number; loginAttempts: number }

const megabytes = (bytes: number) => `${(bytes / 1_048_576).toFixed(1)} MB`;

export function BackupsPage() {
  const { t, i18n } = useTranslation();
  const queries = useQueryClient();
  const refresh = () => void queries.invalidateQueries({ queryKey: ['backups'] });
  const backups = useQuery({ queryKey: ['backups'], queryFn: () => api<Backups>('GET', '/api/system/backups') });
  const retention = useQuery({ queryKey: ['backups', 'retention'], queryFn: () => api<Retention>('GET', '/api/system/retention') });
  const save = useMutation({
    mutationFn: (values: Record<string, string>) => api('PUT', '/api/system/backups/schedule', { enabled: values.enabled === 'yes', hour: Number(values.hour), keep: Number(values.keep), extraDirectory: values.extraDirectory || null }),
    onSuccess: refresh,
  });
  const create = useMutation({ mutationFn: () => api('POST', '/api/system/backups'), onSuccess: refresh });
  const toast = useToast();
  const restore = useMutation({ mutationFn: (name: string) => api('POST', '/api/system/backups/restore', { backup: name }), onSuccess: () => toast('info', t('backups.restoreAsked')) });
  const remove = useMutation({ mutationFn: (name: string) => api('DELETE', `/api/system/backups/${encodeURIComponent(name)}`), onSuccess: refresh });
  const keep = useMutation({ mutationFn: (values: Record<string, string>) => api('PUT', '/api/system/retention', { auditDays: Number(values.auditDays) }), onSuccess: refresh });
  const preview = useMutation({ mutationFn: (dryRun: boolean) => api<Preview>('POST', '/api/system/retention/run', { dryRun }), onSuccess: refresh });
  const when = (value: string | null) => (value ? new Date(value).toLocaleString(i18n.language) : t('status.none'));
  const data = backups.data;
  const days = retention.data;
  const total = (run: Preview) => run.organizations.reduce((sum, item) => sum + item.auditEvents, 0);
  return (
    <Page
      title={t('backups.title')}
      actions={data && <Button onClick={() => create.mutate()} busy={create.isPending} disabled={!data.enabled}>{t('backups.create')}</Button>}
    >
      <ErrorNotice error={backups.error ?? save.error ?? create.error ?? remove.error} />
      {data && !data.enabled && <Notice tone="info">{t('backups.notConfigured')}</Notice>}
      {data && (
        <>
          <div className="grid items-start gap-4 lg:grid-cols-2">
          <Card title={t('backups.schedule')}>
            <p className="text-sm">{t('backups.last', { when: when(data.state.lastSuccessAt) })}</p>
            {data.state.lastError && <Notice tone="error">{t('backups.failed', { when: when(data.state.lastAttemptAt), error: data.state.lastError })}</Notice>}
            <form key={JSON.stringify(data.schedule)} className="space-y-3" onSubmit={onSubmit((values) => save.mutate(values))}>
              <Select label={t('backups.enabled')} name="enabled" defaultValue={data.schedule.enabled ? 'yes' : 'no'}>
                <option value="yes">{t('common.yes')}</option>
                <option value="no">{t('common.no')}</option>
              </Select>
              <Field label={t('backups.hour')} name="hour" type="number" min={0} max={23} defaultValue={data.schedule.hour} required />
              <Field label={t('backups.keep')} name="keep" type="number" min={2} max={100} defaultValue={data.schedule.keep} required />
              <Field label={t('backups.extra')} hint={t('backups.extraHint')} name="extraDirectory" defaultValue={data.schedule.extraDirectory ?? ''} />
              <Button type="submit" disabled={save.isPending}>{t('common.save')}</Button>
            </form>
          </Card>
          {days && (
            <Card title={t('backups.retention')}>
              <ErrorNotice error={keep.error ?? preview.error} />
              <p className="text-sm">{t('backups.retentionHelp')}</p>
              <form key={days.auditDays} className="flex items-end gap-2" onSubmit={onSubmit((values) => keep.mutate(values))}>
                <Field label={t('backups.auditDays')} name="auditDays" type="number" min={30} max={3650} defaultValue={days.auditDays} required />
                <Button type="submit" disabled={keep.isPending}>{t('common.save')}</Button>
              </form>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" onClick={() => preview.mutate(true)} disabled={preview.isPending}>{t('backups.preview')}</Button>
                <Confirm trigger={t('backups.runNow')} title={t('backups.confirmRun')} confirm={t('backups.runNow')} cancel={t('common.cancel')} onConfirm={() => preview.mutate(false)} />
              </div>
          {preview.data && <Notice tone="info">{t(preview.data.dryRun ? 'backups.wouldRemove' : 'backups.removed', { events: total(preview.data), sessions: preview.data.sessions, attempts: preview.data.loginAttempts })}</Notice>}
          {days.lastRun && <p className="text-sm">{t('backups.lastRun', { when: when(days.lastRun.at), events: days.lastRun.organizations.reduce((sum, item) => sum + item.auditEvents, 0) })}</p>}
            </Card>
          )}
          </div>
          <Card title={t('backups.files')}>
            <table className="w-full text-left text-sm">
              <thead><tr><th>{t('backups.name')}</th><th>{t('backups.size')}</th><th>{t('backups.date')}</th><th /></tr></thead>
              <tbody>
                {data.files.map((file) => (
                  <tr key={file.name}>
                    <td>{file.name}</td><td>{megabytes(file.bytes)}</td><td>{when(file.createdAt)}</td>
                    <td>
                      <Confirm trigger={t('backups.restore')} title={t('backups.confirmRestore', { name: file.name })} confirm={t('backups.restore')} cancel={t('common.cancel')} onConfirm={() => restore.mutate(file.name)} />{' '}
                      <Confirm trigger={t('backups.delete')} title={t('backups.confirmDelete', { name: file.name })} confirm={t('backups.delete')} cancel={t('common.cancel')} onConfirm={() => remove.mutate(file.name)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-sm">{t('backups.restoreHelp')}</p>
          </Card>
        </>
      )}
    </Page>
  );
}
