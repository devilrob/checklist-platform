import { api, Button, Notice, TextArea } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MAX_NOTE_LENGTH, type NoteEntry, type NoteStatus } from '../model.js';
import { Check, Problem, when } from './common.js';

export interface Saved { changed: number; awaitingApproval: string[]; unknown: string[] }
export type Entry = { key: string; status: NoteStatus; note: string };

/** Saves notes, one or many; everything that depends on them is asked for again. */
export function useSaveNotes(onSaved?: (result: Saved) => void) {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: (entries: Entry[]) => api<Saved>('POST', '/api/inventory/notes', { entries }),
    onSuccess: (result) => { onSaved?.(result); void queries.invalidateQueries({ queryKey: ['inventory'] }); },
  });
}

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

/** The reason a device lacks something, written where the device is seen. `onSaved` is for a screen that goes on to the next one. */
export function NoteForm({ item, canApprove, saveLabel, onSaved }: { item: NoteEntry; canApprove: boolean; saveLabel?: string; onSaved?: (result: Saved) => void }) {
  const { t } = useTranslation();
  const [note, setNote] = useState(item.note);
  const [approved, setApproved] = useState(item.status === 'Approved Exception');
  const save = useSaveNotes(onSaved);
  const status: NoteStatus = approved ? 'Approved Exception' : 'Needs Review';
  // A note left too long under review is confirmed by saving it as it is.
  const same = note === item.note && status === item.status && !item.stale;
  return (
    <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); save.mutate([{ key: item.key, status, note }]); }}>
      <TextArea label={t('inventory.panel.why')} rows={3} maxLength={MAX_NOTE_LENGTH} value={note} onChange={(event) => { save.reset(); setNote(event.target.value); }} />
      {!note.trim() && item.suggestion && <Button variant="secondary" onClick={() => setNote(item.suggestion)}>{t('inventory.panel.suggest')}</Button>}
      {item.note && <p className="text-sm">{t('inventory.notes.status')}: {t(`inventory.notes.statuses.${item.status}`)}</p>}
      {canApprove && <Check label={t('inventory.notes.approve')} checked={approved} onChange={(value) => { save.reset(); setApproved(value); }} />}
      <div><Button type="submit" busy={save.isPending} disabled={!note.trim() || same}>{saveLabel ?? t('inventory.panel.saveNote')}</Button></div>
      <Problem error={save.error} />
      {!onSaved && <Outcome result={save.data} />}
    </form>
  );
}

/** What the note said before. */
export function NoteHistory({ noteKey }: { noteKey: string }) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const history = useQuery({
    queryKey: ['inventory', 'notes', 'history', noteKey], enabled: open,
    queryFn: () => api<{ revision: number; status: NoteStatus; note: string; updatedBy: string; updatedAt: string }[]>('GET', `/api/inventory/notes/history?key=${encodeURIComponent(noteKey)}`),
  });
  return (
    <details className="text-sm" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="cursor-pointer font-medium">{t('inventory.notes.history')}</summary>
      <Problem error={history.error} />
      {history.data?.length === 0 && <p className="pt-2">{t('inventory.notes.noHistory')}</p>}
      <ul className="space-y-2 pt-2">
        {history.data?.map((revision) => <li key={revision.revision}><span className="block text-xs opacity-80">{when(revision.updatedAt, i18n.language)} · {revision.updatedBy} · {t(`inventory.notes.statuses.${revision.status}`)}</span>{revision.note}</li>)}
      </ul>
    </details>
  );
}
