import { api, Badge, Button, EmptyState, Field, FilterFold, Notice, Page, Pill, Select, SidePanel, Table, TextArea, Split } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MAX_NOTE_LENGTH, type NoteEntry, type NoteIssue, noteIssuesOf, type NotesAnswer } from '../model.js';
import { COMBINATION_MODES, type CombinationMode, matchesCombination } from '../note-filter.js';
import { Check, Pager, Problem, Tabs, when, useOrigin } from './common.js';
import { NoteForm, NoteHistory, Outcome, type Saved, useSaveNotes } from './note-form.js';

const PER_PAGE = 25;
const SHOWN = ['pending', 'documented', 'approved', 'all'] as const;
type Shown = (typeof SHOWN)[number];

const inView = (item: NoteEntry, shown: Shown) => {
  if (shown === 'all') return true;
  if (item.status === 'Approved Exception') return shown === 'approved';
  return shown === (item.satisfied ? 'documented' : 'pending');
};

/** How the note of a device stands, in a word. */
function State({ item }: { item: NoteEntry }) {
  const { t } = useTranslation();
  if (item.status === 'Approved Exception') return <Badge tone="ok">{t('inventory.notes.statuses.Approved Exception')}</Badge>;
  if (item.stale) return <Badge tone="warn">{t('inventory.notes.states.again')}</Badge>;
  if (item.satisfied && item.note) return <Badge>{t('inventory.notes.statuses.Needs Review')}</Badge>;
  return item.required && !item.satisfied ? <Badge tone="warn">{t('inventory.notes.states.needed')}</Badge> : <Badge>{t('inventory.notes.states.optional')}</Badge>;
}

interface PanelProps { item: NoteEntry; canWrite: boolean; canApprove: boolean; more: boolean; onSaved: (result: Saved) => void; onClose: () => void }

/** One device: what it is missing from, and the note that answers for it. */
function NotePanel({ item, canWrite, canApprove, more, onSaved, onClose }: PanelProps) {
  const { t, i18n } = useTranslation();
  return (
    <SidePanel label={`${t('inventory.notes.note')}: ${item.device}`} title={item.device} subtitle={[item.os, item.ip].filter(Boolean).join(' · ') || undefined} close={t('inventory.close')} onClose={onClose}>
      <div className="space-y-1 rounded-md bg-amber-100 p-3 text-sm text-amber-950 dark:bg-amber-950 dark:text-amber-100">
        <strong className="block">{item.problem}</strong>
        {item.required && !item.satisfied && <p>{t('inventory.notes.required')}</p>}
        {item.stale && <p>{t('inventory.notes.stale')}</p>}
        {item.claimsCoverage && <p>{t('inventory.notes.claims')}</p>}
      </div>
      {canWrite ? <NoteForm item={item} canApprove={canApprove} onSaved={onSaved} saveLabel={more ? t('inventory.notes.saveNext') : undefined} />
        : <p className="text-sm">{t(`inventory.notes.statuses.${item.status}`)}: {item.note || '—'}</p>}
      {item.updatedBy && <p className="text-sm opacity-80">{t('inventory.notes.by', { who: item.updatedBy, when: when(item.updatedAt, i18n.language) })}</p>}
      <NoteHistory noteKey={item.key} />
    </SidePanel>
  );
}

/** One note for the devices ticked in the list. */
function Bulk({ chosen, canApprove, onSaved }: { chosen: NoteEntry[]; canApprove: boolean; onSaved: (result: Saved) => void }) {
  const { t } = useTranslation();
  const [note, setNote] = useState('');
  const [approved, setApproved] = useState(false);
  const save = useSaveNotes(onSaved);
  return (
    <form
      aria-label={t('inventory.notes.bulk')} className="space-y-2 rounded-md bg-blue-50 p-3 dark:bg-blue-950/50"
      onSubmit={(event) => { event.preventDefault(); save.mutate(chosen.map((item) => ({ key: item.key, status: approved ? 'Approved Exception' : 'Needs Review', note }))); }}
    >
      <TextArea label={t('inventory.notes.bulkNote')} rows={2} maxLength={MAX_NOTE_LENGTH} value={note} onChange={(event) => setNote(event.target.value)} />
      {canApprove && <Check label={t('inventory.notes.approve')} checked={approved} onChange={setApproved} />}
      <Button type="submit" busy={save.isPending} disabled={!note.trim()}>{t('inventory.notes.apply', { count: chosen.length })}</Button>
      <Problem error={save.error} />
    </form>
  );
}

export function NotesPage({ permissions }: { permissions: string[] }) {
  const { t, i18n } = useTranslation();
  const { alone } = useOrigin();
  const [shown, setShown] = useState<Shown>('pending');
  const [needle, setNeedle] = useState('');
  const [chosenIssues, setChosenIssues] = useState<NoteIssue[]>([]);
  const [mode, setMode] = useState<CombinationMode>('any');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  // What saving answered stays on screen after the saved devices leave the view.
  const [result, setResult] = useState<Saved>();
  const opener = useRef<HTMLElement | null>(null);
  const notes = useQuery({ queryKey: ['inventory', 'notes'], queryFn: () => api<NotesAnswer>('GET', '/api/inventory/notes') });
  const canWrite = permissions.includes('inventory.notes.write');
  const canApprove = permissions.includes('inventory.notes.approve');
  const data = notes.data;
  const matching = data?.items.filter((item) => inView(item, shown) && matchesCombination(item.issues, chosenIssues, mode) && `${item.device} ${item.problem} ${item.note}`.toLowerCase().includes(needle.trim().toLowerCase())) ?? [];
  const pages = Math.max(1, Math.ceil(matching.length / PER_PAGE));
  const current = Math.min(page, pages);
  const visible = matching.slice((current - 1) * PER_PAGE, current * PER_PAGE);
  // Only what is still on screen is written to: a filter change never saves what cannot be seen.
  const chosen = visible.filter((item) => selected.includes(item.key));
  const item = data?.items.find((entry) => entry.key === open);
  // After the open one, the next of the same view; past the end, the first that is left.
  const next = shown === 'pending' && item ? matching[matching.findIndex((entry) => entry.key === item.key) + 1] ?? matching.find((entry) => entry.key !== item.key) : undefined;
  const show = (key: string) => { opener.current = document.activeElement as HTMLElement | null; setResult(undefined); setOpen(key); };
  const close = () => { setOpen(null); opener.current?.focus(); };
  return (
    <Page wide title={t('inventory.title')}>
      <Tabs permissions={permissions} current="/inventory/notes" />
      <p className="text-sm opacity-80">{t('inventory.notes.help')}</p>
      <Problem error={notes.error} />
      {data && data.missingRequired > 0 && <Notice tone={data.blocksReport ? 'error' : 'info'}>{t(data.blocksReport ? 'inventory.notes.blocking' : 'inventory.notes.pendingCount', { count: data.missingRequired })}</Notice>}
      {data && (
        <Split name="inventory.notes" open={Boolean(item)}>
          <section aria-label={t('inventory.notes.title')} className="min-w-0 space-y-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div role="group" aria-label={t('inventory.notes.show')} className="flex flex-wrap gap-2">
              {SHOWN.map((name) => <Pill key={name} pressed={shown === name} onClick={() => { setPage(1); setShown(name); }}>{t(`inventory.notes.views.${name}`)} ({data.items.filter((entry) => inView(entry, name)).length})</Pill>)}
            </div>
            <Field type="search" label={t('inventory.search')} value={needle} onChange={(event) => { setPage(1); setNeedle(event.target.value); }} />
            <FilterFold label={t('inventory.moreFilters')} active={chosenIssues.length}>
              <div className="flex flex-wrap items-end gap-3">
                <div role="group" aria-label={t('inventory.notes.combination')} className="flex flex-wrap gap-2">
                  {noteIssuesOf(alone).filter((issue) => issue !== 'Missing Systems').map((issue) => (
                    <Pill key={issue} pressed={chosenIssues.includes(issue)} onClick={() => { setPage(1); setChosenIssues(chosenIssues.includes(issue) ? chosenIssues.filter((entry) => entry !== issue) : [...chosenIssues, issue]); }}>{t(`inventory.notes.issues.${issue}`)}</Pill>
                  ))}
                </div>
                {chosenIssues.length > 0 && (
                  <Select label={t('inventory.notes.combinationMode')} value={mode} onChange={(event) => { setPage(1); setMode(event.target.value as CombinationMode); }}>
                    {COMBINATION_MODES.map((name) => <option key={name} value={name}>{t(`inventory.notes.modes.${name}`)}</option>)}
                  </Select>
                )}
              </div>
            </FilterFold>
            <Outcome result={result} />
            {matching.length === 0 && <EmptyState text={t(shown === 'pending' && !needle && !chosenIssues.length ? 'inventory.steps.notesDoneText' : 'inventory.notes.none')} />}
            {visible.length > 0 && (
              <>
                {canWrite && <Button variant="secondary" onClick={() => setSelected(chosen.length === visible.length ? [] : visible.map((entry) => entry.key))}>{t('inventory.notes.selectPage')}</Button>}
                {chosen.length > 0 && <Bulk chosen={chosen} canApprove={canApprove} onSaved={(answer) => { setSelected([]); setResult(answer); }} />}
                <Table headings={[...(canWrite ? [''] : []), t('inventory.name'), t('inventory.wrongTitle'), t('inventory.notes.note'), t('inventory.notes.status')]}>
                  {visible.map((entry) => (
                    <tr key={entry.key} className={entry.key === open ? 'bg-blue-50 dark:bg-blue-950/50' : undefined}>
                      {canWrite && <td><input type="checkbox" aria-label={t('inventory.notes.select', { device: entry.device })} checked={selected.includes(entry.key)} onChange={(event) => setSelected((all) => (event.target.checked ? [...all, entry.key] : all.filter((key) => key !== entry.key)))} /></td>}
                      <td><button type="button" className="font-semibold text-blue-700 underline dark:text-blue-300" aria-expanded={entry.key === open} onClick={() => show(entry.key)}>{entry.device}</button></td>
                      <td>{entry.problem}</td>
                      <td className="max-w-md break-words">{entry.note || '—'}</td>
                      <td><State item={entry} /></td>
                    </tr>
                  ))}
                </Table>
                <Pager page={current} pages={pages} onPage={setPage} />
              </>
            )}
          </section>
          {/* The key carries when it was saved, so a note changed by someone else replaces what was typed before. */}
          {item && <NotePanel key={`${item.key}|${item.updatedAt}`} item={item} canWrite={canWrite} canApprove={canApprove} more={Boolean(next)} onClose={close} onSaved={(answer) => { setResult(answer); setOpen(next?.key ?? null); }} />}
        </Split>
      )}
      {data && data.resolved.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer font-semibold">{t('inventory.notes.resolved', { count: data.resolved.length })}</summary>
          <ul className="space-y-1 pt-2">
            {data.resolved.map((note) => <li key={note.noteKey}>{note.device} · {note.problem} · {t(`inventory.notes.statuses.${note.status}`)}: {note.note} ({note.updatedBy}, {when(note.updatedAt, i18n.language)}){note.archived ? ` · ${t('inventory.notes.archived')}` : ''}</li>)}
          </ul>
        </details>
      )}
    </Page>
  );
}
