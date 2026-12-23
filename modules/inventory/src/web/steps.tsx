import { ACTION_PRIMARY, api, Button, Icon } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { Preflight } from '../exception-policy.js';
import type { NotesAnswer } from '../model.js';
import { monthName, Problem, when } from './common.js';
import { useAskReport, useRuns } from './reports.js';
import { type SourceState, stateOf, useScanner, useSources } from './sources.js';

type StepState = 'done' | 'now' | 'attention' | 'later';
const CIRCLE: Record<StepState, string> = {
  done: 'bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-100', now: 'bg-blue-700 text-white', attention: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-100', later: 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-100',
};

function Step({ number, state, title, text, children }: { number: number; state: StepState; title: string; text: string; children?: ReactNode }) {
  const { t } = useTranslation();
  return (
    <li aria-current={state === 'now' ? 'step' : undefined} className={`flex gap-3 p-4 ${state === 'now' ? 'bg-blue-50 dark:bg-blue-950/50' : ''}`}>
      <span aria-hidden="true" className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-bold ${CIRCLE[state]}`}>{state === 'done' ? <Icon name="check" className="h-5 w-5" /> : state === 'attention' ? '!' : number}</span>
      <div className="min-w-0 space-y-1 text-sm">
        <p className="text-base font-semibold"><span className="sr-only">{t(`inventory.steps.state.${state}`)}: </span>{title}</p>
        <p className="opacity-90">{text}</p>
        {children && <div className="flex flex-wrap items-center gap-3 pt-1">{children}</div>}
      </div>
    </li>
  );
}

/** What this month asks for, in order, with the one to do now marked: the data, the notes, the report. */
export function Steps({ permissions, onNote }: { permissions: string[]; onNote: (assetKey: string) => void }) {
  const { t, i18n } = useTranslation();
  const canReport = permissions.includes('inventory.vulns.read');
  const sources = useSources();
  const scanner = useScanner().data?.scanner ?? null;
  const notes = useQuery({ queryKey: ['inventory', 'notes'], queryFn: () => api<NotesAnswer>('GET', '/api/inventory/notes') });
  const rules = useQuery({ queryKey: ['inventory', 'exception-policy'], queryFn: () => api<{ check: Preflight }>('GET', '/api/inventory/vulnerabilities/exception-policy'), enabled: canReport });
  const runs = useRuns(canReport);
  const ask = useAskReport();
  if (!sources.data || !notes.data || (canReport && (!runs.data || !rules.data))) return <Problem error={sources.error ?? notes.error ?? runs.error ?? rules.error} />;

  const states = [...sources.data.map(stateOf), ...(scanner ? [scanner.state] : [])];
  const count = (state: SourceState) => states.filter((entry) => entry === state).length;
  const loaded = sources.data.some((entry) => entry.current);
  const newest = sources.data.map((entry) => entry.current?.at).filter((value): value is string => Boolean(value)).sort().at(-1) ?? null;
  const fresh = states.every((entry) => entry === 'ok');
  const facts = [t('inventory.verdict.upToDate', { ok: count('ok'), total: states.length })];
  for (const state of ['failed', 'empty', 'stale'] as const) if (count(state) > 0) facts.push(t(`inventory.verdict.${state}`, { count: count(state) }));
  if (scanner && scanner.state !== 'ok') facts.push(t(`inventory.scanner.verdict.${scanner.state}`, { month: monthName(scanner.month, i18n.language) }));
  if (newest) facts.push(t('inventory.verdict.lastData', { when: when(newest, i18n.language) }));

  const pending = notes.data.items.filter((item) => item.required && !item.satisfied);
  const today = new Date();
  const month = monthName(`${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`, i18n.language);
  const ofMonth = (runs.data ?? []).filter((run) => { const at = new Date(run.createdAt); return at.getFullYear() === today.getFullYear() && at.getMonth() === today.getMonth(); });
  const ready = ofMonth.find((run) => run.status === 'ok');
  const waiting = ofMonth.some((run) => run.status === 'queued');
  const failed = !ready && ofMonth[0]?.status === 'failed';
  const heldByNotes = notes.data.blocksReport;
  const heldByScans = !heldByNotes && rules.data?.check.allowed === false;
  const reportState: StepState = ready ? 'done' : !loaded || heldByNotes || waiting ? 'later' : 'now';
  const reportText = ready ? t(ready.mail.state === 'sent' ? 'inventory.steps.reportSent' : 'inventory.steps.reportReady', { when: when(ready.createdAt, i18n.language) })
    : waiting ? t('inventory.steps.reportWaiting') : heldByNotes ? t('inventory.steps.reportHeld') : heldByScans ? t('inventory.exceptions.blocked', { count: rules.data!.check.blockers.reduce((sum, entry) => sum + entry.count, 0) })
      : failed ? t('inventory.steps.reportFailed') : t('inventory.steps.reportNow');
  return (
    <>
      <ol aria-label={t('inventory.steps.title')} className="grid divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white max-lg:divide-y lg:auto-cols-fr lg:grid-flow-col lg:divide-x dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
        <Step number={1} state={!loaded ? 'now' : fresh ? 'done' : 'attention'} title={t(!loaded ? 'inventory.steps.dataStart' : fresh ? 'inventory.steps.dataDone' : 'inventory.steps.dataAttention')} text={loaded ? facts.join(' · ') : t('inventory.steps.dataStartText')}>
          <Link className={loaded ? 'underline' : ACTION_PRIMARY} to="/inventory/sources">{t('inventory.verdict.see')}</Link>
        </Step>
        <Step number={2} state={!loaded ? 'later' : pending.length ? 'now' : 'done'} title={t(pending.length ? 'inventory.steps.notesNow' : 'inventory.steps.notesDone', { count: pending.length })} text={pending.length ? t('inventory.steps.notesText', { device: pending[0]!.device, problem: pending[0]!.problem }) : t('inventory.steps.notesDoneText')}>
          {pending.length > 0 && permissions.includes('inventory.notes.write') && <Button onClick={() => onNote(pending[0]!.assetKey)}>{t('inventory.steps.writeNote')}</Button>}
          {pending.length > 1 && <Link className="underline" to="/inventory/notes">{t('inventory.steps.allNotes')}</Link>}
        </Step>
        {canReport && (
          <Step number={3} state={reportState} title={t('inventory.steps.report', { month })} text={reportText}>
            {reportState === 'now' && !heldByScans && <Button busy={ask.isPending} onClick={() => ask.mutate(false)}>{t('inventory.runs.generate')}</Button>}
            {reportState === 'now' && !heldByScans && permissions.includes('inventory.manage') && <Button variant="secondary" busy={ask.isPending} onClick={() => ask.mutate(true)}>{t('inventory.runs.generateSend')}</Button>}
            {heldByScans && !ready && <Link className="underline" to="/inventory/vulnerabilities">{t('inventory.exceptions.write')}</Link>}
            <Link className="underline" to="/inventory/reports">{t('inventory.steps.seeReports')}</Link>
          </Step>
        )}
      </ol>
      <Problem error={ask.error} />
    </>
  );
}
