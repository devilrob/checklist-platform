import { api, Button, Card, Confirm, download, Field, Notice, Select } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Template } from '../model.js';
import { Problem } from './common.js';

/** A ZIP of the history up to a day is handed over, then it is deleted. */
export function Archive() {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const templates = useQuery({ queryKey: ['checklist', 'templates'], queryFn: () => api<Template[]>('GET', '/api/checklist/templates') });
  const [before, setBefore] = useState('');
  const [templateId, setTemplateId] = useState('');
  const run = useMutation({
    mutationFn: () => download('/api/checklist/history/archive', { before, confirm: true, ...(templateId && { templateId }) }),
    onSettled: () => queries.invalidateQueries({ queryKey: ['checklist'] }),
  });
  return (
    <Card title={t('checklist.archive')}>
      <p className="text-sm opacity-80">{t('checklist.archiveHint')}</p>
      <Field label={t('checklist.archiveBefore')} type="date" value={before} onChange={(event) => setBefore(event.target.value)} />
      <Select label={t('checklist.template')} value={templateId} onChange={(event) => setTemplateId(event.target.value)}>
        <option value="">{t('checklist.any')}</option>
        {templates.data?.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
      </Select>
      {before ? (
        <Confirm trigger={t('checklist.archiveRun')} title={t('checklist.archiveConfirm', { date: before })} confirm={t('checklist.archiveRun')} cancel={t('checklist.cancel')} onConfirm={() => run.mutate()} />
      ) : <Button variant="secondary" disabled>{t('checklist.archiveRun')}</Button>}
      <Problem error={run.error} />
      {run.isSuccess && <Notice tone="success">{t('checklist.archived', { count: Number(run.data.get('x-archived') ?? 0) })}</Notice>}
    </Card>
  );
}
