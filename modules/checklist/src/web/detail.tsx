import { api, Button, Card, Notice, Page, SidePanel } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import type { Answer, SubmissionDetail } from '../model.js';
import { Badge, Problem, Tabs, when } from './common.js';

function stateOf(answer: Answer, detail: SubmissionDetail): string {
  if (answer.kind === 'source') return detail.evidence[answer.source ?? '']?.status ?? (detail.imported ? 'none' : 'unverified');
  return answer.status ?? 'none';
}

const useDetail = (id: string) => useQuery({
  queryKey: ['checklist', 'detail', id],
  queryFn: () => api<SubmissionDetail>('GET', `/api/checklist/submissions/${id}`),
  // While the report is built or the email is on its way the page keeps itself up to date.
  refetchInterval: (query) => (query.state.data && (query.state.data.reportStatus === 'pending' || query.state.data.emailStatus === 'pending' || query.state.data.emailStatus === 'sending') ? 2000 : false),
});

/** One sent checklist: what became of its report, each answer, and its files. */
function Detail({ id, data, permissions }: { id: string; data: SubmissionDetail; permissions: string[] }) {
  const { t, i18n } = useTranslation();
  const queries = useQueryClient();
  const again = useMutation({
    mutationFn: (confirmed: boolean) => api('POST', `/api/checklist/submissions/${id}/deliver`, confirmed ? { again: true } : {}),
    onSettled: () => queries.invalidateQueries({ queryKey: ['checklist'] }),
  });
  const canRun = permissions.includes('checklist.run');
  return (
    <>
      <p className="text-sm opacity-80">
        {t('checklist.sentBy', { who: data.responsible, date: when(data.at, i18n.language) })} · {t('checklist.version', { version: data.templateVersion })}
      </p>
      {data.imported && <Notice tone="info">{t('checklist.importedNote')}</Notice>}

      <Card>
        <div className="flex flex-wrap items-center gap-3">
          <Badge state={data.reportStatus} label={t(`checklist.reportState.${data.reportStatus}`)} />
          {data.pdf && <a className="underline" href={`/api/checklist/submissions/${id}/pdf`} target="_blank" rel="noreferrer">{t('checklist.downloadPdf')}</a>}
          {data.zip && <a className="underline" href={`/api/checklist/submissions/${id}/zip`}>{t('checklist.downloadZip')}</a>}
          {data.reportStatus === 'failed' && canRun && <Button variant="secondary" onClick={() => again.mutate(false)}>{t('checklist.retry')}</Button>}
        </div>
        {data.reportError && <p className="text-sm opacity-80">{data.reportError}</p>}
        {!data.imported && (
          <div className="flex flex-wrap items-center gap-3">
            <Badge state={data.emailStatus} label={t(`checklist.emailState.${data.emailStatus}`)} />
            {data.emailedAt && <span className="text-sm opacity-80">{when(data.emailedAt, i18n.language)}</span>}
            {t(`checklist.emailHelp.${data.emailStatus}`, { defaultValue: '' }) && <span className="text-sm opacity-80">{t(`checklist.emailHelp.${data.emailStatus}`)}</span>}
            {data.emailError && <span className="text-sm opacity-80">{data.emailError}</span>}
            {canRun && (data.emailStatus === 'failed' || data.emailStatus === 'not_configured') && (
              <Button variant="secondary" onClick={() => again.mutate(false)}>{t('checklist.sendAgain')}</Button>
            )}
            {canRun && (data.emailStatus === 'sending' || data.emailStatus === 'sent') && (
              <Button variant="secondary" onClick={() => { if (window.confirm(t('checklist.confirmAgain'))) again.mutate(true); }}>{t('checklist.sendAgain')}</Button>
            )}
          </div>
        )}
        <Problem error={again.error} />
      </Card>

      <Card title={t('checklist.result')}>
        <p className="text-sm">{t('checklist.counts', { ...data.counts })}</p>
        <ul className="space-y-3">
          {data.answers.map((answer) => {
            const state = stateOf(answer, data);
            const found = answer.source ? data.evidence[answer.source] : undefined;
            return (
              <li key={answer.rowId} className="space-y-1 border-t border-slate-200 pt-3 first:border-0 first:pt-0 dark:border-slate-800">
                <p className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium">{answer.label}</span>
                  <Badge state={state} label={t(`checklist.stateWord.${state}`)} />
                </p>
                {answer.note && <p className="text-sm whitespace-pre-wrap">{answer.note}</p>}
                {found && (
                  <div className="text-sm opacity-90">
                    <p>{found.summary} <span className="opacity-70">({when(found.at, i18n.language)})</span></p>
                    {found.lines.length > 0 && <ul className="list-disc pl-5">{found.lines.map((line) => <li key={line}>{line}</li>)}</ul>}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </Card>

      {data.files.length > 0 && (
        <Card title={t('checklist.evidence')}>
          <ul className="space-y-1 text-sm">
            {data.files.map((file) => (
              <li key={file.id}><a className="underline" href={`/api/checklist/files/${file.id}`} target="_blank" rel="noreferrer">{file.name}</a> <span className="opacity-70">({Math.max(1, Math.round(file.size / 1024))} KB)</span></li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}

const titleOf = (data: SubmissionDetail) => `${data.templateName} · ${data.localDate}`;

/** Beside the history. */
export function DetailPanel({ id, permissions, onClose }: { id: string; permissions: string[]; onClose: () => void }) {
  const { t } = useTranslation();
  const detail = useDetail(id);
  const title = detail.data ? titleOf(detail.data) : t('checklist.title');
  return (
    <SidePanel label={`${t('checklist.detail')}: ${title}`} icon="operations" title={title} close={t('checklist.close')} onClose={onClose}>
      <Problem error={detail.error} />
      {detail.data && <Detail id={id} data={detail.data} permissions={permissions} />}
    </SidePanel>
  );
}

/** On its own page: what is shown after sending, and the address to share. */
export function DetailPage({ permissions }: { permissions: string[] }) {
  const { t } = useTranslation();
  const { id } = useParams({ strict: false }) as { id: string };
  const detail = useDetail(id);
  return (
    <Page wide title={detail.data ? titleOf(detail.data) : t('checklist.title')}>
      <Tabs permissions={permissions} current="/checklist/history" />
      <p className="flex flex-wrap gap-4">
        {permissions.includes('checklist.run') && <Link to="/checklist" className="underline">{t('checklist.backToToday')}</Link>}
        <Link to="/checklist/history" className="underline">{t('checklist.back')}</Link>
      </p>
      <Problem error={detail.error} />
      {detail.data && <Detail id={id} data={detail.data} permissions={permissions} />}
    </Page>
  );
}
