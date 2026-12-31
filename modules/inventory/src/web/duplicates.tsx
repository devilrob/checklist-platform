import { api, Badge, Button, Card, Confirm, Notice, useToast } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { numberOf, type Reason } from '../duplicates.js';
import { ABOUT, type Alike, type Duplicates, type Side } from '../register.js';
import type { TemplatesAnswer } from '../templates.js';
import { Refused, useStates } from './register-common.js';

const K = 'inventory.register.twice';

export const useDuplicates = (enabled: boolean) => useQuery({ queryKey: ['inventory', 'devices', 'duplicates'], enabled, queryFn: () => api<Duplicates>('GET', '/api/inventory/devices/duplicates') });

export const Reasons = ({ reasons }: { reasons: Reason[] }) => {
  const { t } = useTranslation();
  return <span className="flex flex-wrap gap-1">{reasons.map((reason) => <Badge key={reason} tone={reason === 'name' ? 'neutral' : 'warn'}>{t(`${K}.reasons.${reason}`)}</Badge>)}</span>;
};

/** Who knows a device: this application, or which systems. */
export function useKnownBy() {
  const { t } = useTranslation();
  return ({ id, sources }: Pick<Side, 'id' | 'sources'>) => [...(id ? [t('inventory.here')] : []), ...sources.map((source) => t(`inventory.sources.${source}`))].join(', ');
}

/** One line of a device that another may be: enough to tell whether it is. */
export function AlikeLine({ alike }: { alike: Alike }) {
  const { t } = useTranslation();
  const knownBy = useKnownBy();
  const facts = ABOUT.filter((field) => alike.about[field]).map((field) => `${t(`inventory.templates.data.${field}`)}: ${alike.about[field]}`);
  return (
    <div className="space-y-1">
      <p className="flex flex-wrap items-center gap-2"><strong className="break-words">{alike.name}</strong><Reasons reasons={alike.reasons} /></p>
      <p className="break-words">{[knownBy(alike), ...facts].join(' · ')}</p>
    </div>
  );
}

function Pair({ pair, answer }: { pair: Duplicates['pairs'][number]; answer: TemplatesAnswer }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const toast = useToast();
  const knownBy = useKnownBy();
  const { word } = useStates();
  const { device, other, reasons } = pair;
  const say = useMutation({
    mutationFn: ({ stays, goes, same }: { stays: Side; goes: Side; same: boolean }) => api('POST', '/api/inventory/devices/same', { id: stays.id, version: stays.version, other: { name: goes.name, ...(goes.id ? { id: goes.id, version: goes.version } : {}) }, same }),
    onSuccess: async (_, { stays, same }) => { toast('success', same ? t(`${K}.joined`, { name: stays.name }) : t(`${K}.apart`)); await queries.invalidateQueries({ queryKey: ['inventory'] }); },
  });
  const rows = [
    ['by', t(`${K}.by`), knownBy(device), knownBy(other)],
    ['kind', t('inventory.kind'), ...[device, other].map((side) => answer.templates.find((entry) => entry.id === side.template)?.name ?? '')],
    ['state', t('inventory.templates.data.state'), ...[device, other].map((side) => (side.state ? word(side.state) : ''))],
    ...ABOUT.map((field) => [field, t(`inventory.templates.data.${field}`), device.about[field], other.about[field]]),
  ].filter(([, , one, two]) => one || two) as [string, string, string, string][];
  const equal = (one: string, two: string) => numberOf(one) !== '' && numberOf(one) === numberOf(two);
  const keep = (stays: Side, goes: Side) => <Confirm trigger={t(`${K}.keep`, { name: stays.name })} title={t(`${K}.keepText`, { name: stays.name, gone: goes.name })} confirm={t(`${K}.keepNow`)} cancel={t('inventory.cancel')} busy={say.isPending} onConfirm={() => say.mutate({ stays, goes, same: true })} />;
  return (
    <section aria-label={t(`${K}.pair`, { one: device.name, two: other.name })} className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <Reasons reasons={reasons} />
      <div className="overflow-x-auto">
        <table className="w-full table-fixed text-left text-sm [&_td]:break-words [&_td,&_th]:border-t [&_td,&_th]:border-slate-200 [&_td,&_th]:p-2 [&_td,&_th]:align-top dark:[&_td,&_th]:border-slate-800">
          <thead><tr><td className="w-28 sm:w-40"><span className="sr-only">{t(`${K}.what`)}</span></td><th scope="col" className="text-base break-words">{device.name}</th><th scope="col" className="text-base break-words">{other.name}</th></tr></thead>
          <tbody>{rows.map(([key, label, one, two]) => <tr key={key} className={(key === 'serial' || key === 'tag') && equal(one, two) ? 'bg-amber-50 font-semibold dark:bg-amber-950' : ''}><th scope="row" className="font-normal opacity-80">{label}</th><td>{one || '—'}</td><td>{two || '—'}</td></tr>)}</tbody>
        </table>
      </div>
      <Refused error={say.error} />
      <div className="flex flex-wrap gap-2">
        {other.id ? <>{keep(device, other)}{keep(other, device)}</> : <Button busy={say.isPending} onClick={() => say.mutate({ stays: device, goes: other, same: true })}>{t(`${K}.same`)}</Button>}
        <Button variant="secondary" disabled={say.isPending} onClick={() => say.mutate({ stays: device, goes: other, same: false })}>{t(`${K}.different`)}</Button>
      </div>
      <p className="text-sm opacity-80">{other.id ? t(`${K}.bothHere`) : t(`${K}.oneHere`, { name: device.name, other: other.name })}</p>
    </section>
  );
}

/** The devices that may be here twice, side by side. A person says of each pair whether it is one device. */
export function DuplicatesView({ answer, onBack }: { answer: TemplatesAnswer; onBack: () => void }) {
  const { t } = useTranslation();
  const found = useDuplicates(true);
  const { data } = found;
  return (
    <div className="max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">{t(`${K}.title`)}</h2>
        <Button variant="secondary" onClick={onBack}>{t('inventory.register.back')}</Button>
      </div>
      <p className="text-sm">{t(`${K}.help`)}</p>
      <Refused error={found.error} />
      {data?.total === 0 && <Notice tone="success">{t(`${K}.none`)}</Notice>}
      {data?.pairs.map((pair) => <Pair key={`${pair.device.key} ${pair.other.key}`} pair={pair} answer={answer} />)}
      {data && data.total > data.pairs.length && <p className="text-sm">{t(`${K}.more`, { count: data.total - data.pairs.length })}</p>}
    </div>
  );
}

/** The other names a registered device has, and the way back when one was not. */
export function OtherNames({ id, version, name, names, writes }: { id: string; version: number; name: string; names: string[]; writes: boolean }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const leave = useMutation({
    mutationFn: (other: string) => api('POST', '/api/inventory/devices/same', { id, version, other: { name: other }, same: false }),
    onSettled: () => queries.invalidateQueries({ queryKey: ['inventory'] }),
  });
  if (!names.length) return null;
  return (
    <Card title={t(`${K}.names`)}>
      <Refused error={leave.error} />
      <ul className="space-y-2 text-sm">
        {names.map((other) => (
          <li key={other} className="flex flex-wrap items-center justify-between gap-2">
            <span className="break-words">{other}</span>
            {writes && <Confirm trigger={t(`${K}.takeOff`)} label={t(`${K}.takeOffOne`, { name: other })} title={t(`${K}.takeOffText`, { name, other })} confirm={t(`${K}.takeOff`)} cancel={t('inventory.cancel')} busy={leave.isPending} onConfirm={() => leave.mutate(other)} />}
          </li>
        ))}
      </ul>
    </Card>
  );
}
