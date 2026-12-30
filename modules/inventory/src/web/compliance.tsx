import { api, Boxes, Button, Card, Confirm, Field, Notice, Select, Table, TextArea, useToast } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type Compliance, type ComplianceView, type Erased, KEEP_YEARS, type PersonRow, REVIEW_MONTHS } from '../compliance.js';
import { when } from './common.js';
import { TargetsCard } from './recovery.js';
import { Refused } from './register-common.js';

const K = 'inventory.register.compliance';
const SHOWN = 20;
const KEY = ['inventory', 'compliance'];

/** What keeps the register in order: its review, how long it is kept, and the people in it. */
export function ComplianceSettings({ permissions }: { permissions: string[] }) {
  const view = useQuery({ queryKey: KEY, queryFn: () => api<ComplianceView>('GET', '/api/inventory/compliance') });
  return (
    <Boxes name="inventory.compliance" className="space-y-6">
      <Refused error={view.error} />
      {view.data && <ReviewCard view={view.data} />}
      {view.data && <KeepCard key={view.data.keepYears} view={view.data} />}
      <TargetsCard />
      {permissions.includes('inventory.people.read') && <PeopleCard />}
    </Boxes>
  );
}

function useSave() {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (settings: Compliance) => api<ComplianceView>('PUT', '/api/inventory/compliance', settings),
    onSuccess: (view) => { queries.setQueryData(KEY, view); toast('success', t('inventory.saved')); },
  });
}

function ReviewCard({ view }: { view: ComplianceView }) {
  const { t, i18n } = useTranslation();
  const queries = useQueryClient();
  const toast = useToast();
  const [note, setNote] = useState('');
  const save = useSave();
  const record = useMutation({
    mutationFn: () => api<ComplianceView>('POST', '/api/inventory/compliance/reviews', { note }),
    onSuccess: (next) => { queries.setQueryData(KEY, next); setNote(''); toast('success', t(`${K}.recorded`)); },
  });
  const day = (value: string) => new Date(`${value}T12:00:00Z`).toLocaleDateString(i18n.language, { dateStyle: 'medium', timeZone: 'UTC' });
  return (
    <Card title={t(`${K}.review`)}>
      <p className="text-sm">{t(`${K}.reviewHelp`)}</p>
      <div className="max-w-xs">
        <Select label={t(`${K}.every`)} value={view.reviewMonths} disabled={save.isPending} onChange={(event) => save.mutate({ reviewMonths: Number(event.target.value) as Compliance['reviewMonths'], keepYears: view.keepYears })}>
          {REVIEW_MONTHS.map((months) => <option key={months} value={months}>{months ? t(`${K}.months`, { count: months }) : t(`${K}.noReview`)}</option>)}
        </Select>
      </div>
      {view.due && <Notice tone={view.late ? 'error' : 'info'}>{t(view.late ? `${K}.late` : `${K}.due`, { date: day(view.due) })}</Notice>}
      <TextArea label={t(`${K}.note`)} hint={t(`${K}.noteHint`)} rows={2} maxLength={2000} value={note} onChange={(event) => setNote(event.target.value)} />
      <Refused error={save.error ?? record.error} />
      <Button busy={record.isPending} onClick={() => record.mutate()}>{t(`${K}.record`)}</Button>
      {view.reviews.length > 0 && (
        <Table headings={[t(`${K}.when`), t(`${K}.who`), t(`${K}.held`), t(`${K}.note`)]}>
          {view.reviews.map((review) => (
            <tr key={review.at}><td>{when(review.at, i18n.language)}</td><td className="break-words">{review.by}</td><td>{t(`${K}.counts`, { inService: review.inService, needs: review.needs, out: review.out })}</td><td className="break-words">{review.note || '—'}</td></tr>
          ))}
        </Table>
      )}
    </Card>
  );
}

function KeepCard({ view }: { view: ComplianceView }) {
  const { t } = useTranslation();
  const [years, setYears] = useState(view.keepYears);
  const save = useSave();
  const leaving = view.leaving[years] ?? 0;
  const send = () => save.mutate({ reviewMonths: view.reviewMonths, keepYears: years });
  return (
    <Card title={t(`${K}.keep`)}>
      <p className="text-sm">{t(`${K}.keepHelp`)}</p>
      <div className="max-w-xs">
        <Select label={t(`${K}.keepFor`)} value={years} onChange={(event) => setYears(Number(event.target.value) as Compliance['keepYears'])}>
          {KEEP_YEARS.map((value) => <option key={value} value={value}>{value ? t(`${K}.years`, { count: value }) : t(`${K}.forever`)}</option>)}
        </Select>
      </div>
      {years !== 0 && <p className="text-sm">{t(`${K}.leaving`, { count: leaving })}</p>}
      <Refused error={save.error} />
      {years !== view.keepYears && leaving > 0
        ? <Confirm trigger={t('inventory.save')} title={t(`${K}.leavingConfirm`, { count: leaving })} confirm={t(`${K}.leavingNow`)} cancel={t('inventory.cancel')} busy={save.isPending} onConfirm={send} />
        : <Button busy={save.isPending} disabled={years === view.keepYears} onClick={send}>{t('inventory.save')}</Button>}
    </Card>
  );
}

function PeopleCard() {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const [q, setQ] = useState('');
  const [done, setDone] = useState<Erased | null>(null);
  const people = useQuery({ queryKey: ['inventory', 'people'], queryFn: () => api<PersonRow[]>('GET', '/api/inventory/people') });
  const erase = useMutation({
    mutationFn: (id: string) => api<Erased>('DELETE', `/api/inventory/people/${id}`),
    onSuccess: async (result) => { setDone(result); await queries.invalidateQueries({ queryKey: ['inventory'] }); },
  });
  const needle = q.trim().toLowerCase();
  const found = (people.data ?? []).filter((person) => `${person.name} ${person.email}`.toLowerCase().includes(needle));
  return (
    <Card title={t(`${K}.people`)}>
      <p className="text-sm">{t(`${K}.peopleHelp`)}</p>
      <Refused error={people.error ?? erase.error} />
      {done && (
        <Notice tone="success">
          {t(`${K}.erased`, { count: done.freed })}{done.mentioned.length > 0 && ` ${t(`${K}.mentioned`, { names: done.mentioned.join(', ') })}`}
        </Notice>
      )}
      {people.data && (people.data.length === 0 ? <p className="text-sm">{t(`${K}.noPeople`)}</p> : (
        <>
          <div className="max-w-sm"><Field label={t(`${K}.find`)} type="search" value={q} onChange={(event) => setQ(event.target.value)} /></div>
          <Table headings={[t(`${K}.person`), t(`${K}.has`), '']}>
            {found.slice(0, SHOWN).map((person) => (
              <tr key={person.id}>
                <td className="break-words">{person.name}{person.email && <span className="block text-sm opacity-80">{person.email}</span>}</td>
                <td>{person.devices}</td>
                <td><Confirm trigger={t(`${K}.erase`)} label={t(`${K}.eraseOne`, { name: person.name })} title={t(`${K}.eraseConfirm`, { name: person.name })} confirm={t(`${K}.eraseNow`)} cancel={t('inventory.cancel')} busy={erase.isPending} onConfirm={() => erase.mutate(person.id)} /></td>
              </tr>
            ))}
          </Table>
          {found.length > SHOWN && <p className="text-sm">{t(`${K}.morePeople`, { count: found.length - SHOWN })}</p>}
        </>
      ))}
    </Card>
  );
}
