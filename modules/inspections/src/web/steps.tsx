import { api, SetupStep } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

/** First step of this module for the home page: done once a closet exists. */
export function InspectionsStep({ report }: { report: (id: string, done: boolean) => void }) {
  const { t } = useTranslation();
  const query = useQuery({ queryKey: ['inspections', 'closets'], queryFn: () => api<unknown[]>('GET', '/api/inspections/closets') });
  const done = (query.data?.length ?? 0) > 0;
  useEffect(() => { if (query.data !== undefined) report('inspections', done); }, [query.data, done, report]);
  if (query.data === undefined) return null;
  return <SetupStep done={done} title={t('inspections.step.title')} text={t('inspections.step.text')} href="/inspections/closets" cta={t('inspections.step.cta')} doneLabel={t('home.stepDone')} todoLabel={t('home.stepTodo')} />;
}
