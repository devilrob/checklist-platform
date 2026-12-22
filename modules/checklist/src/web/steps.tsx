import { api, SetupStep } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

/** First step of this module for the home page: done once a template exists. */
export function ChecklistStep({ report }: { report: (id: string, done: boolean) => void }) {
  const { t } = useTranslation();
  const query = useQuery({ queryKey: ['checklist', 'templates'], queryFn: () => api<unknown[]>('GET', '/api/checklist/templates') });
  const done = (query.data?.length ?? 0) > 0;
  useEffect(() => { if (query.data !== undefined) report('checklist', done); }, [query.data, done, report]);
  if (query.data === undefined) return null;
  return <SetupStep done={done} title={t('checklist.step.title')} text={t('checklist.step.text')} href="/checklist/templates" cta={t('checklist.step.cta')} doneLabel={t('home.stepDone')} todoLabel={t('home.stepTodo')} />;
}
