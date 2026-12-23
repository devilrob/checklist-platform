import { api, Button, Icon, type IconName, Notice, TextArea } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type Asset, type ExpectedColumn, type Issue, type Kind, kindOf, MAX_NOTE_LENGTH, type NoteEntry, type NotesAnswer, type SourceKey, type SourceRecord } from '../model.js';
import type { TraceRow } from '../trace.js';
import { Problem, when } from './common.js';

export const KIND_ICONS: Record<Kind, IconName> = { laptop: 'laptop', workstation: 'workstation', server: 'server', pos: 'register', network: 'switch', printer: 'printer', unknown: 'help' };

const SOURCE_FIELDS = ['fqdn', 'os', 'osVersion', 'ips', 'lastSeen', 'user', 'type', 'model', 'manufacturer', 'serial', 'assetTag'] as const;
const first = (value: unknown) => (Array.isArray(value) ? value.join(', ') : String(value ?? ''));

/** The systems an issue is about, by name; empty for one that is about the device itself. */
export function useIssueNames() {
  const { t } = useTranslation();
  return (asset: Asset, issue: Issue) => (issue === 'missing' ? asset.missing.map((column) => t(`inventory.columns.${column}`)) : issue === 'stale' ? asset.staleIn.map((source) => t(`inventory.sources.${source}`)) : []).join(', ');
}

/** The reason a device lacks something, written where the device is seen. */
function NoteForm({ item }: { item: NoteEntry }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const [note, setNote] = useState(item.note);
  const save = useMutation({
    mutationFn: () => api<{ unknown: string[] }>('POST', '/api/inventory/notes', { entries: [{ key: item.key, status: item.status, note }] }),
    onSuccess: () => void queries.invalidateQueries({ queryKey: ['inventory'] }),
  });
  return (
    <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
      <TextArea label={t('inventory.panel.why')} rows={3} maxLength={MAX_NOTE_LENGTH} value={note} onChange={(event) => { save.reset(); setNote(event.target.value); }} />
      {!note.trim() && item.suggestion && <Button variant="secondary" className="mr-2" onClick={() => setNote(item.suggestion)}>{t('inventory.panel.suggest')}</Button>}
      <Button type="submit" busy={save.isPending} disabled={!note.trim() || note === item.note}>{t('inventory.panel.saveNote')}</Button>
      <Problem error={save.error} />
      {save.data && <Notice tone={save.data.unknown.length ? 'error' : 'success'}>{save.data.unknown.length ? t('inventory.notes.gone', { count: save.data.unknown.length }) : t('inventory.saved')}</Notice>}
    </form>
  );
}

interface Detail { asset: Asset; issues: Issue[]; trace: { rows: TraceRow[] }; records: { source: SourceKey; record: SourceRecord }[] }
const STATE_CLASS: Record<TraceRow['state'], string> = {
  present: 'font-medium text-green-800 dark:text-green-300', stale: 'font-medium text-amber-900 dark:text-amber-200', missing: 'font-bold text-amber-900 dark:text-amber-200', not_expected: 'opacity-70', present_not_expected: 'opacity-70',
};

/** One device beside the list: what is wrong and what to do first, then where it is, then every detail for who wants it. */
export function DevicePanel({ assetKey, canWrite, onClose }: { assetKey: string; canWrite: boolean; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const panel = useRef<HTMLElement>(null);
  const detail = useQuery({ queryKey: ['inventory', 'asset', assetKey], queryFn: () => api<Detail>('GET', `/api/inventory/assets/${encodeURIComponent(assetKey)}`) });
  const notes = useQuery({ queryKey: ['inventory', 'notes'], queryFn: () => api<NotesAnswer>('GET', '/api/inventory/notes') });
  const names = useIssueNames();
  // Opening it takes the person there, by eye and by keyboard.
  useEffect(() => { panel.current?.focus({ preventScroll: true }); panel.current?.scrollIntoView({ block: 'nearest' }); }, [assetKey]);
  const data = detail.data;
  const asset = data?.asset;
  const item = notes.data?.items.find((entry) => entry.assetKey === assetKey);
  const [evidence, value] = asset?.evidence.split(':') ?? [];
  const facts = asset ? ([
    ['os', asset.os], ['address', asset.ip], ['person', asset.user], ['fields.model', asset.model], ['fields.serial', asset.serial],
  ] as const).filter(([, text]) => text) : [];
  return (
    <aside
      ref={panel} tabIndex={-1} aria-label={`${t('inventory.detail')}: ${asset?.name ?? assetKey}`} onKeyDown={(event) => { if (event.key === 'Escape') onClose(); }}
      className="space-y-4 overflow-y-auto border-slate-200 bg-white p-5 max-xl:fixed max-xl:inset-y-0 max-xl:right-0 max-xl:z-40 max-xl:w-[min(28rem,100vw)] max-xl:border-l max-xl:shadow-xl xl:sticky xl:top-4 xl:max-h-[calc(100vh-2rem)] xl:rounded-lg xl:border dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex items-start gap-3">
        {asset && <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-slate-200 dark:bg-slate-800"><Icon name={KIND_ICONS[kindOf(asset)]} className="h-7 w-7" /></span>}
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold break-words">{asset?.name ?? assetKey}</h2>
          {asset && <p className="text-sm opacity-80">{t(`inventory.kinds.${asset.matrixKey}`)}</p>}
        </div>
        <Button variant="secondary" onClick={onClose}>{t('inventory.close')}</Button>
      </div>
      <Problem error={detail.error} />
      {asset && data && (
        <>
          {data.issues.length === 0 && <Notice tone="success">{t('inventory.panel.fine')}</Notice>}
          {data.issues.length > 0 && (
            <ul className="space-y-2 rounded-md bg-amber-100 p-3 text-sm text-amber-950 dark:bg-amber-950 dark:text-amber-100">
              {data.issues.map((issue) => <li key={issue}><strong className="block">{t(`inventory.wrong.${issue}`, { names: names(asset, issue) })}</strong>{t(`inventory.advice.${issue}`)}</li>)}
            </ul>
          )}
          {asset.possibleSophos && <p className="text-sm">{t('inventory.possibleSophos', { name: asset.possibleSophos })}</p>}
          {item && canWrite && <NoteForm key={item.key} item={item} />}
          {item && !canWrite && item.note && <p className="text-sm">{t('inventory.notes.note')}: {item.note}</p>}
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            {facts.map(([label, text]) => <div key={label} className="contents"><dt className="opacity-80">{t(`inventory.${label}`)}</dt><dd className="break-words">{text}</dd></div>)}
          </dl>
          <section>
            <h3 className="font-semibold">{t('inventory.panel.where')}</h3>
            <ul className="divide-y divide-slate-200 text-sm dark:divide-slate-800">
              {data.trace.rows.map((row) => (
                <li key={row.system} className="flex justify-between gap-3 py-2">
                  <span>{t(`inventory.columns.${row.system}`)}{row.lastSeen && <span className="block text-xs opacity-80">{t('inventory.lastSeen')}: {when(row.lastSeen, i18n.language)}</span>}</span>
                  <span className={`text-right ${STATE_CLASS[row.state]}`}>{t(`inventory.trace.states.${row.state}`)}</span>
                </li>
              ))}
            </ul>
          </section>
          <details className="text-sm">
            <summary className="cursor-pointer font-medium">{t('inventory.byEachSystem')}</summary>
            <div className="space-y-3 pt-3">
              <p>{t('inventory.evidenceTitle')}: {evidence === 'none' ? t('inventory.evidence.none') : t(`inventory.evidence.${evidence}`, { value: value ?? '' })}</p>
              <p>{t('inventory.expectedTitle')}: {asset.expected.map((column: ExpectedColumn) => t(`inventory.columns.${column}`)).join(', ') || '—'}</p>
              {asset.ip && <p>{t('inventory.addressFrom', { source: asset.ipSource ? t(`inventory.sources.${asset.ipSource}`) : '', state: t(`inventory.ipStates.${asset.ipValidation}`) })}: {asset.ip}</p>}
              {asset.os && <p>{t('inventory.osFrom', { source: asset.osSource ? t(`inventory.sources.${asset.osSource}`) : '' })}: {asset.os}</p>}
              {data.records.map(({ source, record }) => (
                <div key={source} className="rounded border border-slate-300 p-2 dark:border-slate-700">
                  <p className="font-medium">{t(`inventory.sources.${source}`)}</p>
                  <dl className="grid grid-cols-[auto_1fr] gap-x-3">
                    {SOURCE_FIELDS.filter((field) => first(record[field])).map((field) => (
                      <div key={field} className="contents"><dt className="opacity-80">{t(`inventory.fields.${field}`)}</dt><dd className="break-words">{field === 'lastSeen' ? when(record.lastSeen, i18n.language) : first(record[field])}</dd></div>
                    ))}
                  </dl>
                </div>
              ))}
            </div>
          </details>
        </>
      )}
    </aside>
  );
}
