import { api, ApiError, Button, Field, Notice } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LISTS, SHAPES } from '../known.js';
import { isTime, NO_TARGETS } from '../recovery.js';
import type { Done, Lists } from '../register.js';
import { DEFAULT_STATES, States, type StateView } from '../states.js';
import { type Datum, DATA, type TemplatesAnswer } from '../templates.js';

const K = 'inventory.register';

export const useTemplates = () => useQuery({ queryKey: ['inventory', 'templates'], queryFn: () => api<TemplatesAnswer>('GET', '/api/inventory/templates') });

/** What went wrong and, when the server says which, the devices in the way. */
export function Refused({ error }: { error: unknown }) {
  const { t } = useTranslation();
  if (!error) return null;
  const code = error instanceof ApiError ? error.code : 'failed';
  const where = error instanceof ApiError && error.at ? ` (${error.at})` : '';
  return <Notice tone="error">{t(`inventory.errors.${code}`, { defaultValue: t(code === 'forbidden' ? 'errors.forbidden' : 'inventory.errors.failed') })}{where}</Notice>;
}

/** The words of a datum, and of its value when it is one of a few. */
export function useData(answer: TemplatesAnswer | undefined) {
  const { t, i18n } = useTranslation();
  const own = new Map(answer?.fields.map((field) => [field.id, field]));
  const label = (field: string) => own.get(field)?.name ?? (field === 'dependsOn' ? t(`${K}.fields.dependsOn`) : field in DATA ? t(`inventory.templates.data.${field}`) : t(`${K}.gone`));
  const day = (value: string) => new Date(`${value}T12:00:00Z`).toLocaleDateString(i18n.language, { dateStyle: 'medium', timeZone: 'UTC' });
  const say = (field: string, value: string) => {
    const shape = own.get(field) ?? SHAPES[field as Datum];
    if (isTime(field)) return t(`${K}.recovery.hours`, { hours: value });
    return shape?.type === 'date' ? day(value) : shape?.type === 'choice' && !own.has(field) ? t(`${K}.choices.${field}.${value}`) : value;
  };
  return { own, label, say, day };
}

const NO_LISTS: Lists = { lists: Object.fromEntries(LISTS.map((list) => [list, []])) as unknown as Lists['lists'], people: [], states: DEFAULT_STATES.map((state) => ({ ...state, inUse: 0 })), targets: NO_TARGETS };
export const useLists = (): Lists & { loaded: boolean } => { const { data } = useQuery({ queryKey: ['inventory', 'lists'], queryFn: () => api<Lists>('GET', '/api/inventory/lists') }); return { ...(data ?? NO_LISTS), loaded: data !== undefined }; };

/** The states of the company, their words, and the ones to choose from. */
export function useStates() {
  const { t } = useTranslation();
  const { states: list, loaded } = useLists();
  const rules = new States(list);
  const word = (id: string) => list.find((state) => state.id === id)?.name || t(`${K}.states.${id}`, { defaultValue: t(`${K}.gone`) });
  /** The one a device is in stays among them, though it is not offered any more. */
  const options = (current = '') => list.filter((state) => !state.hidden || state.id === current).map((state: StateView) => <option key={state.id} value={state.id}>{word(state.id)}</option>);
  return { list, loaded, rules, word, options };
}

/** A text with what was written before to choose from. A new one is not refused: it is made by writing it. */
export function Suggest({ label, options, value, onChange, placeholder, hint, required }: { label: string; options: string[]; value: string; onChange: (value: string) => void; placeholder?: string; hint?: string; required?: boolean }) {
  const { t } = useTranslation();
  const id = `list-${label.replace(/\W+/g, '-')}-${options.length}`;
  const isNew = value.trim() !== '' && !options.some((option) => option.toLowerCase() === value.trim().toLowerCase());
  return (
    <div>
      <Field label={label} list={id} autoComplete="off" required={required} placeholder={placeholder} value={value} onChange={(event) => onChange(event.target.value)} hint={isNew ? t(`${K}.willMake`, { value: value.trim() }) : hint} />
      <datalist id={id}>{options.map((option) => <option key={option} value={option} />)}</datalist>
    </div>
  );
}

/** What was done, in one request or in several. */
export interface Undoable { text: string; parts: Pick<Done, 'undo' | 'devices'>[] }

/** What was just done, and the way back while nobody has touched it since. */
export function Undo({ done, onBack }: { done: Undoable; onBack: () => void }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const [left, setLeft] = useState(done.parts);
  const undo = useMutation({
    mutationFn: async () => {
      for (let at = left.length; at > 0; at -= 1) {
        await api('POST', '/api/inventory/devices/undo', { undo: left[at - 1]!.undo, devices: left[at - 1]!.devices });
        setLeft(left.slice(0, at - 1));
      }
    },
    onSuccess: onBack,
    onSettled: () => queries.invalidateQueries({ queryKey: ['inventory'] }),
  });
  return (
    <div className="space-y-2">
      <div role="status" className="flex flex-wrap items-center gap-3 rounded-md border border-green-300 bg-green-50 px-3 py-2 text-sm text-green-900 dark:border-green-800 dark:bg-green-950 dark:text-green-100">
        <span className="flex-1">{done.text}</span>
        {done.parts.some((part) => part.devices.length) && <Button variant="secondary" className="text-slate-900 dark:text-slate-100" busy={undo.isPending} onClick={() => undo.mutate()}>{t(`${K}.undo`)}</Button>}
      </div>
      <Refused error={undo.error} />
    </div>
  );
}
