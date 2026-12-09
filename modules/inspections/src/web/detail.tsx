import { api, Button, Card, Notice, Page } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import type { InspectionDetail } from '../model.js';
import { Badge, Chip, Problem, temperature, when } from './common.js';

export function DetailPage({ permissions }: { permissions: string[] }) {
  const { t, i18n } = useTranslation();
  const { id } = useParams({ strict: false }) as { id: string };
  const queries = useQueryClient();
  const detail = useQuery({
    queryKey: ['inspections', 'detail', id],
    queryFn: () => api<InspectionDetail>('GET', `/api/inspections/inspections/${id}`),
    // While the report is built or the email is on its way the page keeps itself up to date.
    refetchInterval: (query) => (query.state.data && (query.state.data.reportStatus === 'pending' || query.state.data.emailStatus === 'pending' || query.state.data.emailStatus === 'sending') ? 2000 : false),
  });
  const config = useQuery({ queryKey: ['inspections', 'config'], queryFn: () => api<{ unit: 'F' | 'C' }>('GET', '/api/inspections/config') });
  const again = useMutation({
    mutationFn: (confirmed: boolean) => api('POST', `/api/inspections/inspections/${id}/deliver`, confirmed ? { again: true } : {}),
    onSettled: () => queries.invalidateQueries({ queryKey: ['inspections'] }),
  });
  const data = detail.data;
  const canRun = permissions.includes('inspections.run');
  const unit = config.data?.unit ?? 'F';

  return (
    <Page title={data ? `${data.closetCode} · ${data.localDate}` : t('inspections.title')}>
      <Link to="/inspections/history" className="underline">{t('inspections.back')}</Link>
      <Problem error={detail.error} />
      {data && (
        <>
          <p className="text-sm opacity-80">
            {[data.closetLocation, data.closetFloor].filter(Boolean).join(', ')}{data.closetLocation || data.closetFloor ? ' · ' : ''}
            {t('inspections.doneBy', { who: data.inspector, date: when(data.at, i18n.language) })}
          </p>
          {data.imported && <Notice tone="info">{t('inspections.importedNote')}</Notice>}

          <Card>
            <div className="flex flex-wrap items-center gap-3">
              <Badge state={data.reportStatus} label={t(`inspections.reportState.${data.reportStatus}`)} />
              {data.pdf && <a className="underline" href={`/api/inspections/inspections/${id}/pdf`} target="_blank" rel="noreferrer">{t('inspections.downloadPdf')}</a>}
              {data.zip && <a className="underline" href={`/api/inspections/inspections/${id}/zip`}>{t('inspections.downloadZip')}</a>}
              {data.reportStatus === 'failed' && canRun && <Button variant="secondary" onClick={() => again.mutate(false)}>{t('inspections.retry')}</Button>}
            </div>
            {data.reportError && <p className="text-sm opacity-80">{data.reportError}</p>}
            {!data.imported && (
              <div className="flex flex-wrap items-center gap-3">
                <Badge state={data.emailStatus} label={t(`inspections.emailState.${data.emailStatus}`)} />
                {data.emailedAt && <span className="text-sm opacity-80">{when(data.emailedAt, i18n.language)}</span>}
                {t(`inspections.emailHelp.${data.emailStatus}`, { defaultValue: '' }) && <span className="text-sm opacity-80">{t(`inspections.emailHelp.${data.emailStatus}`)}</span>}
                {data.emailError && <span className="text-sm opacity-80">{data.emailError}</span>}
                {canRun && (data.emailStatus === 'failed' || data.emailStatus === 'not_configured') && (
                  <Button variant="secondary" onClick={() => again.mutate(false)}>{t('inspections.sendAgain')}</Button>
                )}
                {canRun && (data.emailStatus === 'sending' || data.emailStatus === 'sent') && (
                  <Button variant="secondary" onClick={() => { if (window.confirm(t('inspections.confirmAgain'))) again.mutate(true); }}>{t('inspections.sendAgain')}</Button>
                )}
              </div>
            )}
            <Problem error={again.error} />
          </Card>

          <Card title={t('inspections.result')}>
            {data.answers.length === 0 && <p className="text-sm opacity-80">{t('inspections.noAnswers')}</p>}
            <ul className="space-y-2">
              {data.answers.map((answer) => (
                <li key={`${answer.fieldId}:${answer.name}`} className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2 first:border-0 first:pt-0 dark:border-slate-800">
                  <span className="font-medium">{answer.name}</span>
                  <span className="text-right">
                    <Chip label={answer.label} color={answer.color} />
                    {answer.reading !== undefined && answer.reading !== null && (
                      <span className="block text-sm opacity-70">{t('inspections.read', { value: answer.reading })}{answer.overridden && ` · ${t('inspections.overridden')}`}</span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
            {data.notes && <p className="whitespace-pre-wrap text-sm"><strong>{t('inspections.notes')}:</strong> {data.notes}</p>}
          </Card>

          {data.environment && (
            <Card title={t('inspections.readings')}>
              <p className="text-sm">
                {[
                  data.environment.temperatureF === null ? null : `${t('inspections.temperature')} ${temperature(data.environment.temperatureF, unit)}`,
                  data.environment.humidityPct === null ? null : `${t('inspections.humidity')} ${data.environment.humidityPct} %`,
                  data.environment.chargePct === null ? null : `${t('inspections.charge')} ${data.environment.chargePct} %`,
                ].filter(Boolean).join(' · ') || t('inspections.noReading')}
              </p>
              <p className="text-sm opacity-70">{data.environment.summary} ({when(data.environment.at, i18n.language)})</p>
            </Card>
          )}

          {data.files.length > 0 && (
            <Card title={t('inspections.photos')}>
              <ul className="grid gap-3 sm:grid-cols-3">
                {data.files.map((file) => (
                  <li key={file.id} className="space-y-1 text-sm">
                    <a href={`/api/inspections/files/${file.id}`} target="_blank" rel="noreferrer">
                      <img src={`/api/inspections/files/${file.id}`} alt={file.name} loading="lazy" className="max-h-48 rounded border border-slate-200 dark:border-slate-800" />
                    </a>
                    <span className="opacity-70">{file.name}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}
    </Page>
  );
}
