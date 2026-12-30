import { api, Badge, Button, Card, Confirm, EmptyState, Field, Icon, Page, Select, SidePanel, useToast, WITH_PANEL } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { isTime } from '../recovery.js';
import {
  ALWAYS, DATA, DATA_NAMES, type Definition, type DeviceIcon, FIELD_TYPES, type FieldInput, giversOf, ICON_NAMES, isComputer, NORM_DATA, NORMS, ONE_EACH, type OwnField, type Part, partsChanged,
  suggestIcon, type System, SYSTEMS, TEMPLATE_KINDS, type TemplatesAnswer, type TemplateView, TOOLS,
} from '../templates.js';
import { Check, Problem, Tabs, when } from './common.js';

const K = 'inventory.templates';
type Carried = Definition['fields'][number];

/** Asks the server for something and brings the templates again. */
function useSend<Input, Output>(send: (input: Input) => Promise<Output>, done: (output: Output, input: Input) => void) {
  const queries = useQueryClient();
  return useMutation({ mutationFn: send, onSuccess: async (output, input) => { await queries.invalidateQueries({ queryKey: ['inventory'] }); done(output, input); } });
}

/** The words of one part of a template, for who has to approve a change of it. */
function useWords(own: OwnField[]) {
  const { t } = useTranslation();
  const label = (field: string) => (field in DATA ? t(`${K}.data.${field}`) : own.find((entry) => entry.id === field)?.name ?? '');
  const giver = (from: Carried['from'] | undefined) => (!from ? t(`${K}.nothing`) : from === 'each' || from === 'once' ? t(`${K}.from.${from}`) : t(`inventory.sources.${from}`));
  const list = (words: string[]) => words.join(', ') || t(`${K}.nothing`);
  const yes = (value: boolean) => t(value ? `${K}.yes` : `${K}.no`);
  const say: Record<Exclude<Part, 'fields'>, (of: Definition) => string> = {
    name: (of) => of.name, icon: (of) => t(`${K}.icons.${of.icon}`), kind: (of) => t(`inventory.kinds.${of.kind}`), inReport: (of) => yes(of.inReport), mdrEither: (of) => yes(of.mdrEither), whenKnown: (of) => yes(of.whenKnown),
    systems: (of) => list(of.systems.map((system) => t(`inventory.sources.${system}`))),
    otherSystems: (of) => (of.otherSystems ? list(of.otherSystems.map((system) => t(`inventory.sources.${system}`))) : t(`${K}.same`)),
    tools: (of) => list(of.tools.map((tool) => t(`${K}.tools.${tool}`))), norms: (of) => list(of.norms.map((norm) => t(`${K}.norms.${norm}`))),
  };
  const told = (entry: Carried | undefined) => (entry?.required ? `${giver(entry.from)}, ${t(`${K}.required`).toLowerCase()}` : giver(entry?.from));
  const differences = (before: Definition, after: Definition): { what: string; from: string; to: string }[] => partsChanged(before, after).flatMap((part) => {
    if (part !== 'fields') return [{ what: t(`${K}.parts.${part}`), from: say[part](before), to: say[part](after) }];
    const was = new Map(before.fields.map((entry) => [entry.field, entry]));
    const will = new Map(after.fields.map((entry) => [entry.field, entry]));
    return [...new Set([...was.keys(), ...will.keys()])].map((field) => ({ what: label(field), from: told(was.get(field)), to: told(will.get(field)) })).filter((line) => line.from !== line.to);
  });
  return { label, giver, differences };
}

function IconPicker({ value, onPick }: { value: DeviceIcon; onPick: (icon: DeviceIcon) => void }) {
  const { t } = useTranslation();
  return (
    <div role="group" aria-label={t(`${K}.icon`)} className="flex flex-wrap gap-1">
      {ICON_NAMES.map((icon) => (
        <button
          key={icon} type="button" aria-pressed={icon === value} aria-label={t(`${K}.icons.${icon}`)} title={t(`${K}.icons.${icon}`)} onClick={() => onPick(icon)}
          className={`flex h-11 w-11 items-center justify-center rounded-md border ${icon === value ? 'border-blue-700 bg-blue-100 text-blue-900 dark:bg-blue-950 dark:text-blue-100' : 'border-transparent hover:bg-slate-100 dark:hover:bg-slate-800'}`}
        >
          <Icon name={icon} className="h-6 w-6" />
        </button>
      ))}
    </div>
  );
}

/** A name and a picture; the picture follows the name until the person chooses one. */
function NewTemplate({ onClose, onCreated }: { onClose: () => void; onCreated: (id: string) => void }) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [picked, setPicked] = useState<DeviceIcon | null>(null);
  const icon = picked ?? suggestIcon(name);
  const create = useSend(() => api<{ id: string }>('POST', '/api/inventory/templates', { name, icon }), ({ id }) => onCreated(id));
  return (
    <SidePanel label={t(`${K}.new`)} icon={icon} title={t(`${K}.new`)} close={t('inventory.close')} onClose={onClose}>
      <form className="space-y-4" onSubmit={(event: FormEvent) => { event.preventDefault(); create.mutate(undefined); }}>
        <Field label={t(`${K}.name`)} hint={t(`${K}.nameHint`)} required maxLength={100} autoComplete="off" value={name} onChange={(event) => setName(event.target.value)} />
        <IconPicker value={icon} onPick={setPicked} />
        <Problem error={create.error} />
        <Button type="submit" busy={create.isPending} disabled={!name.trim()}>{t(`${K}.create`)}</Button>
      </form>
    </SidePanel>
  );
}

/** A datum the company makes for itself; once made, any template can carry it. */
function NewField({ onMade, onClose }: { onMade: (id: string) => void; onClose: () => void }) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [type, setType] = useState<FieldInput['type']>('text');
  const [options, setOptions] = useState('');
  const [personal, setPersonal] = useState(false);
  const create = useSend(() => api<{ id: string }>('POST', '/api/inventory/templates/fields', { name, type, personal, options: type === 'choice' ? options.split(',').map((option) => option.trim()).filter(Boolean) : [] }), ({ id }) => onMade(id));
  return (
    <div className="space-y-3 rounded-lg bg-slate-100 p-4 dark:bg-slate-800">
      <Field label={t(`${K}.fieldName`)} maxLength={100} autoComplete="off" value={name} onChange={(event) => setName(event.target.value)} />
      <Select label={t(`${K}.fieldType`)} value={type} onChange={(event) => setType(event.target.value as FieldInput['type'])}>{FIELD_TYPES.map((entry) => <option key={entry} value={entry}>{t(`${K}.types.${entry}`)}</option>)}</Select>
      {type === 'choice' && <Field label={t(`${K}.options`)} hint={t(`${K}.optionsHint`)} value={options} onChange={(event) => setOptions(event.target.value)} />}
      <Check label={t(`${K}.personal`)} checked={personal} onChange={setPersonal} />
      <Problem error={create.error} />
      <div className="flex gap-2">
        <Button busy={create.isPending} disabled={!name.trim()} onClick={() => create.mutate(undefined)}>{t(`${K}.createField`)}</Button>
        <Button variant="secondary" onClick={onClose}>{t('inventory.cancel')}</Button>
      </div>
    </div>
  );
}

/** A change that waits for someone else: what it is, and the answer. */
function Pending({ template, own, permissions, me }: { template: TemplateView; own: OwnField[]; permissions: string[]; me: string }) {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const { differences } = useWords(own);
  const pending = template.pending!;
  const mine = pending.by === me;
  const url = `/api/inventory/templates/${template.id}`;
  const decide = useSend((approve: boolean) => api('POST', `${url}/decision`, { version: template.version, approve }), (_, approve) => toast('success', t(approve ? `${K}.approved` : `${K}.refused`)));
  const withdraw = useSend(() => api('PUT', url, { version: template.version, definition: template }), () => toast('success', t(`${K}.refused`)));
  return (
    <Card title={t(`${K}.waiting`)}>
      <p className="text-sm">{t(`${K}.waitingText`, { person: pending.by, when: when(pending.at, i18n.language) })}</p>
      <ul className="space-y-1 text-sm">{differences(template, pending.definition).map((line) => <li key={line.what}><strong>{line.what}:</strong> {line.from} → {line.to}</li>)}</ul>
      <Problem error={decide.error ?? withdraw.error} />
      <div className="flex flex-wrap items-center gap-3">
        {mine ? <Button variant="secondary" busy={withdraw.isPending} onClick={() => withdraw.mutate(undefined)}>{t(`${K}.withdraw`)}</Button>
          : permissions.includes('inventory.templates.approve') && (
            <>
              <Button busy={decide.isPending} onClick={() => decide.mutate(true)}>{t(`${K}.approve`)}</Button>
              <Button variant="secondary" disabled={decide.isPending} onClick={() => decide.mutate(false)}>{t(`${K}.refuse`)}</Button>
            </>
          )}
        {mine && <p className="text-sm">{t(`${K}.someoneElse`)}</p>}
      </div>
    </Card>
  );
}

const Group = ({ title, children }: { title: string; children: ReactNode }) => <fieldset className="space-y-2"><legend className="mb-2 text-base font-semibold">{title}</legend>{children}</fieldset>;

function Editor({ template, own, permissions, me, onBack }: { template: TemplateView; own: OwnField[]; permissions: string[]; me: string; onBack: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { label, giver } = useWords(own);
  // A change that waits is where the person left it.
  const [form, setForm] = useState<Definition>(template.pending?.definition ?? template);
  const [choosing, setChoosing] = useState(false);
  const [making, setMaking] = useState(false);
  const writes = permissions.includes('inventory.templates.manage');
  const changed = partsChanged(template.pending?.definition ?? template, form).length > 0;
  const change = (changes: Partial<Definition>) => { save.reset(); setForm((current) => ({ ...current, ...changes })); };
  const save = useSend(() => api<{ waiting: boolean }>('PUT', `/api/inventory/templates/${template.id}`, { version: template.version, definition: form }), ({ waiting }) => toast('success', t(waiting ? `${K}.sent` : 'inventory.saved')));
  const archive = useSend((archived: boolean) => api('POST', `/api/inventory/templates/${template.id}/archive`, { archived }), () => toast('success', t('inventory.saved')));
  const remove = useSend(() => api('DELETE', `/api/inventory/templates/${template.id}`), onBack);

  const needed = new Set<string>([...ALWAYS, ...form.norms.flatMap((norm) => NORM_DATA[norm])]);
  const flip = <Value extends string>(all: readonly Value[], list: Value[], value: Value, on: boolean) => all.filter((entry) => (entry === value ? on : list.includes(entry)));
  /** Without the system that gave it, a datum is typed. */
  const setSystems = (systems: System[]) => change({ systems, fields: form.fields.map((entry) => (entry.from === 'each' || entry.from === 'once' || systems.includes(entry.from) ? entry : { field: entry.field, from: 'each' })) });
  const setNorm = (norm: (typeof NORMS)[number], on: boolean) => change({
    norms: flip(NORMS, form.norms, norm, on), fields: [...form.fields, ...(on ? NORM_DATA[norm].filter((field) => !form.fields.some((entry) => entry.field === field)).map((field): Carried => ({ field, from: 'each' })) : [])],
  });
  const carry = (field: string) => setForm((current) => ({ ...current, fields: [...current.fields, { field, from: 'each' }] }));
  /** What a system gives cannot be required: a new device is not there yet. */
  const sourced = ({ field, required }: Carried, from: Carried['from']): Carried => ({ field, from, ...(required && (from === 'each' || from === 'once') ? { required } : {}) });
  const mark = (field: string, required: boolean) => change({ fields: form.fields.map((entry) => (entry.field === field ? { field, from: entry.from, ...(required ? { required } : {}) } : entry)) });
  const spare = [...DATA_NAMES, ...own.map((entry) => entry.id)].filter((field) => !form.fields.some((entry) => entry.field === field)).sort((a, b) => label(a).localeCompare(label(b)));
  const bothMdr = [form.systems, form.otherSystems ?? []].some((list) => list.includes('sophos') && list.includes('defender'));
  const ticks = (list: System[], onChange: (next: System[]) => void, prefix = '') => (
    <div className="flex flex-wrap gap-x-5 gap-y-2">
      {SYSTEMS.map((system) => <Check key={system} label={t(`inventory.sources.${system}`)} name={prefix ? `${prefix}: ${t(`inventory.sources.${system}`)}` : undefined} checked={list.includes(system)} onChange={(on) => onChange(flip(SYSTEMS, list, system, on))} />)}
    </div>
  );
  return (
    <div className="space-y-4">
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <Icon name={form.icon} className="h-9 w-9" />
        <h2 className="min-w-0 flex-1 text-xl font-semibold break-words">{template.name}</h2>
        {template.archived && <Badge>{t(`${K}.archived`)}</Badge>}
        {writes && <Button busy={save.isPending} disabled={!changed || !form.name.trim() || making} onClick={() => save.mutate(undefined)}>{t('inventory.save')}</Button>}
        {changed ? <Confirm trigger={t(`${K}.back`)} title={t(`${K}.leave`)} confirm={t(`${K}.leaveNow`)} cancel={t('inventory.cancel')} onConfirm={onBack} /> : <Button variant="secondary" onClick={onBack}>{t(`${K}.back`)}</Button>}
      </div>
      {template.pending && <Pending template={template} own={own} permissions={permissions} me={me} />}
      <Problem error={save.error ?? archive.error ?? remove.error} />
      <fieldset disabled={!writes || save.isPending} className="grid min-w-0 items-start gap-4 xl:max-[1699px]:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] min-[1700px]:grid-cols-[30rem_minmax(0,1fr)]">
        <Card>
          <div className="space-y-6">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-60 flex-1"><Field label={t(`${K}.name`)} maxLength={100} value={form.name} onChange={(event) => change({ name: event.target.value })} /></div>
            <Button variant="secondary" aria-expanded={choosing} onClick={() => setChoosing(!choosing)}>{t(`${K}.changeIcon`)}</Button>
          </div>
          {choosing && <IconPicker value={form.icon} onPick={(icon) => change({ icon })} />}

          <Group title={t(`${K}.systems`)}>
            {ticks(form.systems, setSystems)}
            {bothMdr && <Check label={t(`${K}.either`)} checked={form.mdrEither} onChange={(mdrEither) => change({ mdrEither })} />}
            {isComputer(form.kind)
              ? <>
                  <Check label={t(`${K}.others`)} checked={form.otherSystems !== null} onChange={(on) => change({ otherSystems: on ? form.systems : null })} />
                  {form.otherSystems && <div className="border-l-2 border-slate-300 pl-4 dark:border-slate-700">{ticks(form.otherSystems, (otherSystems) => change({ otherSystems }), t(`${K}.othersShort`))}</div>}
                  {form.systems.includes('intune') && <p className="text-sm opacity-80">{t(`${K}.intune`)}</p>}
                </>
              : form.systems.length > 0 && <Check label={t(`${K}.whenKnown`)} checked={form.whenKnown} onChange={(whenKnown) => change({ whenKnown })} />}
          </Group>

          <Group title={t(`${K}.extras`)}>
            <div className="flex flex-wrap gap-x-5 gap-y-2">{TOOLS.map((tool) => <Check key={tool} label={t(`${K}.tools.${tool}`)} checked={form.tools.includes(tool)} onChange={(on) => change({ tools: flip(TOOLS, form.tools, tool, on) })} />)}</div>
          </Group>

          <Group title={t(`${K}.normsTitle`)}>
            <div className="flex flex-wrap gap-x-5 gap-y-2">{NORMS.map((norm) => <Check key={norm} label={t(`${K}.norms.${norm}`)} checked={form.norms.includes(norm)} onChange={(on) => setNorm(norm, on)} />)}</div>
            {form.norms.includes('sox') && <p className="text-sm opacity-80">{t(`${K}.sox`)}</p>}
          </Group>

          <Group title={t(`${K}.report`)}>
            <Select label={t(`${K}.countsAs`)} value={form.kind} onChange={(event) => { const kind = event.target.value as Definition['kind']; change({ kind, ...(isComputer(kind) ? { whenKnown: false } : { otherSystems: null }) }); }}>{TEMPLATE_KINDS.map((kind) => <option key={kind} value={kind}>{t(`inventory.kinds.${kind}`)}</option>)}</Select>
            <Check label={t(`${K}.inReport`)} checked={form.inReport} onChange={(inReport) => change({ inReport })} />
          </Group>
          {writes && (
            <div className="flex flex-wrap items-center gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
              <Button variant="secondary" disabled={archive.isPending || changed} onClick={() => archive.mutate(!template.archived)}>{t(template.archived ? `${K}.restore` : `${K}.archive`)}</Button>
              {template.inUse === 0 && <Confirm trigger={t(`${K}.delete`)} title={t(`${K}.deleteTitle`, { name: template.name })} confirm={t(`${K}.delete`)} cancel={t('inventory.cancel')} busy={remove.isPending} onConfirm={() => remove.mutate(undefined)} />}
            </div>
          )}
          </div>
        </Card>
        <Card>
          <Group title={t(`${K}.fields`)}>
            <ul className="min-[1700px]:columns-2 min-[1700px]:gap-8">
              {form.fields.map((entry) => (
                <li key={entry.field} className="flex flex-wrap items-center gap-x-3 gap-y-1 break-inside-avoid border-b border-slate-200 py-1 dark:border-slate-800">
                  <span className="min-w-0 flex-1 text-sm break-words">{label(entry.field)}</span>
                  <select
                    aria-label={t(`${K}.givenBy`, { field: label(entry.field) })} value={entry.from} className="w-52 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                    onChange={(event) => change({ fields: form.fields.map((other) => (other === entry ? sourced(other, event.target.value as Carried['from']) : other)) })}
                  >
                    {(['each', 'once', ...giversOf(entry.field).filter((system) => form.systems.includes(system))] as Carried['from'][]).filter((from) => from !== 'once' || !(ONE_EACH as string[]).includes(entry.field)).map((from) => <option key={from} value={from}>{giver(from)}</option>)}
                  </select>
                  <span className="w-28 text-sm">
                    {isTime(entry.field) ? <span className="opacity-80">{t(`${K}.byCategory`)}</span>
                      : (entry.from === 'each' || entry.from === 'once') && <Check label={t(`${K}.required`)} name={t(`${K}.requiredOf`, { field: label(entry.field) })} disabled={(ALWAYS as string[]).includes(entry.field)} checked={entry.required === true || (ALWAYS as string[]).includes(entry.field)} onChange={(on) => mark(entry.field, on)} />}
                  </span>
                  <button type="button" disabled={needed.has(entry.field)} aria-label={t(`${K}.takeAway`, { field: label(entry.field) })} title={needed.has(entry.field) ? t(`${K}.needed`) : undefined} onClick={() => change({ fields: form.fields.filter((other) => other !== entry) })} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md hover:bg-slate-100 disabled:opacity-30 max-md:h-11 max-md:w-11 dark:hover:bg-slate-800"><Icon name="cross" /></button>
                </li>
              ))}
            </ul>
            {making ? <NewField onClose={() => setMaking(false)} onMade={(id) => { carry(id); setMaking(false); }} /> : (
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-60 flex-1"><Select label={t(`${K}.add`)} value="" onChange={(event) => { save.reset(); carry(event.target.value); }}><option value="" disabled>{t(`${K}.choose`)}</option>{spare.map((field) => <option key={field} value={field}>{label(field)}</option>)}</Select></div>
                <Button variant="secondary" onClick={() => setMaking(true)}>{t(`${K}.newField`)}</Button>
              </div>
            )}
          </Group>
        </Card>
      </fieldset>
    </div>
  );
}

/** The company's own data that no template carries any more. */
function OwnData({ own }: { own: OwnField[] }) {
  const { t } = useTranslation();
  const remove = useSend((id: string) => api('DELETE', `/api/inventory/templates/fields/${id}`), () => undefined);
  const unused = own.filter((entry) => entry.inUse === 0);
  if (!unused.length) return null;
  return (
    <Card title={t(`${K}.unused`)}>
      <Problem error={remove.error} />
      <ul className="space-y-2">{unused.map((entry) => <li key={entry.id} className="flex items-center gap-3 text-sm"><span className="flex-1">{entry.name}</span><Confirm trigger={t(`${K}.delete`)} title={t(`${K}.deleteTitle`, { name: entry.name })} confirm={t(`${K}.delete`)} cancel={t('inventory.cancel')} onConfirm={() => remove.mutate(entry.id)} /></li>)}</ul>
    </Card>
  );
}

export function TemplatesPage({ permissions, email }: { permissions: string[]; email: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [search, setSearch] = useState('');
  const [archived, setArchived] = useState(false);
  const answer = useQuery({ queryKey: ['inventory', 'templates'], queryFn: () => api<TemplatesAnswer>('GET', '/api/inventory/templates') });
  const factory = useSend(() => api('POST', '/api/inventory/templates/factory'), () => undefined);
  const writes = permissions.includes('inventory.templates.manage');
  const all = answer.data?.templates ?? [];
  const own = answer.data?.fields ?? [];
  const current = all.find((template) => template.id === open);
  const shown = all.filter((template) => template.archived === archived && template.name.toLowerCase().includes(search.trim().toLowerCase()));
  return (
    <Page wide title={t('inventory.title')} actions={writes && !current && all.length > 0 ? <Button onClick={() => setAdding(true)}>{t(`${K}.new`)}</Button> : undefined}>
      <Tabs permissions={permissions} current="/inventory/templates" />
      <Problem error={answer.error ?? factory.error} />
      {current ? <Editor key={`${current.id}:${current.version}`} template={current} own={own} permissions={permissions} me={email} onBack={() => setOpen(null)} />
        : answer.data && !all.length ? <EmptyState text={t(`${K}.empty`)} action={writes ? <Button busy={factory.isPending} onClick={() => factory.mutate(undefined)}>{t(`${K}.factory`)}</Button> : undefined} note={t(`${K}.emptyNote`)} />
        : answer.data && (
          <div className={adding ? WITH_PANEL : ''}>
            <div className="space-y-4">
              <div className="flex flex-wrap items-end gap-4">
                <div className="w-full max-w-sm"><Field label={t(`${K}.search`)} type="search" value={search} onChange={(event) => setSearch(event.target.value)} /></div>
                {all.some((template) => template.archived) && <Check label={t(`${K}.showArchived`)} checked={archived} onChange={setArchived} />}
              </div>
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                {shown.map((template) => (
                  <li key={template.id}>
                    <button type="button" onClick={() => { setAdding(false); setOpen(template.id); }} className="flex h-full w-full items-center gap-3 rounded-lg border border-slate-300 bg-white px-4 py-3 text-left hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800">
                      <Icon name={template.icon} className="h-7 w-7" />
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium break-words">{template.name}</span>
                        {template.inUse > 0 && <span className="block text-sm opacity-80">{t(`${K}.devices`, { count: template.inUse })}</span>}
                      </span>
                      {template.pending && <Badge tone="warn">{t(`${K}.toApprove`)}</Badge>}
                    </button>
                  </li>
                ))}
              </ul>
              {!shown.length && <p>{t(`${K}.none`)}</p>}
              {writes && <OwnData own={own} />}
            </div>
            {adding && <NewTemplate onClose={() => setAdding(false)} onCreated={(id) => { setAdding(false); setOpen(id); }} />}
          </div>
        )}
    </Page>
  );
}
