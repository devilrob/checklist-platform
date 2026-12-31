import { api, ApiError, Button, Confirm, Field, Icon, Notice, Select, TextArea, useToast } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useDeferredValue, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { DeviceView, Trash, Trashed } from '../register.js';
import type { TemplatesAnswer } from '../templates.js';
import { Pager, when } from './common.js';
import { Refused, useStates } from './register-common.js';

const K = 'inventory.register.trash';

export const useTrash = (enabled: boolean, q = '', page = 1) => useQuery({
  queryKey: ['inventory', 'devices', 'trash', q, page], enabled, placeholderData: (previous) => previous,
  queryFn: () => api<Trash>('GET', `/api/inventory/devices/trash?${new URLSearchParams({ q, page: String(page) })}`),
});

/** Asks why before deleting. Nothing is deleted without a note. */
export function DeleteBox({ devices, onClose, onDone }: { devices: DeviceView[]; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const toast = useToast();
  const [note, setNote] = useState('');
  const remove = useMutation({
    mutationFn: () => api('POST', '/api/inventory/devices/delete', { devices: devices.map(({ id, version }) => ({ id, version })), note: note.trim() }),
    onSuccess: async () => { toast('success', t(`${K}.deleted`, { count: devices.length })); onDone(); await queries.invalidateQueries({ queryKey: ['inventory'] }); },
  });
  return (
    <section aria-label={t(`${K}.delete`)} className="space-y-4 rounded-lg border border-red-700 bg-white p-4 dark:bg-slate-900">
      <h2 className="font-semibold">{devices.length === 1 ? t(`${K}.deleteOne`, { name: devices[0]!.name }) : t(`${K}.deleteMany`, { count: devices.length })}</h2>
      <p className="text-sm">{t(`${K}.deleteHelp`)}</p>
      <TextArea label={t(`${K}.note`)} hint={t(`${K}.noteHint`)} required rows={2} maxLength={1000} autoFocus value={note} onChange={(event) => setNote(event.target.value)} />
      <Refused error={remove.error} />
      <div className="flex gap-2">
        <Button variant="danger" busy={remove.isPending} disabled={!note.trim()} onClick={() => remove.mutate()}>{t(`${K}.confirm`)}</Button>
        <Button variant="secondary" onClick={onClose}>{t('inventory.cancel')}</Button>
      </div>
    </section>
  );
}

type As = { name?: string; state?: string };

/** Another device in service has its name now: it comes back kept, with the same name, or under a new one. */
function Namesake({ device, busy, onRecover }: { device: Trashed; busy: boolean; onRecover: (as: As) => void }) {
  const { t } = useTranslation();
  const { list, word } = useStates();
  const kept = list.filter((state) => state.meaning === 'idle' && !state.hidden && !state.document);
  const [state, setState] = useState(kept[0]?.id ?? '');
  const [name, setName] = useState(device.name);
  const named = name.trim();
  return (
    <section aria-label={t(`${K}.namesake`, { name: device.name })} className="w-full space-y-3 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
      <p role="alert" className="font-semibold">{t(`${K}.namesake`, { name: device.name })}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {kept.length > 0 && (
          <div className="space-y-2">
            <Select label={t(`${K}.asKept`)} value={state} onChange={(event) => setState(event.target.value)}>{kept.map(({ id }) => <option key={id} value={id}>{word(id)}</option>)}</Select>
            <Button variant="secondary" busy={busy} onClick={() => onRecover({ state })}>{t(`${K}.recoverKept`)}</Button>
          </div>
        )}
        <div className="space-y-2">
          <Field label={t(`${K}.asNamed`)} maxLength={200} autoComplete="off" value={name} onChange={(event) => setName(event.target.value)} />
          <Button variant="secondary" busy={busy} disabled={!named || named === device.name} onClick={() => onRecover({ name: named })}>{t(`${K}.recoverNamed`)}</Button>
        </div>
      </div>
    </section>
  );
}

/** The devices deleted, with who did it and why, and the way back of each. */
export function TrashView({ answer, sought, onBack }: { answer: TemplatesAnswer; sought: string; onBack: () => void }) {
  const { t, i18n } = useTranslation();
  const queries = useQueryClient();
  const toast = useToast();
  const { word } = useStates();
  const [search, setSearch] = useState(sought);
  const [page, setPage] = useState(1);
  const list = useTrash(true, useDeferredValue(search), page);
  const recover = useMutation({
    mutationFn: ({ device: { id, version }, as }: { device: Trashed; as?: As }) => api('POST', '/api/inventory/devices/recover', { devices: [{ id, version }], as }),
    onSuccess: (_, { device, as }) => toast('success', t(`${K}.recovered`, { name: as?.name ?? device.name })),
    onSettled: () => queries.invalidateQueries({ queryKey: ['inventory'] }),
  });
  const free = useMutation({
    mutationFn: ({ id, version }: Trashed) => api('POST', '/api/inventory/devices/trash/tag', { id, version }),
    onSuccess: (_, { tag }) => toast('success', t(`${K}.tagFree`, { tag })),
    onSettled: () => queries.invalidateQueries({ queryKey: ['inventory'] }),
  });
  /** The one whose name somebody in service has now. */
  const namesake = recover.error instanceof ApiError && recover.error.code === 'name_in_use' ? recover.variables?.device.id : undefined;
  const { data } = list;
  return (
    <div className="max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">{t(`${K}.title`)}</h2>
        <Button variant="secondary" onClick={onBack}>{t('inventory.register.back')}</Button>
      </div>
      <p className="text-sm">{t(`${K}.help`)}</p>
      {data && (data.total > 0 || search) && <Field label={t(`${K}.search`)} type="search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} />}
      <Refused error={list.error ?? (namesake ? null : recover.error) ?? free.error} />
      {data?.total === 0 && <Notice tone="info">{t(search ? 'inventory.none' : `${K}.empty`)}</Notice>}
      <ul className="space-y-3">
        {data?.items.map((device) => {
          const kind = answer.templates.find((entry) => entry.id === device.template);
          return (
            <li key={device.id} className="flex flex-wrap items-start gap-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              {kind && <Icon name={kind.icon} className="h-6 w-6" />}
              <div className="min-w-0 flex-1 basis-56 space-y-1">
                <h3 className="font-semibold break-words">{device.name}</h3>
                <p className="text-sm break-words opacity-80">{[kind?.name, word(device.state), device.place, device.serial, device.tag && `Tag Ref ${device.tag}`].filter(Boolean).join(' · ')}</p>
                <p className="break-words whitespace-pre-wrap">{device.note}</p>
                <p className="text-sm opacity-80">{t(`${K}.by`, { person: device.by, when: when(device.at, i18n.language) })} · {device.until ? t(`${K}.until`, { date: new Date(device.until).toLocaleDateString(i18n.language, { dateStyle: 'medium' }) }) : t(`${K}.forever`)}</p>
              </div>
              <div className="flex flex-wrap gap-2">
              {device.tag && <Confirm trigger={t(`${K}.freeTag`)} label={t(`${K}.freeTagOne`, { name: device.name })} title={t(`${K}.freeTagAsk`, { tag: device.tag, name: device.name })} confirm={t(`${K}.freeTag`)} cancel={t('inventory.cancel')} busy={free.isPending} onConfirm={() => free.mutate(device)} />}
              <Confirm main trigger={t(`${K}.recover`)} label={t(`${K}.recoverOne`, { name: device.name })} title={t(`${K}.recoverAsk`, { name: device.name })} confirm={t(`${K}.recover`)} cancel={t('inventory.cancel')} busy={recover.isPending} onConfirm={() => recover.mutate({ device })} />
              </div>
              {namesake === device.id && <Namesake key={device.id} device={device} busy={recover.isPending} onRecover={(as) => recover.mutate({ device, as })} />}
            </li>
          );
        })}
      </ul>
      {data && data.total > data.pageSize && <Pager page={page} pages={Math.ceil(data.total / data.pageSize)} onPage={setPage} />}
    </div>
  );
}
