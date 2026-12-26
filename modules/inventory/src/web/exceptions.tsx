import { api, Button, Card, Confirm, Notice, Select, TextArea } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type CategoryPolicy, type CoverageNoteItem, type ExceptionCategory, type ExceptionPolicy, type Preflight, type QuickAction } from '../exception-policy.js';
import { Check, Problem, when } from './common.js';

const base = '/api/inventory/vulnerabilities/exception-policy';
const KEY = ['inventory', 'exception-policy'];
interface Policy { hasPrevious: boolean; policy: ExceptionPolicy; counts: Record<ExceptionCategory, number>; check: Preflight; capabilities: { categories: { id: ExceptionCategory; noteScopes: string[] }[]; noteModes: string[]; behaviors: string[] } }
const usePolicy = () => useQuery({ queryKey: KEY, queryFn: () => api<Policy>('GET', base) });

/** The notes that answer for devices without a scan. Open while the report waits for them. */
export function CoverageNotes({ canWrite }: { canWrite: boolean }) {
  const { t, i18n } = useTranslation();
  const queries = useQueryClient();
  const rules = usePolicy();
  const notes = useQuery({ queryKey: [...KEY, 'notes'], queryFn: () => api<{ items: CoverageNoteItem[] }>('GET', `${base}/notes`) });
  const [typed, setTyped] = useState<Record<string, string>>({});
  const write = useMutation({
    mutationFn: () => api('PUT', `${base}/notes`, { entries: Object.entries(typed).map(([key, note]) => ({ key, note })) }),
    onSuccess: () => { setTyped({}); void queries.invalidateQueries({ queryKey: KEY }); },
  });
  const check = rules.data?.check;
  const items = notes.data?.items ?? [];
  const blocked = check?.blockers.reduce((sum, entry) => sum + entry.count, 0) ?? 0;
  if (!check || !items.length) return <Problem error={rules.error ?? notes.error} />;
  return (
    <details open={blocked > 0} className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <summary className="cursor-pointer font-medium">{t('inventory.exceptions.notesTitle', { count: items.length })}</summary>
      <div className="space-y-3 pt-3">
        <p className="text-sm opacity-80">{t('inventory.exceptions.notesHelp')}</p>
        {blocked > 0 && <Notice tone="error">{t('inventory.exceptions.blocked', { count: blocked })}</Notice>}
        {check.deploymentWarning && <Notice tone="info">{t('inventory.exceptions.placeholders', { count: check.placeholders.length })}</Notice>}
        <ul className="space-y-3">
          {items.map((item) => {
            const name = item.scope === 'group' ? `${t(`inventory.vulns.scopes.${item.label}`)} (${item.devices.length})` : item.label;
            return (
              <li key={item.key} className="grid gap-x-6 gap-y-2 border-t border-slate-200 pt-3 text-sm md:grid-cols-[16rem_1fr] dark:border-slate-800">
                <div>
                  <strong className="block break-words">{name}</strong>
                  <span className="block opacity-80">{t(`inventory.exceptions.categories.${item.category}`)}{item.action ? ` · ${t(`inventory.vulns.coverageActions.${item.action}`, { defaultValue: item.action })}` : ''}</span>
                  {item.updatedBy && <span className="block text-xs opacity-80">{item.updatedBy}, {when(item.updatedAt, i18n.language)}</span>}
                </div>
                {canWrite ? <TextArea label={t('inventory.panel.why')} aria-label={`${t('inventory.panel.why')} ${name}`} rows={2} value={typed[item.key] ?? item.note} onChange={(event) => setTyped({ ...typed, [item.key]: event.target.value })} /> : <p>{item.note || '—'}</p>}
              </li>
            );
          })}
        </ul>
        <Problem error={write.error} />
        {canWrite && <Button busy={write.isPending} disabled={!Object.keys(typed).length} onClick={() => write.mutate()}>{t('inventory.exceptions.saveNotes')}</Button>}
      </div>
    </details>
  );
}

/** What happens with devices the scanner did not cover, one card for each way of not being covered. */
export function ExceptionRules() {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const data = usePolicy();
  const [draft, setDraft] = useState<ExceptionPolicy | null>(null);
  const done = async () => { await queries.invalidateQueries({ queryKey: KEY }); setDraft(null); };
  const save = useMutation({ mutationFn: (policy: ExceptionPolicy) => api('PUT', base, policy), onSuccess: done });
  const quick = useMutation({ mutationFn: (action: QuickAction) => api('POST', `${base}/quick/${action}`), onSuccess: done });
  const restore = useMutation({ mutationFn: () => api('POST', `${base}/restore-previous`), onSuccess: done });
  const view = data.data;
  const policy = draft ?? view?.policy;
  if (!view || !policy) return <Problem error={data.error} />;
  const set = (key: ExceptionCategory, changes: Partial<CategoryPolicy>) => { save.reset(); setDraft({ ...policy, categories: { ...policy.categories, [key]: { ...policy.categories[key], ...changes } } }); };
  const options = (values: string[], prefix: string) => values.map((value) => <option key={value} value={value}>{t(`inventory.exceptions.${prefix}.${value}`)}</option>);
  const busy = save.isPending || quick.isPending || restore.isPending;
  return (
    <>
      <p className="text-sm opacity-80">{t('inventory.exceptions.help')}</p>
      {view.capabilities.categories.map(({ id, noteScopes }) => {
        const row = policy.categories[id];
        const name = t(`inventory.exceptions.categories.${id}`);
        return (
          <Card key={id} title={`${name} (${view.counts[id]})`}>
            <p className="text-sm opacity-80">{t(`inventory.exceptions.explain.${id}`)}</p>
            <Check label={t('inventory.exceptions.on')} name={`${name}: ${t('inventory.exceptions.on')}`} checked={row.enabled} onChange={(enabled) => set(id, { enabled })} />
            {row.enabled && (
              <>
                <div className="grid gap-3 sm:grid-cols-3">
                  <Select label={t('inventory.exceptions.notesMode')} value={row.requiredNotesMode} onChange={(event) => set(id, { requiredNotesMode: event.target.value as CategoryPolicy['requiredNotesMode'] })}>{options(view.capabilities.noteModes, 'modes')}</Select>
                  <Select label={t('inventory.exceptions.scope')} value={row.noteScope} onChange={(event) => set(id, { noteScope: event.target.value })}>{options(noteScopes, 'scopes')}</Select>
                  <Select label={t('inventory.exceptions.behavior')} value={row.generationBehavior} onChange={(event) => set(id, { generationBehavior: event.target.value as CategoryPolicy['generationBehavior'] })}>{options(view.capabilities.behaviors, 'behaviors')}</Select>
                </div>
                <div className="flex flex-wrap gap-4">
                  <Check label={t('inventory.exceptions.summary')} name={`${name}: ${t('inventory.exceptions.summary')}`} checked={row.showInSummary} onChange={(showInSummary) => set(id, { showInSummary })} />
                  <Check label={t('inventory.exceptions.detail')} name={`${name}: ${t('inventory.exceptions.detail')}`} checked={row.includeInWorkbookDetail} onChange={(includeInWorkbookDetail) => set(id, { includeInWorkbookDetail })} />
                </div>
              </>
            )}
          </Card>
        );
      })}
      <Problem error={save.error ?? quick.error ?? restore.error} />
      {save.isSuccess && !draft && <Notice tone="success">{t('inventory.saved')}</Notice>}
      <div className="flex flex-wrap gap-2">
        <Button busy={save.isPending} disabled={!draft || busy} onClick={() => save.mutate(policy)}>{t('inventory.exceptions.save')}</Button>
        <Button variant="secondary" disabled={!view.hasPrevious || busy} onClick={() => restore.mutate()}>{t('inventory.exceptions.restore')}</Button>
      </div>
      <Card title={t('inventory.exceptions.shortcuts')}>
        <ul className="divide-y divide-slate-200 text-sm dark:divide-slate-800">
          {(['disable_notes', 'reporting_only', 'hide_summary', 'reset'] as const).map((action) => (
            <li key={action} className="flex flex-wrap items-center justify-between gap-3 py-2"><span>{t(`inventory.exceptions.quickHelp.${action}`)}</span><Confirm trigger={t(`inventory.exceptions.quick.${action}`)} title={t('inventory.exceptions.quickConfirm', { name: t(`inventory.exceptions.quick.${action}`) })} confirm={t('inventory.exceptions.quickYes')} cancel={t('inventory.cancel')} main disabled={busy} onConfirm={() => quick.mutate(action)} /></li>
          ))}
        </ul>
      </Card>
    </>
  );
}
