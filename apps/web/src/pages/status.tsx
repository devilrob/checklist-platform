import type { SystemStatus } from '@platform/contracts';
import { api, Icon, Notice, Page, TabBar } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorNotice } from '../forms.js';
import { AlertEmail, AlertsCard, TechnicalDetails } from './alerts.js';
import { SystemCard } from './system-actions.js';
import { HealthCards, useHealth } from './health.js';
import { UpdateHistoryCard } from './update-history.js';
import { UpdatesCard } from './updates.js';

const TABS = ['summary', 'email', 'updates'] as const;

export function StatusPage({ canClean }: { canClean: boolean }) {
  const { t, i18n } = useTranslation();
  const status = useQuery({ queryKey: ['status'], queryFn: () => api<SystemStatus>('GET', '/api/system/status') });
  const health = useHealth().data;
  const data = status.data;
  const [tab, setTab] = useState<(typeof TABS)[number]>(() => TABS.find((key) => key === new URLSearchParams(window.location.search).get('tab')) ?? 'summary');
  const well = data && health && data.workerRunning && data.backupsEnabled && health.state === 'healthy';
  return (
    <Page wide title={t('nav.status')}>
      <ErrorNotice error={status.error} />
      <TabBar
        label={t('nav.status')} current={tab} tabs={TABS.map((key) => ({ key, label: t(`status.tab.${key}`) }))}
        link={(entry, className, active) => <button key={entry.key} type="button" className={className} aria-current={active ? 'page' : undefined} onClick={() => setTab(entry.key as (typeof TABS)[number])}>{entry.label}</button>}
      />
      {tab === 'summary' && (
        <>
          {data && health && (
            <div className={`space-y-1 rounded-lg border px-4 py-3 ${well ? 'border-green-300 bg-green-50 text-green-950 dark:border-green-800 dark:bg-green-950 dark:text-green-50' : 'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-50'}`} role="status">
              <p className="flex items-center gap-3 text-lg font-semibold"><Icon name={well ? 'check' : 'bell'} className="h-6 w-6" />{t(well ? 'status.allWell' : 'status.needsAttention')}</p>
              <p className="text-sm">{t('status.version')} {data.version} · {t('status.lastBackup')}: {data.lastBackupAt ? new Date(data.lastBackupAt).toLocaleString(i18n.language, { dateStyle: 'medium', timeStyle: 'short' }) : t('status.none')}</p>
            </div>
          )}
          {data && !data.workerRunning && <Notice tone="error">{t('status.workerDown')}</Notice>}
          {data && !data.backupsEnabled && <Notice tone="error">{t('status.noBackups')}</Notice>}
          <AlertsCard />
          <HealthCards />
          <TechnicalDetails />
        </>
      )}
      {tab === 'email' && <AlertEmail />}
      {tab === 'updates' && (
        <div className="grid items-start gap-4 xl:grid-cols-2">
          <div className="space-y-4"><UpdatesCard /><UpdateHistoryCard canClean={canClean} /></div>
          <SystemCard canAct={canClean} />
        </div>
      )}
    </Page>
  );
}
