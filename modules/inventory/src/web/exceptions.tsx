import { api, Button, Card, Notice, Select, Table, TextArea } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type CategoryPolicy, type CoverageNoteItem, type ExceptionCategory, type ExceptionPolicy, type Preflight, type QuickAction } from '../exception-policy.js';
import { Problem, when } from './common.js';

const base = '/api/inventory/vulnerabilities/exception-policy';
const KEY = ['inventory', 'exception-policy'];
interface Policy { hasPrevious: boolean; policy: ExceptionPolicy; counts: Record<ExceptionCategory, number>; check: Preflight; capabilities: { categories: { id: ExceptionCategory; noteScopes: string[] }[]; noteModes: string[]; behaviors: string[]; indexModes: string[]; placeholderActions: string[] } }

/** What happens with devices the scanner did not cover, the notes that answer for them, and what holds the report back. */
export function ExceptionRules({ canManage, canWrite }: { canManage: boolean; canWrite: boolean }) {
  const { t, i18n } = useTranslation();
  const queries = useQueryClient();
  const data = useQuery({ queryKey: KEY, queryFn: () => api<Policy>('GET', base) });
  const notes = useQuery({ queryKey: [...KEY, 'notes'], queryFn: () => api<{ items: CoverageNoteItem[] }>('GET', `${base}/notes`) });
  const [draft, setDraft] = useState<ExceptionPolicy | null>(null);
  const [typed, setTyped] = useState<Record<string, string>>({});
  const refresh = () => void queries.invalidateQueries({ queryKey: KEY });
  const save = useMutation({ mutationFn: (policy: ExceptionPolicy) => api('PUT', base, policy), onSuccess: () => { setDraft(null); refresh(); } });
  const quick = useMutation({ mutationFn: (action: QuickAction) => api('POST', `${base}/quick/${action}`), onSuccess: () => { setDraft(null); refresh(); } });
  const restore = useMutation({ mutationFn: () => api('POST', `${base}/restore-previous`), onSuccess: () => { setDraft(null); refresh(); } });
  const write = useMutation({ mutationFn: () => api('PUT', `${base}/notes`, { entries: Object.entries(typed).map(([key, note]) => ({ key, note })) }), onSuccess: () => { setTyped({}); refresh(); } });
  const view = data.data;
  const policy = draft ?? view?.policy;
  const set = (key: ExceptionCategory, changes: Partial<CategoryPolicy>) => policy && setDraft({ ...policy, categories: { ...policy.categories, [key]: { ...policy.categories[key], ...changes } } });
  const options = (values: string[], prefix: string) => values.map((value) => <option key={value} value={value}>{t(`inventory.exceptions.${prefix}.${value}`)}</option>);
  return (
    <Card title={t('inventory.exceptions.title')}>
      <p className="text-sm opacity-80">{t('inventory.exceptions.help')}</p>
      <Problem error={data.error ?? save.error ?? quick.error ?? restore.error ?? write.error} />
      {view && policy && (
        <>
          {view.check.blockers.length > 0 && <Notice tone="error">{t('inventory.exceptions.blocked', { count: view.check.blockers.reduce((sum, entry) => sum + entry.count, 0) })}</Notice>}
          {view.check.deploymentWarning && <Notice tone="info">{t('inventory.exceptions.placeholders', { count: view.check.placeholders.length })}</Notice>}
          <Table headings={[t('inventory.exceptions.category'), t('inventory.exceptions.devices'), t('inventory.exceptions.on'), t('inventory.exceptions.notesMode'), t('inventory.exceptions.behavior'), t('inventory.exceptions.scope'), t('inventory.exceptions.summary'), t('inventory.exceptions.detail')]}>
            {view.capabilities.categories.map(({ id, noteScopes }) => {
              const row = policy.categories[id];
              return (
                <tr key={id}>
                  <td>{t(`inventory.exceptions.categories.${id}`)}</td><td>{view.counts[id]}</td>
                  <td><input type="checkbox" aria-label={t('inventory.exceptions.on')} disabled={!canManage} checked={row.enabled} onChange={(event) => set(id, { enabled: event.target.checked })} /></td>
                  <td><Select label="" aria-label={t('inventory.exceptions.notesMode')} disabled={!canManage} value={row.requiredNotesMode} onChange={(event) => set(id, { requiredNotesMode: event.target.value as CategoryPolicy['requiredNotesMode'] })}>{options(view.capabilities.noteModes, 'modes')}</Select></td>
                  <td><Select label="" aria-label={t('inventory.exceptions.behavior')} disabled={!canManage} value={row.generationBehavior} onChange={(event) => set(id, { generationBehavior: event.target.value as CategoryPolicy['generationBehavior'] })}>{options(view.capabilities.behaviors, 'behaviors')}</Select></td>
                  <td><Select label="" aria-label={t('inventory.exceptions.scope')} disabled={!canManage} value={row.noteScope} onChange={(event) => set(id, { noteScope: event.target.value })}>{options(noteScopes, 'scopes')}</Select></td>
                  <td><input type="checkbox" aria-label={t('inventory.exceptions.summary')} disabled={!canManage} checked={row.showInSummary} onChange={(event) => set(id, { showInSummary: event.target.checked })} /></td>
                  <td><input type="checkbox" aria-label={t('inventory.exceptions.detail')} disabled={!canManage} checked={row.includeInWorkbookDetail} onChange={(event) => set(id, { includeInWorkbookDetail: event.target.checked })} /></td>
                </tr>
              );
            })}
          </Table>
          {canManage && (
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => save.mutate(policy)} disabled={!draft || save.isPending}>{t('inventory.exceptions.save')}</Button>
              <Button variant="secondary" onClick={() => restore.mutate()} disabled={!view.hasPrevious || restore.isPending}>{t('inventory.exceptions.restore')}</Button>
              {(['reset', 'disable_notes', 'reporting_only', 'hide_summary'] as const).map((action) => <Button key={action} variant="secondary" onClick={() => quick.mutate(action)} disabled={quick.isPending}>{t(`inventory.exceptions.quick.${action}`)}</Button>)}
            </div>
          )}
        </>
      )}
      {notes.data && notes.data.items.length > 0 && (
        <div className="space-y-2">
          <h3 className="font-semibold">{t('inventory.exceptions.notes')}</h3>
          <Table headings={[t('inventory.exceptions.category'), t('inventory.exceptions.target'), t('inventory.exceptions.note'), t('inventory.exceptions.by')]}>
            {notes.data.items.map((item) => (
              <tr key={item.key}>
                <td>{t(`inventory.exceptions.categories.${item.category}`)}</td>
                <td>{item.scope === 'group' ? `${t(`inventory.vulns.scopes.${item.label}`)} (${item.devices.length})` : item.label}{item.action && <span className="block text-xs opacity-70">{t(`inventory.vulns.coverageActions.${item.action}`, { defaultValue: item.action })}{item.scannedAt ? ` · ${when(item.scannedAt, i18n.language)}` : ''}</span>}</td>
                <td><TextArea label="" aria-label={item.label} rows={2} disabled={!canWrite} value={typed[item.key] ?? item.note} onChange={(event) => setTyped({ ...typed, [item.key]: event.target.value })} /></td>
                <td>{item.updatedBy ? `${item.updatedBy}, ${when(item.updatedAt, i18n.language)}` : '—'}</td>
              </tr>
            ))}
          </Table>
          {canWrite && <Button onClick={() => write.mutate()} disabled={!Object.keys(typed).length || write.isPending}>{t('inventory.exceptions.saveNotes')}</Button>}
        </div>
      )}
    </Card>
  );
}
