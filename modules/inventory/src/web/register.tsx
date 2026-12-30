import { api, Badge, Button, Card, EmptyState, Field, Icon, Notice, Page, Pill, Select, SidePanel, Table, WITH_PANEL } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { type ReactNode, useDeferredValue, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { proofOf } from '../papers.js';
import { type Change, type DeviceDetail, type DevicePage, type DeviceState, type DeviceView, type Done, freesPerson, STATES } from '../register.js';
import type { TemplatesAnswer, TemplateView } from '../templates.js';
import { Check, Pager, Tabs, when } from './common.js';
import { Refused, Suggest, useData, useLists, useTemplates } from './register-common.js';
import { DeviceForm } from './register-form.js';
import { Connections, Papers, ProofField } from './register-papers.js';

const K = 'inventory.register';

/** The state or the place of some devices, with what it brings along said before saving. */
function ChangeBox({ devices, onClose, onDone }: { devices: DeviceView[]; onClose: () => void; onDone: (done: Done) => void }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const lists = useLists();
  const [state, setState] = useState<DeviceState | ''>('');
  const [place, setPlace] = useState('');
  const [link, setLink] = useState('');
  const save = useMutation({
    mutationFn: () => api<Done>('POST', '/api/inventory/devices/change', { devices: devices.map(({ id, version }) => ({ id, version })), ...(state ? { state } : {}), ...(place.trim() ? { place: place.trim() } : {}), ...(state === 'disposal' ? proofOf(link) : {}) }),
    onSuccess: async (done) => { await queries.invalidateQueries({ queryKey: ['inventory'] }); onDone(done); },
  });
  const badLink = state === 'disposal' && !proofOf(link);
  return (
    <section aria-label={t(`${K}.change`)} className="space-y-4 rounded-lg border border-blue-700 bg-white p-4 dark:bg-slate-900">
      <h2 className="font-semibold">{devices.length === 1 ? t(`${K}.changeOne`, { name: devices[0]!.name }) : t(`${K}.changeMany`, { count: devices.length })}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label={t('inventory.templates.data.state')} value={state} onChange={(event) => setState(event.target.value as DeviceState | '')}><option value="">{t(`${K}.same`)}</option>{STATES.map((entry) => <option key={entry} value={entry}>{t(`${K}.states.${entry}`)}</option>)}</Select>
        <Suggest label={t('inventory.templates.data.place')} options={lists.lists.place} placeholder={t(`${K}.same`)} value={place} onChange={setPlace} />
      </div>
      {state === 'disposal' && <ProofField required value={link} onChange={setLink} />}
      {state !== '' && freesPerson(state) && <p className="text-sm">{t(`${K}.frees`)}</p>}
      <Refused error={save.error} />
      <div className="flex gap-2">
        <Button busy={save.isPending} disabled={(!state && !place.trim()) || badLink} onClick={() => save.mutate()}>{t(`${K}.saveChange`)}</Button>
        <Button variant="secondary" onClick={onClose}>{t('inventory.cancel')}</Button>
      </div>
    </section>
  );
}

/** What was just done, and the way back while nobody has touched it since. */
function Undo({ done, onBack }: { done: Done; onBack: () => void }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const undo = useMutation({ mutationFn: () => api('POST', '/api/inventory/devices/undo', { undo: done.undo, devices: done.devices }), onSuccess: async () => { await queries.invalidateQueries({ queryKey: ['inventory'] }); onBack(); } });
  return (
    <div className="space-y-2">
      <div role="status" className="flex flex-wrap items-center gap-3 rounded-md border border-green-300 bg-green-50 px-3 py-2 text-sm text-green-900 dark:border-green-800 dark:bg-green-950 dark:text-green-100">
        <span className="flex-1">{t(`${K}.changed`, { count: done.changed })}</span>
        <Button variant="secondary" className="text-slate-900 dark:text-slate-100" busy={undo.isPending} onClick={() => undo.mutate()}>{t(`${K}.undo`)}</Button>
      </div>
      <Refused error={undo.error} />
    </div>
  );
}

const Row = ({ label, children, by }: { label: string; children: ReactNode; by?: string }) => (
  <div className="py-1.5"><dt className="text-sm opacity-80">{label}</dt><dd className="break-words">{children}{by && <span className="text-sm opacity-80"> · {by}</span>}</dd></div>
);

function DevicePanel({ id, answer, permissions, onClose, onOpen, onEdit, onChange }: { id: string; answer: TemplatesAnswer; permissions: string[]; onClose: () => void; onOpen: (id: string) => void; onEdit: (detail: DeviceDetail) => void; onChange: (device: DeviceView) => void }) {
  const { t, i18n } = useTranslation();
  const { label, say, day } = useData(answer);
  const detail = useQuery({ queryKey: ['inventory', 'devices', id], queryFn: () => api<DeviceDetail>('GET', `/api/inventory/devices/${id}`) });
  const device = detail.data?.device;
  const template = answer.templates.find((entry) => entry.id === device?.template);
  const writes = permissions.includes('inventory.devices.write');
  const sees = permissions.includes('inventory.people.read');
  const rows: { field: string; value: string; by?: string }[] = [];
  const empty: string[] = [];
  if (detail.data && device && template) {
    const typed: Record<string, string> = { tag: device.tag, serial: device.serial, maker: device.maker, model: device.model, owner: device.owner, category: t(`${K}.categories.${device.category}`), ip: device.ips.join(', '), person: device.person?.name ?? '', ...device.values };
    for (const { field } of template.fields) {
      if (['place', 'state', 'boughtOn', 'warranty'].includes(field) || (!sees && (field === 'person' || answer.fields.find((own) => own.id === field)?.personal))) continue;
      const given = detail.data.given[field];
      if (typed[field]) rows.push({ field, value: field in device.values ? say(field, typed[field]) : typed[field] });
      else if (given && !(field === 'person' && freesPerson(device.state))) rows.push({ field, value: given.value, by: t(`inventory.sources.${given.system}`) });
      else if (!(field === 'person' && freesPerson(device.state))) empty.push(label(field));
    }
    // An address is worth showing also when the template does not ask for it.
    if (device.ips.length && !template.fields.some((entry) => entry.field === 'ip')) rows.push({ field: 'ip', value: device.ips.join(', ') });
  }
  const people = new Map(detail.data?.people.map((person) => [person.id, person.name]));
  const told = (change: Change, value: unknown): string => {
    if (value === null || value === '' || (Array.isArray(value) && !value.length)) return t(`${K}.nothing`);
    if (change.field === 'partOf') return detail.data?.near.find((other) => other.id === value)?.name ?? t(`${K}.gone`);
    if (change.field === 'person') return people.get(String(value)) ?? t(`${K}.erased`);
    if (change.field === 'template') return answer.templates.find((entry) => entry.id === value)?.name ?? t(`${K}.gone`);
    if (change.field === 'state') return t(`${K}.states.${String(value)}`);
    if (change.field === 'category') return t(`${K}.categories.${String(value)}`);
    return change.field === 'boughtOn' ? day(String(value)) : change.field.startsWith('values.') ? say(change.field.slice(7), String(value)) : Array.isArray(value) ? value.join(', ') : String(value);
  };
  const named = (field: Change['field']) => (field.startsWith('values.') ? label(field.slice(7)) : ['name', 'template', 'warrantyYears', 'noticeDays', 'ips', 'note', 'disposalLink', 'partOf', 'document', 'credential'].includes(field) ? t(`${K}.fields.${field}`) : label(field));
  return (
    <SidePanel label={t('inventory.detail')} icon={template?.icon} title={device?.name ?? '…'} subtitle={template?.name} close={t('inventory.close')} onClose={onClose}>
      <Refused error={detail.error} />
      {detail.data && device && (
        <>
          <p className="text-sm opacity-80">{t(`${K}.last`, { person: device.updatedBy, when: when(device.updatedAt, i18n.language) })}</p>
          {detail.data.missing.length > 0 && <Notice tone="info">{t(`${K}.missing`, { systems: detail.data.missing.map((column) => t(`inventory.columns.${column}`)).join(', ') })}</Notice>}
          {device.stillIn.length > 0 && <Notice tone="info">{t(`${K}.stillIn`, { systems: device.stillIn.map((source) => t(`inventory.sources.${source}`)).join(', ') })}</Notice>}
          <dl>
            <Row label={label('place')}>{device.place}</Row>
            <Row label={label('state')}>{t(`${K}.states.${device.state}`)}</Row>
          </dl>
          {writes && <div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={() => onChange(device)}>{t(`${K}.changeStatePlace`)}</Button><Button variant="secondary" onClick={() => onEdit(detail.data)}>{t(`${K}.edit`)}</Button></div>}
          <h3 className="font-semibold">{t(`${K}.data`)}</h3>
          <dl>{rows.map((row) => <Row key={row.field} label={label(row.field)} by={row.by}>{row.value}</Row>)}</dl>
          {empty.length > 0 && <p className="text-sm opacity-80">{t(`${K}.empty`, { fields: empty.join(', ') })}</p>}
          {device.boughtOn && (
            <>
              <h3 className="font-semibold">{t(`${K}.purchase`)}</h3>
              <dl>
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
                  {event.changes.map((change) => <p key={change.field} className="break-words">{named(change.field)}: {change.hidden ? t(change.field === 'credential' ? `${K}.hiddenChange` : `${K}.hidden`) : `${told(change, change.from)} → ${told(change, change.to)}`}</p>)}
                </li>
              ))}
            </ul>
          </details>
        </>
      )}
    </SidePanel>
  );
}

/** Before any template there is nothing to register a device as. */
const NoTemplates = ({ permissions }: { permissions: string[] }) => {
  const { t } = useTranslation();
  return <EmptyState text={t(`${K}.noTemplates`)} action={permissions.includes('inventory.templates.manage') ? <Link className="underline" to="/inventory/templates">{t('inventory.templates.open')}</Link> : undefined} />;
};

export function RegisterPage({ permissions }: { permissions: string[] }) {
  const { t } = useTranslation();
  const answer = useTemplates();
  const [search, setSearch] = useState('');
  const q = useDeferredValue(search);
  const [template, setTemplate] = useState('');
  const [view, setView] = useState<'in' | 'out'>('in');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(null);
  const [form, setForm] = useState<{ detail: DeviceDetail | null } | null>(null);
  const [picked, setPicked] = useState<Map<string, DeviceView>>(new Map());
  const [changing, setChanging] = useState<DeviceView | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const list = useQuery({ queryKey: ['inventory', 'devices', { q, template, view, page }], queryFn: () => api<DevicePage>('GET', `/api/inventory/devices?${new URLSearchParams({ q, template, view, page: String(page) })}`), placeholderData: (previous) => previous });
  const writes = permissions.includes('inventory.devices.write');
  const sees = permissions.includes('inventory.people.read');
  const templates = new Map<string, TemplateView>(answer.data?.templates.map((entry) => [entry.id, entry]));
  const items = list.data?.items ?? [];
  const filter = (change: () => void) => { change(); setPage(1); setPicked(new Map()); setChanging(null); };
  const pick = (device: DeviceView, on: boolean) => { const next = new Map(picked); if (on) next.set(device.id, device); else next.delete(device.id); setPicked(next); setChanging(null); setDone(null); };
  const chosen = changing ? [changing] : [...picked.values()];
  const settle = (what: Done | null) => { setDone(what); setPicked(new Map()); setChanging(null); };

  if (form && answer.data) {
    return (
      <Page wide title={t('inventory.title')}>
        <Tabs permissions={permissions} current="/inventory/register" />
        <DeviceForm answer={answer.data} detail={form.detail} sees={sees} onBack={(id) => { setForm(null); setDone(null); setOpen(id ?? form.detail?.device.id ?? null); }} />
      </Page>
    );
  }
  const nothingYet = list.data?.total === 0 && !q && !template && view === 'in';
  return (
    <Page wide title={t('inventory.title')} actions={writes && answer.data && answer.data.templates.length > 0 ? <Button onClick={() => { setDone(null); setForm({ detail: null }); }}>{t(`${K}.add`)}</Button> : undefined}>
      <Tabs permissions={permissions} current="/inventory/register" />
      <Refused error={answer.error ?? list.error} />
      {answer.data && !answer.data.templates.length ? <NoTemplates permissions={permissions} /> : (
        <div className={open && answer.data ? WITH_PANEL : ''}>
          <div className="min-w-0 space-y-4">
            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_16rem]">
              <Field label={t(`${K}.search`)} hint={t(`${K}.searchHint`)} type="search" value={search} onChange={(event) => filter(() => setSearch(event.target.value))} />
              <Select label={t('inventory.kind')} value={template} onChange={(event) => filter(() => setTemplate(event.target.value))}><option value="">{t(`${K}.allKinds`)}</option>{answer.data?.templates.filter((entry) => entry.inUse > 0 || entry.id === template).map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}</Select>
            </div>
            <div className="flex flex-wrap gap-2">
              <Pill pressed={view === 'in'} onClick={() => filter(() => setView('in'))}>{t(`${K}.inService`)}</Pill>
              <Pill pressed={view === 'out'} onClick={() => filter(() => setView('out'))}>{t(`${K}.outOfService`)}</Pill>
            </div>
            {done && done.changed > 0 && <Undo key={done.undo} done={done} onBack={() => settle(null)} />}
            {chosen.length > 0 && <ChangeBox key={chosen.map((device) => device.id).join()} devices={chosen} onClose={() => settle(null)} onDone={settle} />}
            {nothingYet ? <EmptyState text={t(`${K}.none`)} note={t(`${K}.noneNote`)} /> : list.data?.total === 0 ? <p>{t('inventory.none')}</p> : list.data && (
              <Card>
                {writes && <Check label={t(`${K}.pickAll`)} checked={items.length > 0 && items.every((device) => picked.has(device.id))} onChange={(on) => { setPicked(on ? new Map(items.map((device) => [device.id, device])) : new Map()); setChanging(null); setDone(null); }} />}
                <Table headings={[...(writes ? [''] : []), t('inventory.name'), ...(sees ? [t('inventory.templates.data.person')] : []), t('inventory.templates.data.place'), t('inventory.templates.data.state'), t('inventory.templates.data.warranty')]}>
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
                        {sees && <td>{device.person?.name ?? '—'}</td>}
                        <td>{device.place}</td>
                        <td>{t(`${K}.states.${device.state}`)}</td>
                        <td>{device.warranty === 'over' ? t(`${K}.over`) : device.warranty === 'soon' ? <Badge tone="warn">{t(`${K}.soon`)}</Badge> : device.warranty === 'ok' ? t(`${K}.valid`) : '—'}</td>
                      </tr>
                    );
                  })}
                </Table>
                <Pager page={page} pages={Math.ceil(list.data.total / list.data.pageSize)} onPage={(next) => { setPage(next); setPicked(new Map()); }} />
              </Card>
            )}
          </div>
          {open && answer.data && <DevicePanel key={open} id={open} answer={answer.data} permissions={permissions} onClose={() => setOpen(null)} onOpen={setOpen} onEdit={(detail) => setForm({ detail })} onChange={(device) => { setPicked(new Map()); setDone(null); setChanging(device); }} />}
        </div>
      )}
    </Page>
  );
}
