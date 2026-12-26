import { api, Button, Card, SetupStep } from '@platform/ui';
import type { Me } from '@platform/contracts';
import { useQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { webModules } from '../modules.js';

type Report = (id: string, done: boolean) => void;

function useCoreStep<T>(id: string, report: Report, path: string, isDone: (data: T) => boolean) {
  const query = useQuery({ queryKey: ['first-steps', id], queryFn: () => api<T>('GET', path) });
  const done = query.data === undefined ? undefined : isDone(query.data);
  useEffect(() => { if (done !== undefined) report(id, done); }, [done, id, report]);
  return done;
}

function CoreSteps({ report }: { report: Report }) {
  const { t } = useTranslation();
  const mail = useCoreStep('mail', report, '/api/settings/mail', (data: { smtp: unknown }) => data.smtp !== null);
  const backups = useCoreStep('backups', report, '/api/system/backups', (data: { state: { lastSuccessAt: string | null } }) => data.state.lastSuccessAt !== null);
  const twoFactor = useCoreStep('two-factor', report, '/api/security', (data: { requireTwoFactor: boolean }) => data.requireTwoFactor);
  const done = t('home.stepDone');
  return (
    <>
      {mail !== undefined && <SetupStep done={mail} title={t('home.steps.mail.title')} text={t('home.steps.mail.text')} href="/configuration/mail" cta={t('home.steps.mail.cta')} doneLabel={done} todoLabel={t('home.stepTodo')} />}
      {backups !== undefined && <SetupStep done={backups} title={t('home.steps.backups.title')} text={t('home.steps.backups.text')} href="/configuration/backups" cta={t('home.steps.backups.cta')} doneLabel={done} todoLabel={t('home.stepTodo')} />}
      {twoFactor !== undefined && <SetupStep done={twoFactor} title={t('home.steps.twoFactor.title')} text={t('home.steps.twoFactor.text')} href="/configuration/security" cta={t('home.steps.twoFactor.cta')} doneLabel={done} todoLabel={t('home.stepTodo')} />}
    </>
  );
}

/** What an administrator still has to set up, until everything is done; then the card goes away. */
export function FirstSteps({ me }: { me: Me }) {
  const { t } = useTranslation();
  const [all, setAll] = useState(false);
  const [state, setState] = useState<Record<string, boolean>>({});
  const report = useCallback<Report>((id, done) => setState((current) => (current[id] === done ? current : { ...current, [id]: done })), []);
  const moduleSteps = webModules.filter((module) => me.modules.includes(module.manifest.id)).flatMap((module) => module.steps ?? []).filter((step) => me.permissions.includes(step.permission));
  const values = Object.values(state);
  const total = 3 + moduleSteps.length;
  const complete = values.length >= total && values.every(Boolean);
  const left = values.filter((value) => !value).length;
  if (!me.permissions.includes('settings.manage')) return null;
  return (
    <section hidden={complete} aria-label={t('home.steps.title')} className="xl:w-96 xl:shrink-0">
      <Card title={left > 0 ? t('home.steps.titleLeft', { count: left }) : t('home.steps.title')}>
        <p className="text-sm text-slate-600 dark:text-slate-400">{t('home.steps.help')}</p>
        <ul className={`divide-y divide-slate-200 dark:divide-slate-800 ${all ? '' : '[&_[data-done=true]]:hidden'}`}>
          <CoreSteps report={report} />
          {moduleSteps.map((step) => <span key={step.id} className="contents">{step.render(report)}</span>)}
        </ul>
        {values.length > left && <Button variant="secondary" onClick={() => setAll(!all)}>{all ? t('home.steps.hideDone') : t('home.steps.showDone', { count: values.length - left })}</Button>}
      </Card>
    </section>
  );
}
