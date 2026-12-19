import type { SystemStatus } from '@platform/contracts';
import { api, Card, Notice, Page } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ErrorNotice } from '../forms.js';
import { AlertsCard, OverviewCard } from './alerts.js';
import { SystemCard } from './system-actions.js';
import { HealthCard } from './health.js';
import { UpdateHistoryCard } from './update-history.js';
import { UpdatesCard } from './updates.js';

export function StatusPage({ canClean }: { canClean: boolean }) {
  const { t, i18n } = useTranslation();
  const status = useQuery({ queryKey: ['status'], queryFn: () => api<SystemStatus>('GET', '/api/system/status') });
  const data = status.data;
  return (
    <Page title={t('nav.status')}>
      <ErrorNotice error={status.error} />
      {data && (
        <>
          {!data.workerRunning && <Notice tone="error">{t('status.workerDown')}</Notice>}
          {!data.backupsEnabled && <Notice tone="error">{t('status.noBackups')}</Notice>}
          <Card>
            <dl className="grid gap-2 text-sm sm:grid-cols-[14rem_1fr]">
              <dt className="font-medium">{t('status.version')}</dt>
              <dd>{data.version}</dd>
              <dt className="font-medium">{t('status.worker')}</dt>
              <dd>{t(data.workerRunning ? 'status.running' : 'status.stopped')}</dd>
              <dt className="font-medium">{t('status.lastBackup')}</dt>
              <dd>{data.lastBackupAt ? new Date(data.lastBackupAt).toLocaleString(i18n.language) : t('status.none')}</dd>
            </dl>
          </Card>
        </>
      )}
      <AlertsCard />
      <OverviewCard />
      <SystemCard canAct={canClean} />
      <HealthCard />
      <UpdatesCard />
      <UpdateHistoryCard canClean={canClean} />
    </Page>
  );
}
