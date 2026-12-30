import { api, Button, Card, Icon, useToast } from '@platform/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FIRST_STATE, type Meaning, MEANINGS, type StateInput, type StateView } from '../states.js';
import { Check } from './common.js';
import { Refused, useStates } from './register-common.js';

const K = 'inventory.register.stateSettings';
const BOX = 'w-full min-w-0 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900';
type Line = StateInput & { key: string; inUse: number };

/** The states a device can be in, as the company calls them. */
export function StatesSettings() {
  const { list, loaded } = useStates();
  return loaded ? <Editor key={JSON.stringify(list.map(({ id, name, meaning, document, hidden }) => [id, name, meaning, document, hidden]))} list={list} /> : null;
}

function Editor({ list }: { list: StateView[] }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const toast = useToast();
  const usual = (id: string | null) => (id ? t(`inventory.register.states.${id}`, { defaultValue: '' }) : '');
  const start = (): Line[] => list.map((state) => ({ ...state, name: state.name || usual(state.id), key: state.id }));
  const [lines, setLines] = useState<Line[]>(start);
  /** One that keeps the application's word is saved without a name, so each person reads it in their language. */
  const plain = (all: Line[]) => all.map(({ id, name, meaning, document, hidden }) => ({ id, name: name.trim() === usual(id) ? '' : name.trim(), meaning, document, hidden }));
  const changed = JSON.stringify(plain(lines)) !== JSON.stringify(plain(start()));
  const save = useMutation({
    mutationFn: () => api('PUT', '/api/inventory/states', { states: plain(lines) }),
    onSuccess: async () => { toast('success', t('inventory.saved')); await queries.invalidateQueries({ queryKey: ['inventory'] }); },
  });
  const set = (line: Line, change: Partial<Line>) => { save.reset(); setLines(lines.map((other) => (other === line ? { ...line, ...change } : other))); };
  return (
    <Card title={t('inventory.sections.states')}>
      <p className="text-sm">{t(`${K}.help`)}</p>
      <fieldset disabled={save.isPending}>
        <ul className="divide-y divide-slate-200 dark:divide-slate-800">
          {lines.map((line) => {
            const first = line.id === FIRST_STATE;
            const name = line.name || t(`${K}.new`);
            return (
              <li key={line.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_11rem_7rem]">
                <input
                  aria-label={t(`${K}.name`, { name })} className={`${BOX} col-span-2 lg:col-span-1`} maxLength={60} autoComplete="off" value={line.name}
                  onChange={(event) => set(line, { name: event.target.value })}
                />
                <select aria-label={t(`${K}.meaning`, { name })} className={`${BOX} col-span-2 lg:col-span-1`} disabled={first || line.inUse > 0} title={line.inUse > 0 ? t(`${K}.inUse`, { count: line.inUse }) : undefined} value={line.meaning} onChange={(event) => set(line, { meaning: event.target.value as Meaning })}>
                  {MEANINGS.map((meaning) => <option key={meaning} value={meaning}>{t(`${K}.meanings.${meaning}`)}</option>)}
                </select>
                <Check label={t(`${K}.document`)} name={t(`${K}.documentOf`, { name })} checked={line.document} onChange={(document) => set(line, { document })} />
                {first ? <span /> : line.inUse > 0
                  ? <Check label={t(`${K}.hidden`)} name={t(`${K}.hiddenOf`, { name })} checked={line.hidden} onChange={(hidden) => set(line, { hidden })} />
                  : <button type="button" aria-label={t(`${K}.remove`, { name })} onClick={() => { save.reset(); setLines(lines.filter((other) => other !== line)); }} className="flex h-11 w-11 items-center justify-center rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"><Icon name="cross" /></button>}
              </li>
            );
          })}
        </ul>
      </fieldset>
      <Refused error={save.error} />
      <div className="flex flex-wrap gap-2">
        <Button busy={save.isPending} disabled={!changed || lines.some((line) => !line.name.trim())} onClick={() => save.mutate()}>{t('inventory.save')}</Button>
        <Button variant="secondary" onClick={() => { save.reset(); setLines([...lines, { id: null, key: `new-${Date.now()}`, name: t(`${K}.new`), meaning: 'in', document: false, hidden: false, inUse: 0 }]); }}>{t(`${K}.add`)}</Button>
      </div>
    </Card>
  );
}
