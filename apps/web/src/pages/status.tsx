import type { SystemStatus } from '@platform/contracts';
import { api, Badge, Notice, Page, TabBar } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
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
  const [tab, setTab] = useState<'summary' | 'updates'>('summary');
  const problems = data ? Number(!data.workerRunning) + Number(!data.backupsEnabled) : 0;
  return (
    <Page title={t('nav.status')}>
      <ErrorNotice error={status.error} />
      <TabBar
        label={t('nav.status')} current={tab}
        tabs={[{ key: 'summary', label: t('status.tabSummary') }, { key: 'updates', label: t('status.tabUpdates') }]}
        link={(entry, className, active) => <button key={entry.key} type="button" className={className} aria-current={active ? 'page' : undefined} onClick={() => setTab(entry.key as 'summary' | 'updates')}>{entry.label}</button>}
      />
      {tab === 'summary' && (
        <>
          {data && (
            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm dark:border-slate-800 dark:bg-slate-900" role="status">
              <Badge tone={problems > 0 ? 'bad' : 'ok'}>{problems > 0 ? t('status.needsAttention') : t('status.allWell')}</Badge>
              <span>{t('status.version')} {data.version} · {t('status.worker')}: {t(data.workerRunning ? 'status.running' : 'status.stopped')} · {t('status.lastBackup')}: {data.lastBackupAt ? new Date(data.lastBackupAt).toLocaleString(i18n.language) : t('status.none')}</span>
            </div>
          )}
          {data && !data.workerRunning && <Notice tone="error">{t('status.workerDown')}</Notice>}
          {data && !data.backupsEnabled && <Notice tone="error">{t('status.noBackups')}</Notice>}
          <AlertsCard />
          <div className="grid items-stretch gap-4 lg:grid-cols-2">
            <OverviewCard />
            <HealthCard />
          </div>
        </>
      )}
      {tab === 'updates' && (
        <>
          <SystemCard canAct={canClean} />
          <UpdatesCard />
          <UpdateHistoryCard canClean={canClean} />
        </>
      )}
    </Page>
  );
}
