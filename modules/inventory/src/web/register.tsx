import { api, Badge, Button, Card, download, EmptyState, Field, FilterFold, Icon, Notice, Page, Pill, Select, SidePanel, Table, Split } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { type ReactNode, useDeferredValue, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AGES, type View, VIEWS } from '../device-list.js';
import { EXPECTED_COLUMNS, type SourceKey } from '../model.js';
import { proofOf } from '../papers.js';
import { type Change, type DeviceDetail, type DeviceLine, type DevicePage, type DeviceView, type Done } from '../register.js';
import type { TemplatesAnswer, TemplateView } from '../templates.js';
import { Check, Pager, Tabs, when } from './common.js';
import { Refused, Suggest, Undo, useData, useLists, useStates, useTemplates } from './register-common.js';
import { RecoveryView, useLate } from './recovery.js';
import { DeleteBox, TrashView, useTrash } from './trash.js';
import { DuplicatesView, OtherNames, useDuplicates } from './duplicates.js';
import { KindRail } from './register-kinds.js';
import { DeviceForm } from './register-form.js';
import { RegisterImport } from './register-import.js';
import { Connections, Papers, ProofField } from './register-papers.js';

const K = 'inventory.register';

/** The state or the place of some devices, with what it brings along said before saving. */
function ChangeBox({ devices, onClose, onDone, onDelete }: { devices: DeviceView[]; onClose: () => void; onDone: (done: Done) => void; onDelete: () => void }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const lists = useLists();
  const { rules, options } = useStates();
  const [state, setState] = useState('');
  const [place, setPlace] = useState('');
  const [link, setLink] = useState('');
  const asks = rules.asksDocument(state);
  const save = useMutation({
    mutationFn: () => api<Done>('POST', '/api/inventory/devices/change', { devices: devices.map(({ id, version }) => ({ id, version })), ...(state ? { state } : {}), ...(place.trim() ? { place: place.trim() } : {}), ...(asks ? proofOf(link) : {}) }),
    onSuccess: async (done) => { await queries.invalidateQueries({ queryKey: ['inventory'] }); onDone(done); },
  });
  const badLink = asks && !proofOf(link);
  return (
    <section aria-label={t(`${K}.change`)} className="space-y-4 rounded-lg border border-blue-700 bg-white p-4 dark:bg-slate-900">
      <h2 className="font-semibold">{devices.length === 1 ? t(`${K}.changeOne`, { name: devices[0]!.name }) : t(`${K}.changeMany`, { count: devices.length })}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label={t('inventory.templates.data.state')} value={state} onChange={(event) => setState(event.target.value)}><option value="">{t(`${K}.same`)}</option>{options()}</Select>
        <Suggest label={t('inventory.templates.data.place')} options={lists.lists.place} placeholder={t(`${K}.same`)} value={place} onChange={setPlace} />
      </div>
      {asks && <ProofField required value={link} onChange={setLink} />}
      {rules.frees(state) && <p className="text-sm">{t(`${K}.frees`)}</p>}
      <Refused error={save.error} />
      <div className="flex gap-2">
        <Button busy={save.isPending} disabled={(!state && !place.trim()) || badLink} onClick={() => save.mutate()}>{t(`${K}.saveChange`)}</Button>
        <Button variant="secondary" onClick={onClose}>{t('inventory.cancel')}</Button>
        <Button variant="danger" className="ml-auto" onClick={onDelete}>{t(`${K}.trash.delete`)}</Button>
      </div>
    </section>
  );
}

const Row = ({ label, children, by }: { label: string; children: ReactNode; by?: string }) => (
  <div className="min-w-0 py-1.5"><dt className="text-sm opacity-80">{label}</dt><dd className="break-words">{children}{by && <span className="text-sm opacity-80"> · {by}</span>}</dd></div>
);

const DATA_GRID = 'grid gap-x-6 @md:grid-cols-2';
/** How long a device just saved is looked at often, while the systems are asked about it. */
const WATCH_MS = 3 * 60_000;

function DevicePanel({ id, answer, permissions, onClose, onOpen, onEdit, onChange, onDelete }: { id: string; answer: TemplatesAnswer; permissions: string[]; onClose: () => void; onOpen: (id: string) => void; onEdit: (detail: DeviceDetail) => void; onChange: (device: DeviceView) => void; onDelete: (device: DeviceView) => void }) {
  const { t, i18n } = useTranslation();
  const { label, say, day } = useData(answer);
  const { word } = useStates();
  const detail = useQuery({ queryKey: ['inventory', 'devices', id], queryFn: () => api<DeviceDetail>('GET', `/api/inventory/devices/${id}`),
    refetchInterval: ({ state: { data } }) => (data?.asking.some((entry) => !entry.failed) ? (Date.now() - Date.parse(data.device.updatedAt) < WATCH_MS ? 4000 : 30_000) : false),
  });
  const device = detail.data?.device;
  const template = answer.templates.find((entry) => entry.id === device?.template);
  const writes = permissions.includes('inventory.devices.write');
  const sees = permissions.includes('inventory.people.read');
  const rows: { field: string; value: string; by?: string }[] = [];
  const empty: string[] = [];
  if (detail.data && device && template) {
    const typed: Record<string, string> = { tag: device.tag, serial: device.serial, maker: device.maker, model: device.model, owner: device.owner, category: t(`${K}.categories.${device.category}`), ip: device.ips.join(', '), person: device.person?.name ?? '', ...device.values };
    for (const { field } of template.fields) {
      if (['place', 'state', 'boughtOn'].includes(field) || (field === 'warranty' && (device.warrantyEnds || !detail.data.given.warranty)) || (!sees && (field === 'person' || answer.fields.find((own) => own.id === field)?.personal))) continue;
      const given = detail.data.given[field];
      if (typed[field]) rows.push({ field, value: field in device.values ? say(field, typed[field]) : typed[field] });
      else if (given && !(field === 'person' && device.idle)) rows.push({ field, value: field === 'warranty' ? day(given.value) : given.value, by: [t(`inventory.sources.${given.system}`), given.at && when(given.at, i18n.language)].filter(Boolean).join(', ') });
      else if (!(field === 'person' && device.idle)) empty.push(label(field));
    }
    // An address is worth showing also when the template does not ask for it.
    if (device.ips.length && !template.fields.some((entry) => entry.field === 'ip')) rows.push({ field: 'ip', value: device.ips.join(', ') });
  }
  const people = new Map(detail.data?.people.map((person) => [person.id, person.name]));
  const told = (change: Change, value: unknown): string => {
    if (change.field === 'dependsOn' && value === null) return t(`${K}.recovery.unsaid`);
    if (value === null || value === '' || (Array.isArray(value) && !value.length)) return t(`${K}.nothing`);
    if (change.field === 'dependsOn') return (value as string[]).map((id) => detail.data?.near.find((other) => other.id === id)?.name ?? t(`${K}.gone`)).join(', ');
    if (change.field === 'partOf') return detail.data?.near.find((other) => other.id === value)?.name ?? t(`${K}.gone`);
    if (change.field === 'person') return people.get(String(value)) ?? t(`${K}.erased`);
    if (change.field === 'template') return answer.templates.find((entry) => entry.id === value)?.name ?? t(`${K}.gone`);
    if (change.field === 'state') return word(String(value));
    if (change.field === 'category') return t(`${K}.categories.${String(value)}`);
    return change.field === 'boughtOn' ? day(String(value)) : change.field.startsWith('values.') ? say(change.field.slice(7), String(value)) : Array.isArray(value) ? value.join(', ') : String(value);
  };
  const named = (field: Change['field']) => (field.startsWith('values.') ? label(field.slice(7)) : ['name', 'template', 'warrantyYears', 'noticeDays', 'ips', 'note', 'disposalLink', 'partOf', 'dependsOn', 'document', 'credential', 'alsoCalled', 'reason'].includes(field) ? t(`${K}.fields.${field}`) : label(field));
  return (
    <SidePanel label={t('inventory.detail')} icon={template?.icon} title={device?.name ?? '…'} subtitle={template?.name} close={t('inventory.close')} onClose={onClose}>
      <Refused error={detail.error} />
      {detail.data && device && (
        <>
          <p className="text-sm opacity-80">{t(`${K}.last`, { person: device.updatedBy, when: when(device.updatedAt, i18n.language) })}</p>
          {detail.data.missing.length > 0 && <Notice tone="info">{t(`${K}.missing`, { systems: detail.data.missing.map((column) => t(`inventory.columns.${column}`)).join(', ') })}</Notice>}
          {device.stillIn.length > 0 && <Notice tone="info">{t(`${K}.stillIn`, { systems: device.stillIn.map((source) => t(`inventory.sources.${source}`)).join(', ') })}</Notice>}
          <dl className={DATA_GRID}>
            <Row label={label('place')}>{device.place}</Row>
            <Row label={label('state')}>{word(device.state)}</Row>
          </dl>
          {writes && <div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={() => onChange(device)}>{t(`${K}.changeStatePlace`)}</Button><Button variant="secondary" onClick={() => onEdit(detail.data)}>{t(`${K}.edit`)}</Button><Button variant="danger" onClick={() => onDelete(device)}>{t(`${K}.trash.delete`)}</Button></div>}
          <OtherNames id={device.id} version={device.version} name={device.name} names={detail.data.names} writes={writes} />
          <RecoveryView detail={detail.data} onOpen={onOpen} />
          <h3 className="font-semibold">{t(`${K}.data`)}</h3>
          <dl className={DATA_GRID}>{rows.map((row) => <Row key={row.field} label={label(row.field)} by={row.by}>{row.value}</Row>)}</dl>
          {empty.length > 0 && <p className="text-sm opacity-80">{t(`${K}.empty`, { fields: empty.join(', ') })}</p>}
          {empty.length > 0 && detail.data.asking.map(({ system, failed, reason }) => <Notice key={system} tone={failed ? 'error' : 'info'}>{t(!failed ? `${K}.asking` : reason ? `${K}.askedWhy` : `${K}.askedFailed`, { system: t(`inventory.sources.${system}`), reason: t(`inventory.errors.${reason}`, { defaultValue: reason }) })}</Notice>)}
          {device.boughtOn && (
            <>
              <h3 className="font-semibold">{t(`${K}.purchase`)}</h3>
              <dl className={DATA_GRID}>
                <Row label={label('boughtOn')}>{day(device.boughtOn)}</Row>
                {device.warrantyEnds && <Row label={label('warranty')}>{t(`${K}.until`, { count: device.warrantyYears ?? 0, date: day(device.warrantyEnds) })} {device.warranty === 'over' ? <Badge tone="neutral">{t(`${K}.over`)}</Badge> : device.warranty === 'soon' && <Badge tone="warn">{t(`${K}.soon`)}</Badge>}</Row>}
              </dl>
            </>
          )}
          {template && <Connections detail={detail.data} template={template} writes={writes} onOpen={onOpen} />}
          {template && <Papers detail={detail.data} template={template} permissions={permissions} />}
          {device.note && <><h3 className="font-semibold">{t(`${K}.fields.note`)}</h3><p className="text-sm break-words whitespace-pre-wrap">{device.note}</p></>}
          <details>
            <summary className="cursor-pointer font-semibold">{t(`${K}.history`)}</summary>
            <ul className="space-y-3 pt-2 text-sm">
              {detail.data.history.map((event) => (
                <li key={event.requestId + event.at}>
                  <p className="font-medium">{t(`${K}.actions.${event.action}`)} · {event.by} · {when(event.at, i18n.language)}</p>
                  {event.changes.map((change) => <p key={change.field} className="break-words">{named(change.field)}: {change.hidden ? t(change.field === 'credential' ? `${K}.hiddenChange` : `${K}.hidden`) : change.field === 'reason' ? told(change, change.to) : `${told(change, change.from)} → ${told(change, change.to)}`}</p>)}
                </li>
              ))}
            </ul>
          </details>
        </>
      )}
    </SidePanel>
  );
}

const NO_MORE = { place: '', state: '', maker: '', warranty: '', missing: '', age: '' };

/** What the list shows, as a file. The people go only when asked for. */
function ExportBox({ filters, count, sees, onClose }: { filters: Record<string, string>; count: number; sees: boolean; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const [format, setFormat] = useState('xlsx');
  const [people, setPeople] = useState(false);
  const save = useMutation({ mutationFn: () => download('/api/inventory/devices/export', { filter: filters, format, people, language: i18n.language.startsWith('es') ? 'es' : 'en' }), onSuccess: onClose });
  return (
    <section aria-label={t(`${K}.export.title`)} className="space-y-4 rounded-lg border border-blue-700 bg-white p-4 dark:bg-slate-900">
      <h2 className="font-semibold">{t(`${K}.export.what`, { count })}</h2>
      <div className="max-w-xs"><Select label={t(`${K}.export.format`)} value={format} onChange={(event) => setFormat(event.target.value)}><option value="xlsx">Excel</option><option value="csv">CSV</option></Select></div>
      {sees && <Check label={t(`${K}.export.people`)} checked={people} onChange={setPeople} />}
      <Refused error={save.error} />
      <div className="flex gap-2">
        <Button busy={save.isPending} onClick={() => save.mutate()}>{t(`${K}.export.save`)}</Button>
        <Button variant="secondary" onClick={onClose}>{t('inventory.cancel')}</Button>
      </div>
    </section>
  );
}

/** Before any template there is nothing to register a device as. */
const NoTemplates = ({ permissions }: { permissions: string[] }) => {
  const { t } = useTranslation();
  return <EmptyState text={t(`${K}.noTemplates`)} action={permissions.includes('inventory.templates.manage') ? <Link className="underline" to="/inventory/templates">{t('inventory.templates.open')}</Link> : undefined} />;
};

export function RegisterPage({ permissions }: { permissions: string[] }) {
  const { t, i18n } = useTranslation();
  const answer = useTemplates();
  const [search, setSearch] = useState('');
  const q = useDeferredValue(search);
  const [template, setTemplate] = useState('');
  const [view, setView] = useState<View>('in');
  const [more, setMore] = useState(NO_MORE);
  /** What to look for in the trash when it opens. */
  const [sought, setSought] = useState(() => new URLSearchParams(window.location.search).get('q') ?? '');
  const [showing, setShowing] = useState(() => new URLSearchParams(window.location.search).get('show'));
  const setImporting = (on: boolean) => setShowing(on ? 'import' : null);
  const [exporting, setExporting] = useState(false);
  const lists = useLists();
  const { list: states, word } = useStates();
  const { label } = useData(answer.data);
  const late = useLate();
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(() => new URLSearchParams(window.location.search).get('device'));
  const [form, setForm] = useState<{ detail: DeviceDetail | null } | null>(null);
  const [picked, setPicked] = useState<Map<string, DeviceView>>(new Map());
  const [changing, setChanging] = useState<DeviceView | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  const filters = { q, template, view, ...more };
  const list = useQuery({ queryKey: ['inventory', 'devices', { ...filters, page }], queryFn: () => api<DevicePage>('GET', `/api/inventory/devices?${new URLSearchParams({ ...filters, page: String(page) })}`), placeholderData: (previous) => previous });
  const writes = permissions.includes('inventory.devices.write');
  const twice = useDuplicates(writes);
  const trash = useTrash(writes);
  const sees = permissions.includes('inventory.people.read');
  const templates = new Map<string, TemplateView>(answer.data?.templates.map((entry) => [entry.id, entry]));
  const items = list.data?.items ?? [];
  const filter = (change: () => void) => { change(); setPage(1); setPicked(new Map()); setChanging(null); setDeleting(false); };
  const pick = (device: DeviceView, on: boolean) => { const next = new Map(picked); if (on) next.set(device.id, device); else next.delete(device.id); setPicked(next); setChanging(null); setDone(null); };
  const chosen = changing ? [changing] : [...picked.values()];
  const settle = (what: Done | null) => { setDone(what); setPicked(new Map()); setChanging(null); setDeleting(false); };

  if (form && answer.data) {
    return (
      <Page wide title={t('inventory.title')}>
        <Tabs permissions={permissions} current="/inventory/register" />
        <DeviceForm answer={answer.data} detail={form.detail} sees={sees} onBack={(id) => { setForm(null); setDone(null); setOpen(id ?? form.detail?.device.id ?? null); }} />
      </Page>
    );
  }
  if (showing === 'duplicates' && writes && answer.data) {
    return (
      <Page wide title={t('inventory.title')}>
        <Tabs permissions={permissions} current="/inventory/register" />
        <DuplicatesView answer={answer.data} onBack={() => setShowing(null)} />
      </Page>
    );
  }
  if (showing === 'trash' && writes && answer.data) {
    return (
      <Page wide title={t('inventory.title')}>
        <Tabs permissions={permissions} current="/inventory/register" />
        <TrashView answer={answer.data} sought={sought} onBack={() => setShowing(null)} />
      </Page>
    );
  }
  if (showing === 'import' && writes && answer.data) {
    return (
      <Page wide title={t('inventory.title')}>
        <Tabs permissions={permissions} current="/inventory/register" />
        <RegisterImport answer={answer.data} permissions={permissions} onBack={() => { setImporting(false); setDone(null); }} />
      </Page>
    );
  }
  const systems = (list: SourceKey[]) => list.map((source) => t(`inventory.sources.${source}`)).join(', ');
  const lingering = list.data?.lingering ?? [];
  const nothingYet = list.data?.registered === 0;
  const narrow = (key: keyof typeof NO_MORE, label: string, options: (readonly [string, string])[]) => (
    <Select label={label} value={more[key]} onChange={(event) => filter(() => setMore({ ...more, [key]: event.target.value }))}><option value="">{t(`${K}.any`)}</option>{options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</Select>
  );
  const needs = (device: DeviceLine) => [
    ...(device.stillIn.length ? [t(`${K}.stillIn`, { systems: systems(device.stillIn) })] : []),
    ...(device.missing.length ? [t(`${K}.missing`, { systems: device.missing.map((column) => t(`inventory.columns.${column}`)).join(', ') })] : []),
    ...(device.lacking.length ? [t(`${K}.empty`, { fields: device.lacking.map(label).join(', ') })] : []),
    ...late(device.recovery),
  ];
  return (
    <Page wide title={t('inventory.title')} actions={answer.data && answer.data.templates.length > 0 ? (
      <div className="flex flex-wrap gap-2">
        {list.data && list.data.total > 0 && <Button variant="secondary" aria-expanded={exporting} onClick={() => setExporting(!exporting)}>{t(`${K}.export.title`)}</Button>}
        {trash.data && trash.data.total > 0 && <Button variant="secondary" onClick={() => { setDone(null); setSought(''); setShowing('trash'); }}>{t(`${K}.trash.open`, { count: trash.data.total })}</Button>}
        {writes && <Button variant="secondary" onClick={() => { setDone(null); setImporting(true); }}>{t(`${K}.import.open`)}</Button>}
        {writes && <Button onClick={() => { setDone(null); setForm({ detail: null }); }}>{t(`${K}.add`)}</Button>}
      </div>
    ) : undefined}>
      <Tabs permissions={permissions} current="/inventory/register" />
      <Refused error={answer.error ?? list.error} />
      {answer.data && !answer.data.templates.length ? <NoTemplates permissions={permissions} /> : (
        <Split name="inventory.kinds" side="before" rem={13} from={open ? 'wide' : 'lg'} open={!nothingYet}>
          {!nothingYet && <KindRail templates={answer.data?.templates ?? []} counts={list.data?.byKind ?? {}} value={template} tight={open !== null} onPick={(id) => filter(() => setTemplate(id))} />}
        <Split name="inventory.register" open={Boolean(open && answer.data)} rem={34}>
          <div className="min-w-0 space-y-4">
            {twice.data && twice.data.total > 0 && (
              <div role="status" className="flex flex-wrap items-center gap-3 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
                <span className="flex-1">{t(`${K}.twice.open`, { count: twice.data.total })}</span>
                <Button variant="secondary" className="text-slate-900 dark:text-slate-100" onClick={() => setShowing('duplicates')}>{t(`${K}.twice.review`)}</Button>
              </div>
            )}
            <div className="flex flex-wrap items-start gap-x-6 gap-y-3">
              <div className="min-w-64 flex-1"><Field label={t(`${K}.search`)} hint={t(`${K}.searchHint`)} type="search" value={search} onChange={(event) => filter(() => setSearch(event.target.value))} /></div>
              <div className="flex flex-wrap gap-2 sm:pt-6">
              {VIEWS.map((name) => <Pill key={name} pressed={view === name} onClick={() => filter(() => setView(name))}>{t(`${K}.views.${name}`)}{list.data ? ` (${list.data.views[name]})` : ''}</Pill>)}
              </div>
            </div>
            <FilterFold label={t(`${K}.filters`)} active={Object.values(more).filter(Boolean).length}>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {narrow('place', t('inventory.templates.data.place'), lists.lists.place.map((place) => [place, place]))}
                {narrow('state', t('inventory.templates.data.state'), states.filter((state) => !state.hidden || state.inUse > 0).map((state) => [state.id, word(state.id)]))}
                {narrow('maker', t('inventory.templates.data.maker'), lists.lists.maker.map((maker) => [maker, maker]))}
                {narrow('warranty', t('inventory.templates.data.warranty'), [['ok', t(`${K}.valid`)], ['soon', t(`${K}.soon`)], ['over', t(`${K}.over`)], ['none', t(`${K}.noWarranty`)]])}
                {narrow('missing', t(`${K}.notIn`), EXPECTED_COLUMNS.filter((column) => column !== 'locationLogic').map((column) => [column, t(`inventory.columns.${column}`)]))}
                {narrow('age', t(`${K}.age`), AGES.map((age) => [String(age), t(`${K}.older`, { count: age })]))}
              </div>
            </FilterFold>
            {exporting && list.data && <ExportBox filters={filters} count={list.data.total} sees={sees} onClose={() => setExporting(false)} />}
            {done && done.changed > 0 && <Undo key={done.undo} done={{ text: t(`${K}.changed`, { count: done.changed }), parts: [done] }} onBack={() => settle(null)} />}
            {chosen.length > 0 && (deleting
              ? <DeleteBox key={chosen.map((device) => device.id).join()} devices={chosen} onClose={() => settle(null)} onDone={() => { if (chosen.some((device) => device.id === open)) setOpen(null); settle(null); }} />
              : <ChangeBox key={chosen.map((device) => device.id).join()} devices={chosen} onClose={() => settle(null)} onDone={settle} onDelete={() => setDeleting(true)} />)}
            {lingering.length > 0 && (
              <Card title={t(`${K}.trash.lingering`, { count: lingering.length })}>
                <p className="text-sm">{t(`${K}.trash.lingeringHelp`)}</p>
                <ul className="divide-y divide-slate-200 dark:divide-slate-800">
                  {lingering.map((device) => {
                    const kind = templates.get(device.template);
                    return (
                      <li key={device.id} className="flex flex-wrap items-center gap-3 py-3">
                        {kind && <Icon name={kind.icon} className="h-6 w-6" />}
                        <div className="min-w-0 flex-1 basis-56">
                          <p className="flex flex-wrap items-center gap-2"><strong className="break-words">{device.name}</strong><Badge tone="warn">{t('inventory.deletedHere')}</Badge></p>
                          <p className="text-sm">{t(`${K}.trash.stillIn`, { when: when(device.at, i18n.language), systems: systems(device.stillIn) })}</p>
                          <p className="text-sm break-words opacity-80">{device.note}</p>
                        </div>
                        {writes && <Button variant="secondary" aria-label={t(`${K}.trash.seeOne`, { name: device.name })} onClick={() => { setDone(null); setSought(device.name); setShowing('trash'); }}>{t(`${K}.trash.see`)}</Button>}
                      </li>
                    );
                  })}
                </ul>
              </Card>
            )}
            {nothingYet ? <EmptyState text={t(`${K}.none`)} note={t(`${K}.noneNote`)} action={writes ? <Button variant="secondary" onClick={() => setImporting(true)}>{t(`${K}.import.open`)}</Button> : undefined} /> : list.data?.total === 0 ? !lingering.length && <p>{t('inventory.none')}</p> : list.data && (
              <Card>
                {writes && <Check label={t(`${K}.pickAll`)} checked={items.length > 0 && items.every((device) => picked.has(device.id))} onChange={(on) => { setPicked(on ? new Map(items.map((device) => [device.id, device])) : new Map()); setChanging(null); setDone(null); }} />}
                <Table headings={[...(writes ? [''] : []), t('inventory.name'), ...(open ? [] : [t('inventory.templates.data.model')]), ...(sees ? [t('inventory.templates.data.person')] : []), t('inventory.templates.data.place'), t('inventory.templates.data.state'), t('inventory.templates.data.warranty')]}>
                  {items.map((device) => {
                    const kind = templates.get(device.template);
                    return (
                      <tr key={device.id}>
                        {writes && <td><input type="checkbox" aria-label={t(`${K}.pick`, { name: device.name })} checked={picked.has(device.id)} onChange={(event) => pick(device, event.target.checked)} /></td>}
                        <td>
                          <span className="flex items-center gap-3">
                            {kind && <Icon name={kind.icon} className="h-6 w-6" />}
                            <span className="min-w-0"><button type="button" className="text-left font-medium break-words text-blue-700 underline dark:text-blue-300" onClick={() => setOpen(device.id)}>{device.name}</button><span className="block text-sm opacity-80">{[kind?.name, device.tag].filter(Boolean).join(' · ')}</span></span>
                          </span>
                        </td>
                        {!open && <td>{device.about.model || '—'}{device.about.serial && <span className="block text-sm opacity-80">{device.about.serial}</span>}</td>}
                        {sees && <td>{device.person?.name ?? '—'}</td>}
                        <td>{device.place}{view === 'needs' && needs(device).map((text) => <span key={text} className="block text-sm">{text}</span>)}</td>
                        <td>{word(device.state)}</td>
                        <td>{device.warranty === 'over' ? t(`${K}.over`) : device.warranty === 'soon' ? <Badge tone="warn">{t(`${K}.soon`)}</Badge> : device.warranty === 'ok' ? t(`${K}.valid`) : '—'}</td>
                      </tr>
                    );
                  })}
                </Table>
                <Pager page={page} pages={Math.ceil(list.data.total / list.data.pageSize)} onPage={(next) => { setPage(next); setPicked(new Map()); }} />
              </Card>
            )}
          </div>
          {open && answer.data && <DevicePanel key={open} id={open} answer={answer.data} permissions={permissions} onClose={() => setOpen(null)} onOpen={setOpen} onEdit={(detail) => setForm({ detail })} onChange={(device) => { settle(null); setChanging(device); }} onDelete={(device) => { settle(null); setChanging(device); setDeleting(true); }} />}
        </Split>
        </Split>
      )}
    </Page>
  );
}
