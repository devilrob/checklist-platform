import { api, Button, Card, Field, Notice, Page, Select, TextArea } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MAX_NOTE_LENGTH, type NoteEntry, type NoteIssue, NOTE_ISSUES, type NotesAnswer, type NoteStatus } from '../model.js';
import { COMBINATION_MODES, type CombinationMode, matchesCombination } from '../note-filter.js';
import { Problem, Tabs, when } from './common.js';

const PER_PAGE = 25;
const SHOWN = ['pending', 'documented', 'approved', 'all'] as const;
type Shown = (typeof SHOWN)[number];

const inView = (item: NoteEntry, shown: Shown) => {
  if (shown === 'all') return true;
  if (item.status === 'Approved Exception') return shown === 'approved';
  return shown === (item.satisfied ? 'documented' : 'pending');
};

export interface Saved { changed: number; awaitingApproval: string[]; unknown: string[] }
type Entry = { key: string; status: NoteStatus; note: string };

/** What saving did, said the same way wherever a note is written. */
export const Outcome = ({ result }: { result: Saved | undefined }) => {
  const { t } = useTranslation();
  if (!result) return null;
  return (
    <>
      <Notice tone="success">{t('inventory.notes.saved', { count: result.changed })}</Notice>
      {result.awaitingApproval.length > 0 && <Notice tone="info">{t('inventory.notes.awaiting', { count: result.awaitingApproval.length })}</Notice>}
      {result.unknown.length > 0 && <Notice tone="error">{t('inventory.notes.gone', { count: result.unknown.length })}</Notice>}
    </>
  );
};

function History({ noteKey }: { noteKey: string }) {
  const { t, i18n } = useTranslation();
  const history = useQuery({
    queryKey: ['inventory', 'notes', 'history', noteKey],
    queryFn: () => api<{ revision: number; status: NoteStatus; note: string; updatedBy: string; updatedAt: string }[]>('GET', `/api/inventory/notes/history?key=${encodeURIComponent(noteKey)}`),
  });
  if (!history.data) return <Problem error={history.error} />;
  if (!history.data.length) return <p className="text-sm opacity-80">{t('inventory.notes.noHistory')}</p>;
  return (
    <ul className="space-y-1 text-sm">
      {history.data.map((revision) => <li key={revision.revision}>{when(revision.updatedAt, i18n.language)} · {revision.updatedBy} · {t(`inventory.notes.statuses.${revision.status}`)}: {revision.note}</li>)}
    </ul>
  );
}

interface ItemProps { item: NoteEntry; canWrite: boolean; canApprove: boolean; selected: boolean; onSelect: (value: boolean) => void; saving: boolean; onSave: (entry: Entry) => void }

function Item({ item, canWrite, canApprove, selected, onSelect, saving, onSave }: ItemProps) {
  const { t, i18n } = useTranslation();
  const [note, setNote] = useState(item.note);
  const [status, setStatus] = useState<NoteStatus>(item.status);
  const [history, setHistory] = useState(false);
  const label = `${item.device}: ${item.problem}`;
  return (
    <Card title={label}>
      <p className="text-sm opacity-80">{[item.os, item.ip].filter(Boolean).join(' · ') || '—'}</p>
      {item.required && !item.satisfied && <p className="text-sm font-medium">{t('inventory.notes.required')}</p>}
      {item.stale && <p className="text-sm font-medium">{t('inventory.notes.stale')}</p>}
      {item.claimsCoverage && <p className="text-sm font-medium">{t('inventory.notes.claims')}</p>}
      {item.updatedBy && <p className="text-sm opacity-80">{t('inventory.notes.by', { who: item.updatedBy, when: when(item.updatedAt, i18n.language) })}</p>}
      {canWrite ? (
        <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); onSave({ key: item.key, status, note }); }}>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={selected} onChange={(event) => onSelect(event.target.checked)} />{t('inventory.notes.select', { device: item.device })}</label>
          <TextArea label={t('inventory.notes.note')} rows={2} maxLength={MAX_NOTE_LENGTH} value={note} onChange={(event) => setNote(event.target.value)} />
          {!note.trim() && item.suggestion && <Button variant="secondary" onClick={() => setNote(item.suggestion)}>{t('inventory.notes.useSuggestion', { text: item.suggestion })}</Button>}
          <Select label={t('inventory.notes.status')} value={status} onChange={(event) => setStatus(event.target.value as NoteStatus)}>
            <option value="Needs Review">{t('inventory.notes.statuses.Needs Review')}</option>
            {(canApprove || item.status === 'Approved Exception') && <option value="Approved Exception">{t('inventory.notes.statuses.Approved Exception')}</option>}
          </Select>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={!note.trim() || saving}>{t('inventory.save')}</Button>
            <Button variant="secondary" onClick={() => setHistory(!history)}>{t('inventory.notes.history')}</Button>
          </div>
        </form>
      ) : (
        <>
          <p>{t(`inventory.notes.statuses.${item.status}`)}: {item.note || '—'}</p>
          <Button variant="secondary" onClick={() => setHistory(!history)}>{t('inventory.notes.history')}</Button>
        </>
      )}
      {history && <History noteKey={item.key} />}
    </Card>
  );
}

export function NotesPage({ permissions }: { permissions: string[] }) {
  const { t, i18n } = useTranslation();
  const [shown, setShown] = useState<Shown>('pending');
  const [needle, setNeedle] = useState('');
  const [chosenIssues, setChosenIssues] = useState<NoteIssue[]>([]);
  const [mode, setMode] = useState<CombinationMode>('any');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [bulk, setBulk] = useState('');
  const [bulkStatus, setBulkStatus] = useState<NoteStatus>('Needs Review');
  const notes = useQuery({ queryKey: ['inventory', 'notes'], queryFn: () => api<NotesAnswer>('GET', '/api/inventory/notes') });
  const queries = useQueryClient();
  // One save for the whole page: what it answered stays on screen after the saved cards leave the view.
  const save = useMutation({
    mutationFn: (entries: Entry[]) => api<Saved>('POST', '/api/inventory/notes', { entries }),
    onSuccess: (_result, entries) => {
      if (entries.length > 1) { setSelected([]); setBulk(''); }
      void queries.invalidateQueries({ queryKey: ['inventory', 'notes'] });
    },
  });
  const canWrite = permissions.includes('inventory.notes.write');
  const canApprove = permissions.includes('inventory.notes.approve');
  const data = notes.data;
  const matching = data?.items.filter((item) => inView(item, shown) && matchesCombination(item.issues, chosenIssues, mode) && `${item.device} ${item.problem} ${item.note}`.toLowerCase().includes(needle.trim().toLowerCase())) ?? [];
  const pages = Math.max(1, Math.ceil(matching.length / PER_PAGE));
  const current = Math.min(page, pages);
  const visible = matching.slice((current - 1) * PER_PAGE, current * PER_PAGE);
  // Only what is still on screen is written to: a filter change never saves what cannot be seen.
  const chosen = visible.filter((item) => selected.includes(item.key));
  return (
    <Page title={t('inventory.title')}>
      <Tabs permissions={permissions} current="/inventory/notes" />
      <h2 className="text-lg font-semibold">{t('inventory.notes.title')}</h2>
      <p className="text-sm opacity-80">{t('inventory.notes.help')}</p>
      <Problem error={notes.error} />
      {data && data.missingRequired > 0 && <Notice tone={data.blocksReport ? 'error' : 'info'}>{t(data.blocksReport ? 'inventory.notes.blocking' : 'inventory.notes.pendingCount', { count: data.missingRequired })}</Notice>}
      <div className="grid gap-3 sm:grid-cols-2">
        <Select label={t('inventory.notes.show')} value={shown} onChange={(event) => { setPage(1); setShown(event.target.value as Shown); }}>
          {SHOWN.map((name) => <option key={name} value={name}>{t(`inventory.notes.views.${name}`)} ({data?.items.filter((item) => inView(item, name)).length ?? 0})</option>)}
        </Select>
        <Field label={t('inventory.search')} value={needle} onChange={(event) => { setPage(1); setNeedle(event.target.value); }} />
      </div>
      <fieldset className="flex flex-wrap items-center gap-3">
        <legend className="text-sm font-medium">{t('inventory.notes.combination')}</legend>
        {NOTE_ISSUES.filter((issue) => issue !== 'Missing Systems').map((issue) => (
          <label key={issue} className="flex items-center gap-1 text-sm"><input type="checkbox" checked={chosenIssues.includes(issue)} onChange={(event) => { setPage(1); setChosenIssues(event.target.checked ? [...chosenIssues, issue] : chosenIssues.filter((entry) => entry !== issue)); }} />{t(`inventory.notes.issues.${issue}`, { defaultValue: issue })}</label>
        ))}
        <Select label={t('inventory.notes.combinationMode')} value={mode} onChange={(event) => { setPage(1); setMode(event.target.value as CombinationMode); }}>
          {COMBINATION_MODES.map((name) => <option key={name} value={name}>{t(`inventory.notes.modes.${name}`)}</option>)}
        </Select>
      </fieldset>
      {canWrite && visible.length > 0 && (
        <Card title={t('inventory.notes.bulk')}>
          <Button variant="secondary" onClick={() => setSelected(chosen.length === visible.length ? [] : visible.map((item) => item.key))}>{t('inventory.notes.selectPage')}</Button>
          <TextArea label={t('inventory.notes.bulkNote')} rows={2} maxLength={MAX_NOTE_LENGTH} value={bulk} onChange={(event) => setBulk(event.target.value)} />
          {canApprove && (
            <Select label={t('inventory.notes.bulkStatus')} value={bulkStatus} onChange={(event) => setBulkStatus(event.target.value as NoteStatus)}>
              <option value="Needs Review">{t('inventory.notes.statuses.Needs Review')}</option>
              <option value="Approved Exception">{t('inventory.notes.statuses.Approved Exception')}</option>
            </Select>
          )}
          <Button disabled={!chosen.length || !bulk.trim() || save.isPending} onClick={() => save.mutate(chosen.map((item) => ({ key: item.key, status: bulkStatus, note: bulk })))}>{t('inventory.notes.apply', { count: chosen.length })}</Button>
        </Card>
      )}
      {data && matching.length === 0 && <p>{t('inventory.notes.none')}</p>}
      {/* The key carries the saved values, so a saved or newly loaded note replaces what was typed before. */}
      {visible.map((item) => (
        <Item key={`${item.key}|${item.updatedAt}`} item={item} canWrite={canWrite} canApprove={canApprove} selected={selected.includes(item.key)} saving={save.isPending} onSave={(entry) => save.mutate([entry])}
          onSelect={(value) => setSelected((all) => (value ? [...all, item.key] : all.filter((key) => key !== item.key)))} />
      ))}
      {pages > 1 && (
        <div className="flex items-center gap-3">
          <Button variant="secondary" disabled={current <= 1} onClick={() => setPage(current - 1)}>{t('inventory.previous')}</Button>
          <span className="text-sm">{t('inventory.page', { page: current, pages })}</span>
          <Button variant="secondary" disabled={current >= pages} onClick={() => setPage(current + 1)}>{t('inventory.next')}</Button>
        </div>
      )}
      <div className="sticky bottom-2 space-y-2">
        <Problem error={save.error} />
        <Outcome result={save.data} />
      </div>
      {data && data.resolved.length > 0 && (
        <details>
          <summary className="cursor-pointer font-semibold">{t('inventory.notes.resolved', { count: data.resolved.length })}</summary>
          <ul className="space-y-1 text-sm">
            {data.resolved.map((note) => <li key={note.noteKey}>{note.device} · {note.problem} · {t(`inventory.notes.statuses.${note.status}`)}: {note.note} ({note.updatedBy}, {when(note.updatedAt, i18n.language)}){note.archived ? ` · ${t('inventory.notes.archived')}` : ''}</li>)}
          </ul>
        </details>
      )}
    </Page>
  );
}
