import { api, Button, Card, Confirm, Notice, useToast } from '@platform/ui';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ErrorNotice } from '../forms.js';

interface Info {
  version: string;
  build: { build: string | null; commit: string | null; branch: string | null; date: string | null } | null;
  node: string; platform: string; arch: string; uptimeSeconds: number; memoryMb: number; updaterRunning: boolean; rollbackTo: string | null;
}

const duration = (seconds: number) => `${Math.floor(seconds / 86_400)} d ${Math.floor((seconds % 86_400) / 3_600)} h ${Math.floor((seconds % 3_600) / 60)} min`;

/** What is running, and the three things only the updater can do: restart, go back one version, and (on the backups page) restore. */
export function SystemCard({ canAct }: { canAct: boolean }) {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const info = useQuery({ queryKey: ['system-info'], queryFn: () => api<Info>('GET', '/api/system/info'), refetchInterval: 60_000 });
  const asked = () => toast('info', t('system.asked'));
  const restart = useMutation({ mutationFn: () => api('POST', '/api/system/restart'), onSuccess: asked });
  const rollback = useMutation({ mutationFn: () => api('POST', '/api/system/updates/rollback'), onSuccess: asked });
  const data = info.data;
  return (
    <Card title={t('system.title')}>
      <ErrorNotice error={info.error ?? restart.error ?? rollback.error} />
      {data && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt>{t('system.version')}</dt><dd>v{data.version}{data.build?.build ? ` (build ${data.build.build})` : ''}</dd>
          {data.build?.commit && <><dt>{t('system.commit')}</dt><dd>{data.build.commit.slice(0, 10)} · {data.build.branch}</dd></>}
          {data.build?.date && <><dt>{t('system.built')}</dt><dd>{new Date(data.build.date).toLocaleString(i18n.language)}</dd></>}
          <dt>Node</dt><dd>{data.node} · {data.platform} {data.arch}</dd>
          <dt>{t('system.uptime')}</dt><dd>{duration(data.uptimeSeconds)}</dd>
          <dt>{t('system.memory')}</dt><dd>{data.memoryMb} MB</dd>
        </dl>
      )}
      {canAct && data && !data.updaterRunning && <Notice tone="info">{t('system.noUpdater')}</Notice>}
      {canAct && data?.updaterRunning && (
        <div className="flex flex-wrap gap-2">
          <Confirm trigger={t('system.restart')} title={t('system.confirmRestart')} confirm={t('system.restart')} cancel={t('common.cancel')} onConfirm={() => restart.mutate()} />
          {data.rollbackTo
            ? <Confirm trigger={t('system.rollback', { version: data.rollbackTo })} title={t('system.confirmRollback', { version: data.rollbackTo })} confirm={t('system.rollbackShort')} cancel={t('common.cancel')} onConfirm={() => rollback.mutate()} />
            : <Button variant="secondary" disabled>{t('system.noRollback')}</Button>}
        </div>
      )}
    </Card>
  );
}
