import { api, Button, Card, ChoiceTile, Confirm, Field, Icon, Select, Notice, Split, TextArea, useSettled, useToast } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type ClipboardEvent, type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { addressesIn, isColumn, LISTS, type ListName, namesIn, personOf, personText, SHAPES, tagsAfter, unwritten } from '../known.js';
import { proofOf } from '../papers.js';
import { numberOf } from '../duplicates.js';
import { ABOUT, type Alike, CATEGORIES, type DeviceDetail, type Look, type Person, type Side } from '../register.js';
import { hoursOf, isCritical, isTime, type Support, targetOf } from '../recovery.js';
import { FIRST_STATE } from '../states.js';
import { type Datum, type TemplatesAnswer, type TemplateView } from '../templates.js';
import { warrantyEnds } from '../warranty.js';
import { AlikeLine } from './duplicates.js';
import { DependsField } from './recovery.js';
import { Refused, Suggest, useData, useLists, useStates } from './register-common.js';
import { ProofField } from './register-papers.js';

const K = 'inventory.register';
/** The kinds offered first while no device says which are the usual ones. */
const USUAL = ['Laptop', 'Desktop', 'Server', 'POS Windows', 'Monitor'];
const FIRST = 5;
/** Asked beside the name of each device; the rest of its data is one press away. */
const FRONT = ['tag', 'person', 'place', 'state'];
/** Taken from the device above until one of its own is written. */
type Taken = 'place' | 'state' | 'link';
type Hand = Record<string, string>;
/** `depends` is there once somebody has said. */
interface Line { name: string; hand: Hand; depends?: Support[] | null; /** Whether each device it looks like is this one. */ answers?: { name: string; same: boolean }[] }

const handOf = ({ device }: DeviceDetail): Hand => ({
  ...device.values, tag: device.tag, serial: device.serial, maker: device.maker, model: device.model, owner: device.owner, category: device.category, person: device.person ? personText(device.person) : '', ip: device.ips.join(', '),
  boughtOn: device.boughtOn ?? '', warranty: String(device.warrantyYears ?? ''), notice: String(device.noticeDays ?? ''), note: device.note, place: device.place, state: device.state,
});

/** Nobody, one already known, or a new one. */
const personFrom = (text: string, people: Person[]) => {
  if (!text.trim()) return null;
  const known = people.find((person) => personText(person).toLowerCase() === text.trim().toLowerCase());
  return known ? { id: known.id } : personOf(text);
};

/** Adds devices, one or many of the same kind, or edits one. The same form, so that what is learnt once serves for both. */
export function DeviceForm({ answer, detail, sees, onBack }: { answer: TemplatesAnswer; detail: DeviceDetail | null; sees: boolean; onBack: (id?: string) => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const queries = useQueryClient();
  const { own, label, day } = useData(answer);
  const lists = useLists();
  const { rules, options: stateOptions, word: stateWord } = useStates();
  const free = useMutation({ mutationFn: ({ id, version }: { id: string; version: number }) => api('POST', '/api/inventory/devices/trash/tag', { id, version }), onSettled: () => queries.invalidateQueries({ queryKey: ['inventory'] }) });
  const usable = answer.templates.filter((template) => !template.archived || template.id === detail?.device.template);
  const rank = (template: TemplateView) => { const at = USUAL.indexOf(template.name); return at < 0 ? USUAL.length : at; };
  const [ordered] = useState(() => [...usable].sort((a, b) => b.inUse - a.inUse || rank(a) - rank(b) || a.name.localeCompare(b.name)).map((template) => template.id));
  const [chosen, setChosen] = useState(detail?.device.template ?? ordered[0] ?? '');
  const template = usable.find((entry) => entry.id === chosen);
  const [lines, setLines] = useState<Line[]>(detail ? [{ name: detail.device.name, hand: handOf(detail), depends: detail.dependsOn }] : []);
  const [shared, setShared] = useState<Hand>({});
  const [typed, setTyped] = useState('');
  const [more, setMore] = useState(false);
  const [find, setFind] = useState('');
  const [touched, setTouched] = useState(false);

  const asked = lines.map((line) => ({ name: line.name, serial: (line.hand.serial ?? '').trim(), tag: (line.hand.tag ?? '').trim() }));
  const looked = useSettled(asked);
  const look = useQuery({
    queryKey: ['inventory', 'look', chosen, looked], enabled: !detail && looked.length > 0 && chosen !== '', placeholderData: (previous) => previous,
    queryFn: () => api<Look[]>('POST', '/api/inventory/devices/look', { template: chosen, devices: looked }),
  });
  /** What was asked is not what is written yet. */
  const looking = !detail && lines.length > 0 && !look.isError && (look.isFetching || JSON.stringify(asked) !== JSON.stringify(looked));
  const seen = (name: string) => look.data?.find((entry) => entry.name === name);

  const personal = (field: string) => field === 'person' || (own.get(field)?.personal ?? false);
  const carried = (template?.fields ?? []).filter((entry) => sees || !personal(entry.field));
  const once = detail ? [] : carried.filter((entry) => entry.from === 'once').map((entry) => entry.field);
  const each = carried.filter((entry) => !once.includes(entry.field)).map((entry) => entry.field);

  const above = (at: number, field: Taken): string => {
    for (let index = at; index >= 0; index -= 1) { const value = lines[index]!.hand[field]; if (value !== undefined) return value; }
    return field === 'state' ? FIRST_STATE : '';
  };
  const written = (at: number, field: string): string => (once.includes(field) ? shared[field] ?? '' : field === 'place' || field === 'state' || field === 'link' ? above(at, field) : lines[at]!.hand[field] ?? '');
  /** Until somebody writes how soon it has to be back, what its category usually asks. */
  const valueOf = (at: number, field: string): string => (!isTime(field) ? written(at, field) : !isCritical(written(at, 'category')) ? '' : (once.includes(field) ? shared : lines[at]!.hand)[field] ?? targetOf(lists.targets, written(at, 'category'), field));
  /** Times that were only the usual ones of a category do not follow the device to another. */
  const withoutUsual = (hand: Hand): Hand => Object.fromEntries(Object.entries(hand).filter(([field, value]) => !isTime(field) || value !== targetOf(lists.targets, hand.category ?? '', field)));
  const write = (at: number, field: string, value: string) => { setTouched(true); save.reset(); setLines((list) => list.map((line, index) => (index === at ? { ...line, hand: { ...(field === 'category' ? withoutUsual(line.hand) : line.hand), [field]: value } } : line))); };
  const setDepends = (at: number, depends: Support[] | null) => { setTouched(true); save.reset(); setLines((list) => list.map((line, index) => (index === at ? { ...line, depends } : line))); };
  const writeShared = (field: string, value: string) => { setTouched(true); save.reset(); setShared((all) => ({ ...all, [field]: value })); };
  /** The next one inherits what it was showing. */
  const drop = (at: number) => { save.reset(); setLines((list) => list.map((line, index) => (index === at + 1 ? { ...line, hand: { place: above(at + 1, 'place'), state: above(at + 1, 'state'), link: above(at + 1, 'link'), ...line.hand } } : line)).filter((_, index) => index !== at)); };
  const addNames = (text: string) => { save.reset(); setLines((list) => [...list, ...namesIn(text).filter((name) => !list.some((line) => line.name.toLowerCase() === name.toLowerCase())).map((name) => ({ name, hand: {} }))]); setTyped(''); };
  const onPaste = (event: ClipboardEvent) => { const text = event.clipboardData.getData('text'); if (/[\r\n\t]/.test(text.trim())) { event.preventDefault(); addNames(`${typed} ${text}`.trimStart()); } };

  /** The ones it may be that nobody has answered about. */
  /** In service with the name of one that is in service. One that nobody uses may share it. */
  const taken = (at: number): string => (rules.frees(valueOf(at, 'state')) ? '' : seen(lines[at]!.name)?.taken ?? '');
  const unanswered = (line: Line): Alike[] => (detail ? [] : seen(line.name)?.alike ?? []).filter((other) => !line.answers?.some((entry) => entry.name === other.name));
  const settle = (at: number, name: string, same: boolean) => { save.reset(); setLines((list) => list.map((line, index) => (index === at ? { ...line, answers: [...(line.answers ?? []), { name, same }] } : line))); };
  /** What is known of it that nobody has written and no system will fill in. */
  const missingOf = (at: number, about: Side['about']) => ABOUT.filter((field) => field !== 'place' && about[field] && (each.includes(field) || (once.includes(field) && lines.length === 1)) && !written(at, field) && !seen(lines[at]!.name)?.given[field]);
  const take = (at: number, about: Side['about'], name = lines[at]!.name) => {
    save.reset();
    const fields = missingOf(at, about);
    const taken = (from: string[]) => Object.fromEntries(fields.filter((field) => from.includes(field)).map((field) => [field, about[field]]));
    setShared((all) => ({ ...all, ...taken(once) }));
    setLines((list) => (list.some((line, index) => index !== at && line.name.toLowerCase() === name.toLowerCase()) ? list.filter((_, index) => index !== at) : list.map((line, index) => (index === at ? { ...line, name, hand: { ...line.hand, ...taken(each) } } : line))));
  };

  /** The data without which this one is not saved. One registered before a datum was required is not held back by it. */
  const required = (at: number): string[] => (template ? unwritten(template, Object.fromEntries(template.fields.map(({ field }) => [field, valueOf(at, field).trim()])), { frees: rules.frees(valueOf(at, 'state')), shows: (field) => sees || !personal(field) }) : []);
  const [already] = useState(() => new Set(detail ? required(0) : []));

  /** What still has to be written before saving, in words. */
  const lack = ((): string => {
    if (!lines.length) return t(`${K}.lack.names`);
    // First which device each one is: there is no use in filling in one that is already here.
    for (const [at, line] of lines.entries()) {
      if (taken(at)) return t(`${K}.lack.taken`, { name: line.name });
      if (unanswered(line).length) return t(`${K}.twice.lack`, { name: line.name });
      if (seen(line.name)?.tagOf) return t(`${K}.lack.tagInTrash`, { name: line.name });
    }
    // What the template requires is the one rule; what only a standard asks for shows later among what the device needs.
    const always = (field: string) => field === 'place' || field === 'category' || (field !== 'person' && !isTime(field) && template?.fields.some((entry) => entry.field === field && entry.required));
    for (const field of once) if (always(field) && !(shared[field] ?? '').trim()) return t(`${K}.lack.shared`, { field: label(field) });
    for (const [at, line] of lines.entries()) {
      if (!line.name.trim()) return t(`${K}.lack.name`);
      for (const field of ['place', 'category']) if (!valueOf(at, field).trim()) return t(`${K}.lack.one`, { field: label(field), name: line.name });
      const wanted = required(at).find((field) => !(already.has(field) && chosen === detail?.device.template));
      if (wanted) return t(`${K}.lack.one`, { field: label(wanted), name: line.name });
      if (addressesIn(valueOf(at, 'ip')).wrong.length) return t(`${K}.lack.address`, { name: line.name });
      const proof = valueOf(at, 'link');
      if (rules.asksDocument(valueOf(at, 'state')) && (!detail || detail.device.state !== valueOf(at, 'state') || proof) && !proofOf(proof)) return t(`${K}.lack.disposal`, { name: line.name });
      if (valueOf(at, 'boughtOn') > new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)) return t('inventory.errors.bought_in_future');
    }
    return '';
  })();

  const deviceOf = (at: number) => {
    const get = (field: string) => valueOf(at, field).trim();
    const before = detail?.device;
    const boughtOn = get('boughtOn') || null;
    const years = boughtOn && Number(get('warranty')) ? Number(get('warranty')) : null;
    const values = Object.fromEntries([...each, ...once].filter((field) => !isColumn(field) && (get(field) !== (before?.values[field] ?? ''))).map((field) => [field, get(field)]));
    return {
      name: lines[at]!.name.trim(), template: chosen, tag: get('tag'), serial: get('serial'), maker: get('maker'), model: get('model'), state: get('state'), place: get('place'), owner: get('owner'), category: get('category'),
      ...(template?.tools.includes('depends') && lines[at]!.depends !== undefined ? { dependsOn: lines[at]!.depends?.map((other) => other.id) ?? null } : {}),
      boughtOn, warrantyYears: years, noticeDays: years && Number(get('notice')) ? Number(get('notice')) : null, ips: addressesIn(get('ip')).ips, note: get('note'), values,
      ...(sees && (each.includes('person') || once.includes('person')) ? { person: personFrom(get('person'), lists.people) } : {}),
    };
  };
  const save = useMutation({
    mutationFn: async (): Promise<string[]> => {
      const all = lines.map((_, at) => deviceOf(at));
      const proof = (at: number) => (rules.asksDocument(valueOf(at, 'state')) ? proofOf(valueOf(at, 'link')) : null);
      if (!detail) return (await api<{ ids: string[] }>('POST', '/api/inventory/devices', { devices: all.map((device, at) => ({ ...device, ...proof(at), ...(lines[at]!.answers ? { answers: lines[at]!.answers } : {}) })) })).ids;
      await api('PUT', `/api/inventory/devices/${detail.device.id}`, { version: detail.device.version, device: all[0], ...proof(0) });
      return [detail.device.id];
    },
    onSuccess: async (ids) => {
      await queries.invalidateQueries({ queryKey: ['inventory'] });
      toast('success', detail ? t('inventory.saved') : t(`${K}.added`, { count: ids.length }));
      onBack(ids.length === 1 ? ids[0] : undefined);
    },
  });

  const marked = new Set((template?.fields ?? []).filter((entry) => entry.required || isTime(entry.field)).map((entry) => entry.field));
  const control = (field: string, value: string, set: (value: string) => void, options: { placeholder?: string } = {}) => {
    const shape = own.get(field) ?? SHAPES[field as Datum];
    const name = label(field);
    const need = field === 'place' || field === 'category' || marked.has(field);
    if (field === 'state') return <Select label={name} value={value} onChange={(event) => set(event.target.value)}>{stateOptions(detail?.device.state)}</Select>;
    if (field === 'category') return <Select label={name} required value={value} onChange={(event) => set(event.target.value)}><option value="" disabled>{t('inventory.templates.choose')}</option>{CATEGORIES.map((category) => <option key={category} value={category}>{t(`${K}.categories.${category}`)}</option>)}</Select>;
    if (field === 'warranty') return <Select label={name} required={need} value={value} onChange={(event) => set(event.target.value)}><option value="">{t(`${K}.noWarranty`)}</option>{[...new Set([1, 2, 3, 4, 5, Number(value) || 1])].sort((a, b) => a - b).map((years) => <option key={years} value={years}>{t(`${K}.years`, { count: years })}</option>)}</Select>;
    if (field === 'boughtOn') return <Field label={name} type="date" min="1980-01-01" required={need} value={value} onChange={(event) => set(event.target.value)} />;
    if (field === 'person') return <Suggest label={name} options={lists.people.map(personText)} required={need} placeholder={options.placeholder} value={value} onChange={set} />;
    if (field === 'ip') return <Field label={name} hint={template?.tools.includes('ips') ? t(`${K}.several`) : undefined} required={need} autoComplete="off" value={value} onChange={(event) => set(event.target.value)} />;
    if ((LISTS as readonly string[]).includes(field)) return <Suggest label={name} options={lists.lists[field as ListName]} required={need} value={value} onChange={set} hint={field === 'place' ? t(`${K}.placeHint`) : undefined} />;
    if (shape?.type === 'choice') return <Select label={name} required={need} value={value} onChange={(event) => set(event.target.value)}><option value="">{t(`${K}.nothing`)}</option>{shape.options.map((option) => <option key={option} value={option}>{own.has(field) ? option : t(`${K}.choices.${field}.${option}`)}</option>)}</Select>;
    return <Field label={name} type={shape?.type === 'date' ? 'date' : 'text'} inputMode={shape?.type === 'number' ? 'decimal' : undefined} required={need} autoComplete="off" maxLength={200} value={value} onChange={(event) => set(event.target.value)} />;
  };
  /** The days of notice follow the warranty, and its end is worked out, never typed. */
  const warranty = (get: (field: string) => string, set: (field: string, value: string) => void) => {
    const ends = warrantyEnds(get('boughtOn') || null, Number(get('warranty')) || null);
    if (!Number(get('warranty'))) return null;
    return ends
      ? <><Select label={t(`${K}.notice`)} value={get('notice')} onChange={(event) => set('notice', event.target.value)}><option value="">{t(`${K}.noNotice`)}</option>{[30, 60, 90].map((days) => <option key={days} value={days}>{t(`${K}.days`, { count: days })}</option>)}</Select><p className="self-end text-sm">{t(`${K}.ends`, { date: day(ends) })}</p></>
      : <p className="self-end text-sm">{t(`${K}.needsPurchase`)}</p>;
  };

  const tile = (id: string) => {
    const entry = usable.find((one) => one.id === id)!;
    return <ChoiceTile key={id} icon={entry.icon} pressed={id === chosen} onClick={() => { setChosen(id); setMore(false); setFind(''); setShared((all) => ({ ...all, use: '', maker: '', model: '' })); }}>{entry.name}</ChoiceTile>;
  };
  const front = [...new Set([...ordered.slice(0, FIRST), chosen])].filter((id) => usable.some((entry) => entry.id === id));
  const others = ordered.filter((id) => { const name = usable.find((entry) => entry.id === id)!.name.toLowerCase(); return find.trim() ? name.includes(find.trim().toLowerCase()) : !front.includes(id); });
  const tags = lines.length > 1 && each.includes('tag') && lines.slice(1).some((line) => !line.hand.tag) ? tagsAfter(lines[0]!.hand.tag ?? '', lines.length - 1) : null;
  const busy = save.isPending;
  const back = t(`${K}.back`);
  const aside = lines.length > 0 && once.length > 0;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold break-words">{detail ? t(`${K}.editing`, { name: detail.device.name }) : t(`${K}.add`)}</h2>
        {touched || (!detail && lines.length > 0) ? <Confirm trigger={back} title={t('inventory.templates.leave')} confirm={t('inventory.templates.leaveNow')} cancel={t('inventory.cancel')} onConfirm={() => onBack()} /> : <Button variant="secondary" onClick={() => onBack()}>{back}</Button>}
      </div>
      <fieldset disabled={busy} className="min-w-0"><Split name="inventory.register-form" open={aside}>
        <div className="min-w-0 space-y-4">
        {detail ? (
          <div className="max-w-sm"><Select label={t('inventory.kind')} value={chosen} onChange={(event) => { setTouched(true); setChosen(event.target.value); }}>{usable.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}</Select></div>
        ) : (
          <section aria-label={t(`${K}.what`)} className="space-y-3">
            <h3 className="font-semibold">{t(`${K}.what`)}</h3>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">{front.map(tile)}</div>
            {ordered.length > front.length && <Button variant="secondary" aria-expanded={more} onClick={() => setMore(!more)}>{t(`${K}.moreKinds`, { count: ordered.length - front.length })}</Button>}
            {more && <div className="space-y-3"><div className="max-w-sm"><Field label={t(`${K}.findKind`)} type="search" value={find} onChange={(event) => setFind(event.target.value)} /></div><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">{others.map(tile)}</div>{!others.length && <p>{t('inventory.templates.none')}</p>}</div>}
          </section>
        )}
        {!detail && (
          <form className="flex flex-wrap items-end gap-3" onSubmit={(event: FormEvent) => { event.preventDefault(); if (typed.trim()) addNames(typed); }}>
            <div className="min-w-60 flex-1"><Field label={t(`${K}.names`)} hint={t(`${K}.namesHint`)} autoComplete="off" value={typed} onPaste={onPaste} onChange={(event) => setTyped(event.target.value)} /></div>
            <Button type="submit" variant="secondary" className="mb-5" disabled={!typed.trim()}>{t(`${K}.put`)}</Button>
          </form>
        )}
        {lines.map((line, at) => {
          const given = detail ? detail.given : seen(line.name)?.given ?? {};
          // What cannot be left for later is in sight, and so is the category of what has to say how soon it is back.
          const critical = isCritical(valueOf(at, 'category'));
          const timed = template?.fields.some((entry) => isTime(entry.field)) ?? false;
          const front = [...FRONT.filter((field) => each.includes(field)), ...each.filter((field) => !FRONT.includes(field) && field !== 'warranty' && field !== 'boughtOn' && (isTime(field) ? critical : marked.has(field) || (timed && field === 'category')))];
          const rest = each.filter((field) => !front.includes(field) && field !== 'notice' && !isTime(field));
          const depends = template?.tools.includes('depends') && (critical || Boolean(line.depends));
          const missing = seen(line.name)?.missing ?? [];
          const about = taken(at) ? undefined : seen(line.name);
          const { namesake, tagOf } = seen(line.name) ?? {};
          const fields = about ? missingOf(at, about.says) : [];
          const theirs = about?.says.serial ?? '';
          const differs = numberOf(theirs) !== '' && numberOf(line.hand.serial ?? '') !== '' && numberOf(theirs) !== numberOf(line.hand.serial ?? '');
          const set = (field: string) => (value: string) => write(at, field, value);
          const state = valueOf(at, 'state');
          const extra = (
            <div className="grid gap-4 pt-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {rest.filter((field) => field !== 'warranty' && field !== 'boughtOn').map((field) => (given[field] && !line.hand[field]
                ? <div key={field} className="text-sm"><p className="font-medium">{label(field)}</p><p className="py-2 break-words">{given[field].value} <span className="opacity-80">· {t(`inventory.sources.${given[field].system}`)}</span></p></div>
                : <div key={field}>{control(field, valueOf(at, field), set(field))}</div>))}
              {!rest.includes('ip') && !once.includes('ip') && template?.tools.includes('ips') && <div>{control('ip', valueOf(at, 'ip'), set('ip'))}</div>}
              {rest.includes('boughtOn') && <div>{control('boughtOn', valueOf(at, 'boughtOn'), set('boughtOn'))}</div>}
              {rest.includes('warranty') && <><div>{control('warranty', valueOf(at, 'warranty'), set('warranty'))}</div>{warranty((field) => valueOf(at, field), (field, value) => write(at, field, value))}</>}
              {template?.tools.includes('note') && <div className="sm:col-span-2 lg:col-span-3 2xl:col-span-4"><TextArea label={t(`${K}.fields.note`)} rows={2} maxLength={5000} value={line.hand.note ?? ''} onChange={(event) => write(at, 'note', event.target.value)} /></div>}
            </div>
          );
          return (
            <section key={detail ? detail.device.id : line.name} aria-label={line.name} className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              {detail
                ? <div className="max-w-xl"><Field label={t('inventory.name')} maxLength={200} required autoComplete="off" value={line.name} onChange={(event) => { setTouched(true); setLines([{ ...line, name: event.target.value }]); }} /></div>
                : (
                  <div className="flex items-start gap-3">
                    {template && <Icon name={template.icon} className="h-6 w-6" />}
                    <div className="min-w-0 flex-1">
                      <h3 className="font-semibold break-words">{line.name}</h3>
                      {!!about?.sources.length && <p className="text-sm">{t(`${K}.twice.knownBy`, { systems: about.sources.map((source) => t(`inventory.sources.${source}`)).join(', ') })}</p>}
                      {seen(line.name) && !!template?.systems.length && <p className="text-sm opacity-80">{!seen(line.name)!.sources.length ? t(`${K}.notSeen`) : missing.length ? t(`${K}.missing`, { systems: missing.map((column) => t(`inventory.columns.${column}`)).join(', ') }) : t(`${K}.allSeen`)}</p>}
                      {taken(at) && <p role="alert" className="text-sm text-red-800 dark:text-red-200">{t(`${K}.taken`)} {taken(at).toLowerCase() !== line.name.toLowerCase() && taken(at)}</p>}
                    </div>
                    <button type="button" aria-label={t(`${K}.takeOut`, { name: line.name })} onClick={() => drop(at)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"><Icon name="cross" /></button>
                  </div>
                )}
              {namesake && <Notice tone="info">{t(`${K}.namesake`, { name: line.name, state: stateWord(namesake.state) })} <button type="button" className="underline" onClick={() => onBack(namesake.id)}>{t('inventory.openHere')}</button></Notice>}
              {tagOf && (
                <Notice tone="error">
                  <p>{t(`${K}.tagOf`, { tag: line.hand.tag, name: tagOf.name })}</p>
                  <Button variant="secondary" className="mt-2" busy={free.isPending} onClick={() => free.mutate(tagOf)}>{t(`${K}.tagHere`)}</Button>
                </Notice>
              )}
              {fields.length > 0 && <Button variant="secondary" onClick={() => take(at, about!.says)}>{t(`${K}.twice.take`, { fields: fields.map(label).join(', ') })}</Button>}
              {differs && <Notice tone="info">{t(`${K}.twice.serialDiffers`, { name: line.name, serial: theirs })}</Notice>}
              {unanswered(line).map((other) => (
                <section key={other.key} aria-label={`${t(`${K}.twice.is`)} ${other.name}`} className="space-y-3 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
                  <h4 className="font-semibold">{t(`${K}.twice.is`)}</h4>
                  <AlikeLine alike={other} />
                  {other.id && <p>{t(`${K}.twice.isHere`)}</p>}
                  <div className="flex flex-wrap gap-2 text-slate-900 dark:text-slate-100">
                    {other.id
                      ? <Button variant="secondary" onClick={() => { if (lines.length === 1) onBack(other.id!); else drop(at); }}>{t(`${K}.twice.isNamed`, { name: other.name })}</Button>
                      : <><Button variant="secondary" onClick={() => take(at, other.about, other.name)}>{t(`${K}.twice.isNamed`, { name: other.name })}</Button><Button variant="secondary" onClick={() => { take(at, other.about); settle(at, other.name, true); }}>{t(`${K}.twice.isRenamed`, { name: line.name })}</Button></>}
                    <Button variant="secondary" onClick={() => settle(at, other.name, false)}>{t(`${K}.twice.isNot`)}</Button>
                  </div>
                </section>
              ))}
              <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
                {front.map((field) => <div key={field}>{control(field, valueOf(at, field), set(field), field === 'person' ? { placeholder: given.person?.value } : {})}</div>)}
              </div>
              {depends && <DependsField self={detail?.device.id} value={line.depends ?? null} onChange={(next) => setDepends(at, next)} own={{ rto: hoursOf(valueOf(at, 'rto')), rpo: hoursOf(valueOf(at, 'rpo')) }} />}
              {rules.frees(state) && (valueOf(at, 'person') || detail?.partOf || detail?.parts.length) && <p className="text-sm">{t(`${K}.frees`)}</p>}
              {rules.asksDocument(state) && <ProofField required={detail?.device.state !== state} value={valueOf(at, 'link')} onChange={(value) => write(at, 'link', value)} />}
              {detail ? extra : <details><summary className="cursor-pointer py-2 text-sm font-medium">{t(`${K}.moreData`)}</summary>{extra}</details>}
            </section>
          );
        })}
        {tags && <Button variant="secondary" onClick={() => setLines((list) => list.map((line, at) => (at && !line.hand.tag ? { ...line, hand: { ...line.hand, tag: tags[at - 1]! } } : line)))}>{t(`${K}.follow`)}</Button>}
        </div>
        {aside && (
          <Card title={t(lines.length === 1 ? `${K}.sharedOne` : `${K}.shared`)}>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-2">
              {once.filter((field) => field !== 'warranty' && (!isTime(field) || lines.some((_line, at) => isCritical(valueOf(at, 'category'))))).map((field) => <div key={field}>{control(field, shared[field] ?? '', (value) => writeShared(field, value))}</div>)}
              {once.includes('warranty') && <><div>{control('warranty', shared.warranty ?? '', (value) => writeShared('warranty', value))}</div>{warranty((field) => shared[field] ?? '', writeShared)}</>}
            </div>
          </Card>
        )}
      </Split></fieldset>
      <Refused error={save.error ?? look.error ?? free.error} />
      <div className="sticky bottom-0 z-10 flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <Button busy={busy} disabled={lack !== '' || looking || (detail !== null && !touched)} onClick={() => save.mutate()}>{detail ? t('inventory.save') : t(`${K}.addCount`, { count: lines.length })}</Button>
        {lack && lines.length > 0 && <p className="text-sm">{lack}</p>}
      </div>
    </div>
  );
}
