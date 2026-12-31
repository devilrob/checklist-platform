import { ACTION_SECONDARY, api, Button, Card, Field, FileButton, Notice, Select, upload } from '@platform/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type Datum, type TemplatesAnswer } from '../templates.js';
import { type ListName, LISTS, SHAPES } from '../known.js';
import { acceptedWords, headingOf, type Imported, inRequests, type Judged, type Language, type Preview, repeated } from '../sheet.js';
import { Check, useOrigin } from './common.js';
import { AlikeLine } from './duplicates.js';
import { Refused, Suggest, type Undoable, Undo, useData, useLists, useStates } from './register-common.js';

const K = 'inventory.register';
/** These are of one device only, so each is corrected by itself; the rest once for all that say the same. */
const ONE_BY_ONE = ['name', 'tag', 'disposal', 'serial', 'ip', 'person'];
const SHOWN = 25;

interface Fix { key: string; column: string; said: string; why: string; rows: Judged[] }

function fixesOf(rows: Judged[], twice: Map<number, 'name' | 'tag'>): Fix[] {
  const fixes = new Map<string, Fix>();
  for (const row of rows) {
    const same = twice.get(row.line);
    const problems: { column: string; wrong: string }[] = [...row.problems, ...(same && !row.problems.some((problem) => problem.column === same) ? [{ column: same, wrong: 'repeated' }] : [])];
    for (const { column, wrong } of problems) {
      const said = row.cells[column] ?? '';
      const key = ONE_BY_ONE.includes(column) ? `${column}\n${row.line}` : `${column}\n${wrong}\n${said.toLowerCase()}`;
      const fix = fixes.get(key) ?? { key, column, said, why: wrong, rows: [] };
      fix.rows.push(row);
      fixes.set(key, fix);
    }
  }
  return [...fixes.values()].sort((a, b) => b.rows.length - a.rows.length);
}

/** Devices from a sheet or from Location Logic: what they would do is seen and corrected here, and nothing is kept until confirmed. */
export function RegisterImport({ answer, permissions, onBack }: { answer: TemplatesAnswer; permissions: string[]; onBack: () => void }) {
  const { t, i18n } = useTranslation();
  const language: Language = i18n.language.startsWith('es') ? 'es' : 'en';
  const queries = useQueryClient();
  const lists = useLists();
  const { alone } = useOrigin();
  const { own } = useData(answer);
  const { rules } = useStates();
  const [rows, setRows] = useState<Judged[] | null>(null);
  const [ignored, setIgnored] = useState<string[]>([]);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [update, setUpdate] = useState(false);
  const [done, setDone] = useState<Undoable | null>(null);
  const open = (preview: Preview) => { setRows(preview.rows); setIgnored(preview.ignored); setEdits({}); setUpdate(false); setDone(null); };
  const send = useMutation({ mutationFn: (file: File) => upload<Preview>('/api/inventory/devices/import/file', file), onSuccess: open });
  const read = useMutation({ mutationFn: () => api<Preview>('POST', '/api/inventory/devices/import/location-logic', {}), onSuccess: open });

  const all = rows ?? [];
  const twice = repeated(all);
  /** The ones it may be that nobody has answered about. */
  const unanswered = (row: Judged) => (row.alike ?? []).filter((other) => !row.answers?.some((entry) => entry.name === other.name));
  const unsure = all.filter((row) => unanswered(row).length);
  // First which device each row is: what has to be corrected in it depends on that.
  const fixes = fixesOf(all.filter((row) => !unanswered(row).length), twice);
  const isRight = (row: Judged) => row.action !== 'fix' && !twice.has(row.line) && !unanswered(row).length;
  const different = (rows: Judged[]) => { const lines = new Set(rows.map((row) => row.line)); setRows(all.map((row) => (lines.has(row.line) ? { ...row, answers: [...(row.answers ?? []), ...unanswered(row).map(({ name }) => ({ name, same: false }))] } : row))); };
  const count = (action: Judged['action']) => all.filter((row) => row.action === action && isRight(row)).length;
  const [creating, updating, same] = [count('create'), count('update'), count('same')];
  const wrong = all.filter((row) => !isRight(row)).length;
  /** Registered under another name, which becomes one of its own even when nothing else changes. */
  const joins = (row: Judged) => isRight(row) && row.action !== 'create' && (row.answers ?? []).some((entry) => entry.same);
  const bringing = creating + all.filter((row) => joins(row) || (update && row.action === 'update' && isRight(row))).length;
  const fresh = all.filter((row) => row.action === 'create' && isRight(row));
  const unknown = (column: string, known: string[]) => { const had = new Set(known.map((value) => value.toLowerCase())); return [...new Map(fresh.map((row) => row.cells[column] ?? '').filter((value) => value && !had.has(value.toLowerCase())).map((value) => [value.toLowerCase(), value])).values()]; };
  const places = unknown('place', lists.lists.place);

  const check = useMutation({
    mutationFn: async (named?: { row: Judged; name: string }) => {
      const changed = new Map<number, Judged>(named ? [[named.row.line, { ...named.row, cells: { ...named.row.cells, name: named.name }, answers: [...(named.row.answers ?? []), ...(named.row.name ? [{ name: named.row.name, same: true }] : [])] }]] : []);
      for (const fix of fixes) {
        const value = edits[fix.key];
        if (value === undefined) continue;
        for (const { line } of fix.rows) { const row = changed.get(line) ?? all.find((entry) => entry.line === line)!; changed.set(line, { ...row, cells: { ...row.cells, [fix.column]: value.trim() } }); }
      }
      const judged = new Map<number, Judged>();
      for (const request of inRequests([...changed.values()])) for (const row of await api<Judged[]>('POST', '/api/inventory/devices/import/check', { rows: request })) judged.set(row.line, row);
      return judged;
    },
    onSuccess: (judged) => { setRows(all.map((row) => (judged.has(row.line) ? { ...judged.get(row.line)!, ...(row.proposed ? { proposed: true as const } : {}) } : row))); setEdits({}); },
  });
  const leaveOut = (lines: Judged[]) => { const out = new Set(lines.map((row) => row.line)); setRows(all.filter((row) => !out.has(row.line))); };

  const bring = useMutation({
    mutationFn: async () => {
      const wanted = all.filter((row) => joins(row) || (isRight(row) && (row.action === 'create' || (update && row.action === 'update'))));
      const parts: Imported[] = [];
      let failed: unknown = null;
      // Each request is whole by itself: if one is refused, the ones before it are in and can be taken back.
      for (const request of inRequests(wanted)) {
        try { parts.push(await api<Imported>('POST', '/api/inventory/devices/import', { rows: request, update })); } catch (error) { failed = error; break; }
      }
      const taken = new Set(inRequests(wanted).slice(0, parts.length).flat().map((row) => row.line));
      return { parts, taken, failed };
    },
    onSuccess: async ({ parts, taken, failed }) => {
      await queries.invalidateQueries({ queryKey: ['inventory'] });
      if (parts.length) setDone({ text: t(`${K}.import.done`, { created: parts.reduce((sum, part) => sum + part.created, 0), updated: parts.reduce((sum, part) => sum + part.updated, 0) }), parts });
      setRows(all.filter((row) => !taken.has(row.line) && (failed || !isRight(row))));
      if (failed) throw failed;
    },
  });

  const editor = (fix: Fix) => {
    const { column, key } = fix;
    const label = headingOf(column, language, own);
    const name = ONE_BY_ONE.includes(column) ? `${label}: ${fix.rows[0]!.name || t(`${K}.import.line`, { line: fix.rows[0]!.line })}` : fix.said ? `${label}: ${fix.said}` : label;
    const value = edits[key] ?? (column === 'template' || column === 'state' || column === 'category' ? '' : fix.said);
    const set = (next: string) => setEdits((current) => ({ ...current, [key]: next }));
    const shape = own.get(column) ?? SHAPES[column as Datum];
    const options = column === 'template' ? answer.templates.filter((entry) => !entry.archived).map((entry) => entry.name) : own.get(column)?.options.length ? own.get(column)!.options : acceptedWords(column, language, rules);
    if (options.length) return <Select label={name} value={options.includes(value) ? value : ''} onChange={(event) => set(event.target.value)}><option value="">{t(`${K}.import.choose`)}</option>{options.map((option) => <option key={option}>{option}</option>)}</Select>;
    if ((LISTS as readonly string[]).includes(column)) return <Suggest label={name} options={lists.lists[column as ListName]} value={value} onChange={set} />;
    return <Field label={name} type={column === 'boughtOn' || shape?.type === 'date' ? 'date' : 'text'} value={value} onChange={(event) => set(event.target.value)} />;
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">{t(`${K}.import.title`)}</h2>
        <Button variant="secondary" onClick={onBack}>{t(`${K}.back`)}</Button>
      </div>
      {done && <Undo key={done.parts.map((part) => part.undo).join()} done={done} onBack={() => { setDone(null); setRows(null); }} />}
      <Refused error={send.error ?? read.error ?? check.error ?? bring.error} />
      {!rows && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Card title={t(`${K}.import.sheet`)}>
            <p className="text-sm">{t(`${K}.import.sheetHelp`)}</p>
            <div className="flex flex-wrap gap-2">
              <a className={ACTION_SECONDARY} href={`/api/inventory/devices/import/example?language=${language}`}>{t(`${K}.import.example`)}</a>
              <FileButton label={t(send.isPending ? `${K}.import.reading` : `${K}.import.choosing`)} aria-label={t(`${K}.import.choosing`)} accept=".xlsx,.csv" disabled={send.isPending || read.isPending} onFiles={([file]) => { if (file) send.mutate(file); }} />
            </div>
          </Card>
          {permissions.includes('inventory.manage') && !alone && (
            <Card title={t('inventory.sources.locationLogic')}>
              <p className="text-sm">{t(`${K}.import.fromHelp`)}</p>
              <Button variant="secondary" busy={read.isPending} disabled={send.isPending} onClick={() => read.mutate()}>{t(`${K}.import.from`)}</Button>
            </Card>
          )}
        </div>
      )}
      {rows && (
        <>
          <p className="text-lg">{t(`${K}.import.found`, { count: all.length })}{same > 0 && ` ${t(`${K}.import.same`, { count: same })}`}</p>
          {ignored.length > 0 && <Notice tone="info">{t(`${K}.import.ignored`, { columns: ignored.join(', ') })}</Notice>}
          {unsure.length > 0 && (
            <Card title={t(`${K}.twice.importTitle`)}>
              <p className="text-sm">{t(`${K}.twice.importHelp`)}</p>
              <ul className="divide-y divide-slate-200 text-sm dark:divide-slate-800">
                {unsure.slice(0, SHOWN).map((row) => (
                  <li key={row.line} className="grid gap-3 py-3 sm:grid-cols-2">
                    <div><p className="font-semibold break-words">{row.name || t(`${K}.import.line`, { line: row.line })}</p><p className="break-words">{(['template', 'serial', 'tag', 'maker', 'model', 'place'] as const).filter((column) => row.cells[column]).map((column) => `${headingOf(column, language, own)}: ${row.cells[column]}`).join(' · ')}</p></div>
                    <div className="space-y-3">
                      {unanswered(row).map((other) => <div key={other.key} className="space-y-2"><AlikeLine alike={other} /><Button variant="secondary" aria-label={`${row.name}: ${t(`${K}.twice.rowSame`, { name: other.name })}`} disabled={check.isPending} onClick={() => check.mutate({ row, name: other.name })}>{t(`${K}.twice.rowSame`, { name: other.name })}</Button></div>)}
                      <Button variant="secondary" aria-label={`${row.name}: ${t(`${K}.twice.rowOther`)}`} disabled={check.isPending} onClick={() => different([row])}>{t(`${K}.twice.rowOther`)}</Button>
                    </div>
                  </li>
                ))}
              </ul>
              {unsure.length > SHOWN && <p className="text-sm">{t(`${K}.import.moreFixes`, { count: unsure.length - SHOWN })}</p>}
              {unsure.length > 1 && <Button variant="secondary" disabled={check.isPending} onClick={() => different(unsure)}>{t(`${K}.twice.allDifferent`)}</Button>}
            </Card>
          )}
          {fixes.length > 0 && (
            <Card title={t(`${K}.import.fix`)}>
              <p className="text-sm">{t(`${K}.import.fixHelp`)}</p>
              <ul className="divide-y divide-slate-200 dark:divide-slate-800">
                {fixes.slice(0, SHOWN).map((fix) => (
                  <li key={fix.key} className="grid items-end gap-3 py-3 sm:grid-cols-[minmax(0,1fr)_auto]">
                    <div>
                      {editor(fix)}
                      <p className="pt-1 text-sm opacity-80">{t(`${K}.import.wrong.${fix.why}`)} {fix.rows.length > 1 && t(`${K}.import.inMany`, { count: fix.rows.length })}</p>
                    </div>
                    <Button variant="secondary" aria-label={`${t(`${K}.import.leaveOut`)}: ${ONE_BY_ONE.includes(fix.column) ? fix.rows[0]!.name || fix.rows[0]!.line : fix.said || headingOf(fix.column, language, own)}`} onClick={() => leaveOut(fix.rows)}>{t(`${K}.import.leaveOut`)}</Button>
                  </li>
                ))}
              </ul>
              {fixes.length > SHOWN && <p className="text-sm">{t(`${K}.import.moreFixes`, { count: fixes.length - SHOWN })}</p>}
              <Button variant="secondary" busy={check.isPending} disabled={!Object.values(edits).some((value) => value.trim())} onClick={() => check.mutate(undefined)}>{t(`${K}.import.check`)}</Button>
            </Card>
          )}
          {all.some((row) => row.proposed) && (
            <details>
              <summary className="cursor-pointer">{t(`${K}.import.proposed`, { count: all.filter((row) => row.proposed).length })}</summary>
              <p className="pt-2 text-sm break-words">{all.filter((row) => row.proposed).slice(0, 200).map((row) => row.name).join(', ')}</p>
            </details>
          )}
          {places.length > 0 && <p className="text-sm">{t(`${K}.import.places`, { places: places.slice(0, 20).join(', '), count: places.length })}</p>}
          {updating > 0 && <Check label={t(`${K}.import.update`, { count: updating })} checked={update} onChange={setUpdate} />}
          {fresh.length > 0 && (
            <details>
              <summary className="cursor-pointer">{t(`${K}.import.see`, { count: fresh.length })}</summary>
              <ul className="columns-1 pt-2 text-sm sm:columns-2">{fresh.slice(0, 200).map((row) => <li key={row.line} className="break-words">{row.name} · {row.cells.template} · {row.cells.place}</li>)}</ul>
            </details>
          )}
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              <Button busy={bring.isPending} disabled={!bringing || check.isPending} onClick={() => bring.mutate()}>{t(`${K}.import.bring`, { count: bringing })}</Button>
              <Button variant="secondary" disabled={bring.isPending} onClick={() => { setRows(null); setDone(null); }}>{t(`${K}.import.other`)}</Button>
            </div>
            {wrong > 0 && <p className="text-sm">{t(`${K}.import.staysOut`, { count: wrong })}</p>}
          </div>
        </>
      )}
    </div>
  );
}
