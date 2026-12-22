import { api, SetupStep } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

/** First step of this module for the home page: done once LibreNMS is connected. */
export function NetworkStep({ report }: { report: (id: string, done: boolean) => void }) {
  const { t } = useTranslation();
  const query = useQuery({ queryKey: ['network', 'overview'], queryFn: () => api<{ configured: boolean }>('GET', '/api/network/overview') });
  const done = query.data?.configured === true;
  useEffect(() => { if (query.data !== undefined) report('network', done); }, [query.data, done, report]);
  if (query.data === undefined) return null;
  return <SetupStep done={done} title={t('network.step.title')} text={t('network.step.text')} href="/network/settings" cta={t('network.step.cta')} doneLabel={t('home.stepDone')} todoLabel={t('home.stepTodo')} />;
}
