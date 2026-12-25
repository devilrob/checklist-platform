/** What is done to people, the same from Now, from the list and from one person. */
import { api, Button, Card, Confirm, download, Notice, StepItem, StepList } from '@platform/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ExportRequest, Pending, PreviewRow, Selection, SendResult } from '../pin.js';
import { Problem, Sending } from './common.js';

export function useWork() {
  const queries = useQueryClient();
  const again = () => void queries.invalidateQueries({ queryKey: ['printers'] });
  const file = useMutation({ mutationFn: (selection: ExportRequest) => download('/api/printers/export', selection), onSuccess: again });
  const send = useMutation({ mutationFn: (selection: Selection) => api<SendResult>('POST', '/api/printers/bulk/send', selection), onSuccess: again });
  const mark = useMutation({ mutationFn: (body: { selection: Selection; what: Pending }) => api<{ marked: number }>('POST', '/api/printers/bulk/mark', body), onSuccess: again });
  return { file, send, mark };
}
export type Work = ReturnType<typeof useWork>;

/** The file holds the PINs as they are, so making it is asked for once. */
export function FileButton({ work, selection, count, main = false }: { work: Work; selection: Selection; count: number; main?: boolean }) {
  const { t } = useTranslation();
  return <Confirm main trigger={main ? t('printers.makeFile', { count }) : t('printers.export')} title={t('printers.confirmExport', { count })} confirm={t('printers.export')} cancel={t('printers.cancel')} busy={work.file.isPending} disabled={count === 0} onConfirm={() => work.file.mutate(selection)} />;
}

export function SendButton({ work, selection, count, label, disabled = false }: { work: Work; selection: Selection; count: number; label?: string; disabled?: boolean }) {
  const { t } = useTranslation();
  return <Confirm main trigger={label ?? t('printers.send')} title={t('printers.confirmSend', { count })} confirm={t('printers.send')} cancel={t('printers.cancel')} busy={work.send.isPending} disabled={disabled || count === 0} onConfirm={() => work.send.mutate(selection)} />;
}

export function MarkButton({ work, selection, count, what }: { work: Work; selection: Selection; count: number; what: Pending }) {
  const { t } = useTranslation();
  return <Confirm trigger={t('printers.markDone')} title={t(`printers.confirmMark.${what}`, { count })} confirm={t('printers.markDone')} cancel={t('printers.cancel')} main={false} busy={work.mark.isPending} disabled={count === 0} onConfirm={() => work.mark.mutate({ selection, what })} />;
}

/** What came out of it. After the file there is still something to do outside this application, so it is said here. */
export function Outcome({ work }: { work: Work }) {
  const { t } = useTranslation();
  const { file, send, mark } = work;
  const skipped = Number(file.data?.get('x-skipped-inactive') ?? 0);
  return (
    <>
      <Problem error={file.error ?? send.error ?? mark.error} />
      {file.isSuccess && (
        <section aria-label={t('printers.afterFile')} className="space-y-2">
          <StepList label={t('printers.afterFile')}>
            <StepItem number={1} state="done" stateLabel={t('printers.states.done')} title={t('printers.fileMade')} text={`${t('printers.fileMadeText')}${skipped > 0 ? ` ${t('printers.skippedInactive', { count: skipped })}` : ''}`}>
              <Button variant="secondary" busy={file.isPending} onClick={() => file.mutate({ again: file.data.get('x-request-id') ?? '' })}>{t('printers.downloadAgain')}</Button>
            </StepItem>
            <StepItem number={2} state="now" stateLabel={t('printers.states.now')} title={t('printers.loadFile')} text={t('printers.loadFileText')} />
            <StepItem number={3} state="later" stateLabel={t('printers.states.later')} title={t('printers.deleteFile')} text={t('printers.deleteFileText')} />
          </StepList>
        </section>
      )}
      {send.data && <Sending key={send.data.batchId} result={send.data} />}
      {mark.isSuccess && <Notice tone="success">{t('printers.marked')}</Notice>}
    </>
  );
}

/** The emails as each person would read them, with the PIN hidden. */
export function Emails({ selection, disabled }: { selection: Selection; disabled: boolean }) {
  const { t } = useTranslation();
  const [shown, setShown] = useState(0);
  const preview = useMutation({ mutationFn: () => api<PreviewRow[]>('POST', '/api/printers/bulk/preview', selection), onSuccess: () => setShown(0) });
  const row = preview.data?.[shown];
  return (
    <>
      <Button variant="secondary" disabled={disabled} busy={preview.isPending} onClick={() => (preview.data ? preview.reset() : preview.mutate())}>{t(preview.data ? 'printers.closePreview' : 'printers.previewEmails')}</Button>
      <Problem error={preview.error} />
      {preview.data && row && (
        <div className="basis-full">
          <Card title={t('printers.previewEmails')}>
            <p className="text-sm opacity-80">{t('printers.previewHint')}</p>
            <div className="grid gap-3 sm:grid-cols-[14rem_1fr]">
              <ul className="max-h-72 space-y-1 overflow-y-auto" aria-label={t('printers.previewEmails')}>
                {preview.data.map((entry, index) => (
                  <li key={entry.id}><button type="button" aria-current={index === shown} className={`w-full rounded px-2 py-1 text-left text-sm break-words ${index === shown ? 'bg-slate-200 dark:bg-slate-800' : ''}`} onClick={() => setShown(index)}>{entry.name}</button></li>
                ))}
              </ul>
              <Letter to={row.email} subject={row.subject} body={row.body} />
            </div>
          </Card>
        </div>
      )}
    </>
  );
}

export function Letter({ to, subject, body }: { to: string; subject: string; body: string }) {
  return (
    <div className="min-w-0 space-y-2 rounded-md border border-slate-200 p-3 text-sm dark:border-slate-800">
      <p className="break-words opacity-80">{to}</p>
      <p className="font-semibold break-words">{subject}</p>
      <p className="break-words whitespace-pre-wrap">{body}</p>
    </div>
  );
}
