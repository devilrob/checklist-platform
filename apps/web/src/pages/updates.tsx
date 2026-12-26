import type { UpdateInfo } from '@platform/contracts';
import { api, Button, Card, Confirm, Notice } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorNotice } from '../forms.js';

/** The updater reports in English and with server paths; the page shows its own wording for the steps it knows. */
const STEPS: [RegExp, string][] = [
  [/^Version (\S+) found; downloading/, 'found'],
  [/^Version (\S+) is the latest/, 'latest'],
  [/^Version (\S+) verified and unpacked/, 'verified'],
  [/^Database backed up/, 'backup'],
  [/^Version (\S+) did not start; going back/, 'rolledBack'],
  [/^Version (\S+) is running/, 'running'],
  [/^PostgreSQL (\S+) is current/, 'dbCurrent'],
  [/^PostgreSQL (\S+) is running/, 'dbUpdated'],
  [/^PostgreSQL (\S+) did not work; going back/, 'dbRolledBack'],
  [/^This release does not carry PostgreSQL/, 'noDatabase'],
  [/^PostgreSQL was not updated/, 'dbSkipped'],
];

/** What an administrator needs to install a new version: what it brings, one button, and what is happening. */
export function UpdatesCard() {
  const { t, i18n } = useTranslation();
  const stepText = (step: string) => {
    for (const [pattern, key] of STEPS) {
      const match = pattern.exec(step);
      if (match) return t(`updates.step.${key}`, { version: match[1] ?? '' });
    }
    return t('updates.step.other');
  };
  const queries = useQueryClient();
  // After the button is pressed the page keeps asking quickly: the application restarts in the middle of an update.
  const [following, setFollowing] = useState<string | null>(null);
  const info = useQuery({
    queryKey: ['updates'],
    queryFn: () => api<UpdateInfo>('GET', '/api/system/updates'),
    refetchInterval: (query) => (following || query.state.data?.progress?.state === 'running' ? 3000 : 60_000),
    retry: false,
  });
  const install = useMutation({
    mutationFn: () => api<{ id: string }>('POST', '/api/system/updates/install'),
    onSuccess: ({ id }) => {
      setFollowing(id);
      void queries.invalidateQueries({ queryKey: ['updates'] });
    },
  });
  const check = useMutation({
    mutationFn: () => api<UpdateInfo>('POST', '/api/system/updates/check'),
    onSuccess: (fresh) => queries.setQueryData(['updates'], fresh),
  });
  const data = info.data;
  const progress = data?.progress;
  // The application is not answering while it restarts: that is part of the update, not an error to show.
  // Followed only until the request that was just sent reaches an end; an older update's result does not count.
  const ended = Boolean(following && progress?.id === following && progress.state !== 'running');
  const restarting = Boolean(following) && !ended && info.isError;
  if (!data && !restarting) return <ErrorNotice error={info.error} />;
  const running = progress?.state === 'running' || restarting;
  const finished = ended;

  return (
    <Card title={t('updates.title')}>
      {data && (
        <p className="text-sm">
          {t('updates.current', { version: data.current })}
          {' · '}
          {data.available ? t('updates.available', { version: data.available.version }) : t('updates.latest')}
        </p>
      )}
      {data?.configured && !running && (
        <div className="mt-2">
          <Button variant="secondary" onClick={() => check.mutate()} busy={check.isPending}>{t('updates.check')}</Button>
        </div>
      )}
      <ErrorNotice error={check.error} />
      {data?.checkFailed && <Notice tone="error">{t('updates.checkFailed')}</Notice>}
      {data && !data.configured && <Notice tone="info">{t('updates.notConfigured')}</Notice>}
      {data?.configured && !data.updaterRunning && !restarting && <Notice tone="error">{t('updates.updaterDown')}</Notice>}
      {data?.available && (
        <div className="mt-3 space-y-2">
          <h3 className="font-medium">{t('updates.news')}</h3>
          <p className="whitespace-pre-wrap text-sm">{data.available.notes || t('updates.noNotes')}</p>
          {!running && (
            <Confirm main
              trigger={t('updates.install')}
              title={t('updates.confirm', { version: data.available.version })}
              confirm={t('updates.install')}
              cancel={t('common.cancel')}
              onConfirm={() => install.mutate()}
            />
          )}
        </div>
      )}
      <ErrorNotice error={install.error} />
      {restarting && <Notice tone="info">{t('updates.restarting')}</Notice>}
      {progress && (running || finished || progress.state === 'failed') && (
        <div className="mt-3 space-y-2" aria-live="polite">
          <h3 className="font-medium">
            {t(`updates.state.${progress.state}`)}
            {progress.finishedAt ? ` · ${new Date(progress.finishedAt).toLocaleString(i18n.language)}` : ''}
          </h3>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {progress.steps.map((step, index) => <li key={`${index}-${step}`}>{stepText(step)}</li>)}
          </ul>
          {progress.state === 'failed' && <Notice tone="error">{t(progress.error === 'interrupted' ? 'updates.interrupted' : 'updates.failed')}</Notice>}
          {progress.state === 'done' && progress.to && progress.to !== progress.from && (
            <>
              <Notice tone="success">{t('updates.done', { version: progress.to })}</Notice>
              <Button onClick={() => window.location.reload()}>{t('updates.reload')}</Button>
            </>
          )}
        </div>
      )}
    </Card>
  );
}
