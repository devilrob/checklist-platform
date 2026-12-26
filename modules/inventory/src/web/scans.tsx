import { api, Badge, EmptyState, FileButton, Notice, Table, upload } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { ReportInfo } from '../model.js';
import { Problem, when } from './common.js';
import { base, KEY } from './finding.js';

type Loaded = ReportInfo & { alreadyLoaded: boolean };

/** The scan reports loaded, by the automatic read or by hand. */
export function Scans({ canUpload }: { canUpload: boolean }) {
  const { t, i18n } = useTranslation();
  const queries = useQueryClient();
  const reports = useQuery({ queryKey: [...KEY, 'reports'], queryFn: () => api<ReportInfo[]>('GET', `${base}/reports`) });
  const send = useMutation({ mutationFn: (file: File) => upload<Loaded>(`${base}/reports`, file), onSuccess: () => void queries.invalidateQueries({ queryKey: KEY }) });
  const result = send.data;
  return (
    <section aria-label={t('inventory.vulns.reports')} className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-3xl text-sm opacity-80">{t('inventory.vulns.uploadHelp')}</p>
        {canUpload && <FileButton label={t('inventory.vulns.upload')} accept=".xml,text/xml" disabled={send.isPending} onFiles={([file]) => { if (file) send.mutate(file); }} />}
      </div>
      <Problem error={send.error ?? reports.error} />
      {result && (
        <Notice tone="success">
          {t(result.alreadyLoaded ? 'inventory.vulns.already' : 'inventory.vulns.loaded')}
          {!result.alreadyLoaded && Object.entries(result.outcome).filter(([key, value]) => value > 0 && key !== 'results').map(([key, value]) => <span key={key} className="block">{value} {t(`inventory.vulns.outcome.${key}`, { defaultValue: key })}</span>)}
        </Notice>
      )}
      {reports.data?.length === 0 && <EmptyState text={t('inventory.vulns.noReports')} />}
      {reports.data && reports.data.length > 0 && (
        <Table headings={[t('inventory.vulns.task'), t('inventory.vulns.scanned'), t('inventory.vulns.hosts'), t('inventory.vulns.results'), t('inventory.vulns.duration'), t('inventory.vulns.file')]}>
          {reports.data.map((report) => (
            <tr key={report.id}>
              <td className="font-medium">{report.taskName || report.taskId}</td><td>{when(report.scanEnd, i18n.language)}</td>
              <td>{report.hosts} {!report.hostsComplete && <span title={t('inventory.vulns.hostsIncomplete')}><Badge tone="warn">{t('inventory.vulns.incomplete')}</Badge></span>}</td>
              <td>{report.resultCount}{report.severity.critical !== undefined && <span className="block text-xs opacity-80">{(['critical', 'high', 'medium', 'low', 'log'] as const).map((key) => `${t(`inventory.vulns.severityShort.${key}`)} ${report.severity[key] ?? 0}`).join(' · ')}</span>}</td>
              <td>{report.durationSeconds === null ? '—' : t('inventory.vulns.minutes', { count: Math.max(1, Math.round(report.durationSeconds / 60)) })}</td>
              <td className="break-words">{report.fileName}<span className="block text-xs opacity-80">{report.uploadedBy === 'automatic' ? t('inventory.connector.automatic') : report.uploadedBy}</span></td>
            </tr>
          ))}
        </Table>
      )}
    </section>
  );
}
