import { AUDIT_DAYS } from '@platform/contracts';
import { api, Badge, Button, Card, Confirm, EmptyState, Field, Notice, Page, SectionNav, Table, useToast } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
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

const SECTIONS = ['files', 'schedule', 'retention'] as const;
const total = (run: { organizations: { auditEvents: number }[] }) => run.organizations.reduce((sum, item) => sum + item.auditEvents, 0);

function useWhen() {
  const { t, i18n } = useTranslation();
  return (value: string | null) => (value ? new Date(value).toLocaleString(i18n.language, { dateStyle: 'medium', timeStyle: 'short' }) : t('status.none'));
}

function Files({ data, onChanged }: { data: Backups; onChanged: () => void }) {
  const { t } = useTranslation();
  const when = useWhen();
  const toast = useToast();
  const restore = useMutation({ mutationFn: (name: string) => api('POST', '/api/system/backups/restore', { backup: name }), onSuccess: () => toast('info', t('backups.restoreAsked')) });
  const remove = useMutation({ mutationFn: (name: string) => api('DELETE', `/api/system/backups/${encodeURIComponent(name)}`), onSuccess: onChanged });
  return (
    <Card title={t('backups.files')}>
      <ErrorNotice error={restore.error ?? remove.error} />
      {data.files.length === 0 ? <EmptyState text={t('backups.noFiles')} note={data.enabled ? t('backups.noFilesHelp') : undefined} /> : (
        <Table headings={[t('backups.date'), t('backups.size'), t('backups.name'), '']}>
          {data.files.map((file) => (
            <tr key={file.name}>
              <td className="font-medium whitespace-nowrap">{when(file.createdAt)}</td><td className="whitespace-nowrap">{megabytes(file.bytes)}</td><td className="text-xs break-all">{file.name}</td>
              <td>
                <div className="flex flex-wrap justify-end gap-2">
                  <Confirm trigger={t('backups.restore')} title={t('backups.confirmRestore', { name: file.name })} confirm={t('backups.restore')} cancel={t('common.cancel')} onConfirm={() => restore.mutate(file.name)} />
                  <Confirm trigger={t('backups.delete')} title={t('backups.confirmDelete', { name: file.name })} confirm={t('backups.delete')} cancel={t('common.cancel')} onConfirm={() => remove.mutate(file.name)} />
                </div>
              </td>
            </tr>
          ))}
        </Table>
      )}
      <p className="text-sm opacity-80">{t('backups.restoreHelp')}</p>
    </Card>
  );
}

function ScheduleForm({ schedule, onSaved }: { schedule: Schedule; onSaved: () => void }) {
  const { t } = useTranslation();
  const save = useMutation({
    mutationFn: (values: Record<string, string>) => api('PUT', '/api/system/backups/schedule', { enabled: values.enabled === 'on', hour: Number(values.hour), keep: Number(values.keep), extraDirectory: values.extraDirectory || null }),
    onSuccess: onSaved,
  });
  return (
    <Card title={t('backups.schedule')}>
      <form className="space-y-4" onSubmit={onSubmit((values) => save.mutate(values))}>
        <label className="flex items-center gap-2 font-medium"><input type="checkbox" name="enabled" defaultChecked={schedule.enabled} /> {t('backups.enabled')}</label>
        <div className="grid gap-3 md:grid-cols-2">
          <Field label={t('backups.hour')} hint={t('backups.hourHint')} name="hour" type="number" min={0} max={23} defaultValue={schedule.hour} required />
          <Field label={t('backups.keep')} hint={t('backups.keepHint')} name="keep" type="number" min={2} max={100} defaultValue={schedule.keep} required />
        </div>
        <Field label={t('backups.extra')} hint={t('backups.extraHint')} name="extraDirectory" defaultValue={schedule.extraDirectory ?? ''} />
        <ErrorNotice error={save.error} />
        <Button type="submit" busy={save.isPending}>{t('common.save')}</Button>
      </form>
    </Card>
  );
}

function RetentionForm({ onSaved }: { onSaved: () => void }) {
  const { t } = useTranslation();
  const when = useWhen();
  const retention = useQuery({ queryKey: ['backups', 'retention'], queryFn: () => api<Retention>('GET', '/api/system/retention') });
  const keep = useMutation({ mutationFn: (values: Record<string, string>) => api('PUT', '/api/system/retention', { auditDays: Number(values.auditDays) }), onSuccess: onSaved });
  const run = useMutation({ mutationFn: (dryRun: boolean) => api<Preview>('POST', '/api/system/retention/run', { dryRun }), onSuccess: () => void retention.refetch() });
  const days = retention.data;
  if (!days) return <ErrorNotice error={retention.error} />;
  return (
    <Card title={t('backups.retention')}>
      <p className="text-sm">{t('backups.retentionHelp')}</p>
      <form key={days.auditDays} className="flex items-end gap-2" onSubmit={onSubmit((values) => keep.mutate(values))}>
        <Field label={t('backups.auditDays')} name="auditDays" type="number" min={AUDIT_DAYS.min} max={AUDIT_DAYS.max} defaultValue={days.auditDays} required />
        <Button type="submit" busy={keep.isPending}>{t('common.save')}</Button>
      </form>
      <ErrorNotice error={keep.error ?? run.error} />
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" busy={run.isPending} onClick={() => run.mutate(true)}>{t('backups.preview')}</Button>
        <Confirm trigger={t('backups.runNow')} title={t('backups.confirmRun')} confirm={t('backups.runNow')} cancel={t('common.cancel')} onConfirm={() => run.mutate(false)} />
      </div>
      {run.data && <Notice tone="info">{t(run.data.dryRun ? 'backups.wouldRemove' : 'backups.removed', { events: total(run.data), sessions: run.data.sessions, attempts: run.data.loginAttempts })}</Notice>}
      {days.lastRun && <p className="text-sm opacity-80">{t('backups.lastRun', { when: when(days.lastRun.at), events: total(days.lastRun) })}</p>}
    </Card>
  );
}

/** The copies first, with whether there is a good one; when they are made and what is thrown away, in their own sections. */
export function BackupsPage() {
  const { t } = useTranslation();
  const when = useWhen();
  const queries = useQueryClient();
  const toast = useToast();
  const [section, setSection] = useState<string>('files');
  const refresh = () => void queries.invalidateQueries({ queryKey: ['backups'] });
  const saved = () => { refresh(); toast('success', t('common.saved')); };
  const backups = useQuery({ queryKey: ['backups'], queryFn: () => api<Backups>('GET', '/api/system/backups') });
  const create = useMutation({ mutationFn: () => api('POST', '/api/system/backups'), onSuccess: () => { refresh(); toast('success', t('backups.made')); } });
  const data = backups.data;
  // One made by hand counts as a backup too; the state only follows the scheduled ones.
  const last = data ? [data.state.lastSuccessAt, ...data.files.map((file) => file.createdAt)].filter((at) => at !== null).sort().at(-1) ?? null : null;
  const state = !data?.enabled ? 'off' : data.state.lastError ? 'failed' : !last ? 'none' : data.schedule.enabled ? 'good' : 'manual';
  return (
    <Page wide title={t('backups.title')} actions={data && <Button onClick={() => create.mutate()} busy={create.isPending} disabled={!data.enabled}>{t('backups.create')}</Button>}>
      <ErrorNotice error={backups.error ?? create.error} />
      {data && (
        <>
          <p className="flex flex-wrap items-center gap-3 text-sm">
            <Badge tone={state === 'good' ? 'ok' : state === 'failed' || state === 'off' ? 'bad' : 'warn'}>{t(`backups.state.${state}`)}</Badge>
            {state === 'off' ? t('backups.notConfigured') : t('backups.last', { when: when(last) })}
          </p>
          {data.state.lastError && <Notice tone="error">{t('backups.failed', { when: when(data.state.lastAttemptAt), error: data.state.lastError })}</Notice>}
          <div className="flex flex-col gap-4 md:flex-row md:gap-6">
            <SectionNav label={t('backups.title')} current={section} onChange={setSection} sections={SECTIONS.map((key) => ({ key, label: t(`backups.${key}`) }))} />
            <div className="min-w-0 flex-1">
              {section === 'files' && <Files data={data} onChanged={refresh} />}
              {section === 'schedule' && <ScheduleForm key={JSON.stringify(data.schedule)} schedule={data.schedule} onSaved={saved} />}
              {section === 'retention' && <RetentionForm onSaved={saved} />}
            </div>
          </div>
        </>
      )}
    </Page>
  );
}
