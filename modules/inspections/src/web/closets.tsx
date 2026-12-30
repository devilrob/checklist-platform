import { api, Badge, Button, EmptyState, Field, Icon, Notice, Page, Pill, SidePanel, Table, Split } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Closet, ClosetInput } from '../model.js';
import { Problem, Tabs } from './common.js';

const EMPTY: ClosetInput = { code: '', location: '', floor: '', days: [], priority: 100, active: true };
type When = 'any' | 'working' | 'chosen';
const DAYS: Record<Exclude<When, 'chosen'>, number[]> = { any: [], working: [1, 2, 3, 4, 5] };
const whenOf = (days: number[]): When => (days.length === 0 || days.length === 7 ? 'any' : days.join() === DAYS.working.join() ? 'working' : 'chosen');

function Editor({ closet, onClose }: { closet: Closet | null; onClose: () => void }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const [form, setForm] = useState<ClosetInput>(() => (closet ? { code: closet.code, location: closet.location, floor: closet.floor, days: closet.days, priority: closet.priority, active: closet.active } : EMPTY));
  const [choice, setChoice] = useState<When>(() => whenOf(form.days));
  const [changed, setChanged] = useState(false);
  const [saved, setSaved] = useState('');
  const box = useRef<HTMLFormElement>(null);
  const save = useMutation({
    mutationFn: () => (closet ? api('PUT', `/api/inspections/closets/${closet.id}`, form) : api('POST', '/api/inspections/closets', form)),
    onSuccess: () => {
      void queries.invalidateQueries({ queryKey: ['inspections'] });
      setSaved(form.code);
      setChanged(false);
      if (closet) return;
      // Closets are added one after another, most of them on the same floor and with the same days.
      setForm((current) => ({ ...current, code: '', location: '' }));
      box.current?.querySelector('input')?.focus();
    },
  });
  const change = (changes: Partial<ClosetInput>) => {
    setSaved('');
    setChanged(true);
    setForm((current) => ({ ...current, ...changes }));
  };
  const title = closet ? closet.code : t('inspections.newCloset');
  return (
    <SidePanel label={title} icon="inspections" title={title} close={t('inspections.close')} onClose={() => { if (!changed || window.confirm(t('inspections.leave'))) onClose(); }}>
      <form ref={box} className="space-y-3" onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
        <Field label={t('inspections.code')} placeholder={t('inspections.codeHint')} value={form.code} maxLength={40} required onChange={(event) => change({ code: event.target.value })} />
        <Field label={t('inspections.location')} value={form.location} maxLength={120} onChange={(event) => change({ location: event.target.value })} />
        <Field label={t('inspections.floor')} value={form.floor} maxLength={40} onChange={(event) => change({ floor: event.target.value })} />
        <div role="group" aria-labelledby="closet-days" className="space-y-2">
          <p id="closet-days" className="text-sm font-medium">{t('inspections.allowedDays')}</p>
          <div className="flex flex-wrap gap-2">
            {(['any', 'working', 'chosen'] as const).map((key) => <Pill key={key} pressed={choice === key} onClick={() => { setChoice(key); if (key !== 'chosen') change({ days: DAYS[key] }); }}>{t(`inspections.allowed.${key}`)}</Pill>)}
          </div>
          {choice === 'chosen' && (
            <div className="flex flex-wrap gap-3">
              {(t('inspections.weekdays', { returnObjects: true }) as string[]).map((name, day) => (
                <label key={name} className="flex items-center gap-1 text-sm">
                  <input type="checkbox" checked={form.days.includes(day)} onChange={(event) => change({ days: event.target.checked ? [...form.days, day].sort() : form.days.filter((entry) => entry !== day) })} />{name}
                </label>
              ))}
            </div>
          )}
        </div>
        <Field label={t('inspections.priority')} hint={t('inspections.priorityHint')} type="number" min={0} max={1000} value={form.priority} onChange={(event) => change({ priority: Number(event.target.value) })} />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.active} onChange={(event) => change({ active: event.target.checked })} />{t('inspections.closetActive')}</label>
        <Problem error={save.error} />
        {saved && <Notice tone="success">{t(closet ? 'inspections.saved' : 'inspections.addedNext', { code: saved })}</Notice>}
        <Button type="submit" busy={save.isPending}>{t('inspections.save')}</Button>
      </form>
    </SidePanel>
  );
}

export function ClosetsPage({ permissions }: { permissions: string[] }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const open = (useSearch({ strict: false }) as { open?: string }).open ?? '';
  const closets = useQuery({ queryKey: ['inspections', 'closets'], queryFn: () => api<Closet[]>('GET', '/api/inspections/closets') });
  const opener = useRef<HTMLElement | null>(null);
  const show = (id: string) => {
    if (id) opener.current = document.activeElement as HTMLElement | null;
    void navigate({ to: '/inspections/closets', search: (id ? { open: id } : {}) as never, replace: true });
    if (!id) opener.current?.focus();
  };
  const names = t('inspections.weekdays', { returnObjects: true }) as string[];
  const list = closets.data ?? [];
  const current = list.find((closet) => closet.id === open) ?? null;
  const editing = Boolean(closets.data) && (open === 'new' || current !== null);
  return (
    <Page wide title={t('inspections.title')} actions={list.length > 0 && <Button onClick={() => show('new')}>{t('inspections.newCloset')}</Button>}>
      <Tabs permissions={permissions} current="/inspections/closets" />
      <Problem error={closets.error} />
      <Split name="inspections.closets" open={Boolean(editing)}>
        {closets.data && list.length === 0 && <EmptyState text={t('inspections.noClosetsYet')} action={<Button onClick={() => show('new')}>{t('inspections.step.cta')}</Button>} />}
        {list.length > 0 && (
          <section aria-label={t('inspections.closets')} className="min-w-0 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <Table headings={[t('inspections.code'), t('inspections.location'), t('inspections.allowedDays'), t('inspections.priority'), t('inspections.state')]}>
              {list.map((closet) => {
                const when = whenOf(closet.days);
                return (
                  <tr key={closet.id} className={closet.id === open ? 'bg-blue-50 dark:bg-blue-950/50' : undefined}>
                    <td><span className="flex items-center gap-3"><Icon name="inspections" className="h-6 w-6" /><button type="button" className="text-left font-semibold text-blue-700 underline dark:text-blue-300" aria-expanded={closet.id === open} onClick={() => show(closet.id)}>{closet.code}</button></span></td>
                    <td>{[closet.location, closet.floor && t('inspections.floorOf', { floor: closet.floor })].filter(Boolean).join(' · ')}</td>
                    <td>{when === 'chosen' ? closet.days.map((day) => names[day]).join(', ') : t(`inspections.allowed.${when}`)}</td>
                    <td>{closet.priority}</td>
                    <td><Badge tone={closet.active ? 'ok' : 'neutral'}>{t(closet.active ? 'inspections.on' : 'inspections.off')}</Badge></td>
                  </tr>
                );
              })}
            </Table>
          </section>
        )}
        {editing && <Editor key={open} closet={current} onClose={() => show('')} />}
      </Split>
    </Page>
  );
}
