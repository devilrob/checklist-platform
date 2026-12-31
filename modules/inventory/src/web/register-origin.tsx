import { ACTION_SECONDARY, api, Button, Card, Confirm, Notice, StepItem, StepList, useToast } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type DevicePage, type Leaving, type Origin, ORIGINS } from '../register.js';
import { Refused } from './register-common.js';

const K = 'inventory.register.origin';

/** The way to stop needing Location Logic, in the order that loses nothing. */
function Leave({ busy, count, onLeave }: { busy: boolean; count: number; onLeave: () => void }) {
  const { t } = useTranslation();
  const leaving = useQuery({ queryKey: ['inventory', 'origin', 'leaving'], queryFn: () => api<Leaving>('GET', '/api/inventory/origin/leaving') });
  const data = leaving.data;
  if (leaving.error) return <Refused error={leaving.error} />;
  if (!data || data.listed === null) return null;
  const brought = data.pending === 0;
  const single = data.duplicates === 0;
  const state = (done: boolean, now: boolean): 'done' | 'now' | 'later' => (done ? 'done' : now ? 'now' : 'later');
  const step = (number: number, name: string, is: 'done' | 'now' | 'later') => ({ number, state: is, stateLabel: t(`${K}.leave.${is}`), title: t(`${K}.leave.${name}`) });
  return (
    <Card title={t(`${K}.leave.title`)}>
      <p className="text-sm">{t(`${K}.leave.help`)}</p>
      <StepList label={t(`${K}.leave.title`)} stacked>
        <StepItem {...step(1, 'bring', state(brought, true))} text={brought ? t(`${K}.leave.brought`, { count: data.listed }) : t(`${K}.leave.pending`, { count: data.pending, listed: data.listed })}>
          {!brought && <Link className={ACTION_SECONDARY} to="/inventory/register" search={{ show: 'import' }}>{t(`${K}.leave.bringNow`)}</Link>}
        </StepItem>
        <StepItem {...step(2, 'check', state(single, brought))} text={single ? t('inventory.register.twice.none') : t('inventory.register.twice.open', { count: data.duplicates })}>
          {!single && <Link className={ACTION_SECONDARY} to="/inventory/register" search={{ show: 'duplicates' }}>{t('inventory.register.twice.review')}</Link>}
        </StepItem>
        <StepItem {...step(3, 'stop', state(false, brought && single))} text={t(`${K}.leave.stopHelp`)}>
          <Confirm trigger={t(`${K}.leave.stopNow`)} title={brought ? t(`${K}.leave.stopAsk`) : t(`${K}.leave.stopAnyway`, { count: data.pending })} confirm={t(`${K}.leave.stopNow`)} cancel={t('inventory.cancel')} main={brought} disabled={!count} busy={busy} onConfirm={onLeave} />
        </StepItem>
      </StepList>
    </Card>
  );
}

/** Whether the inventory is worked out from the systems, as always, or is the devices registered here. */
export function OriginChoice() {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const toast = useToast();
  const current = useQuery({ queryKey: ['inventory', 'origin'], queryFn: () => api<{ origin: Origin }>('GET', '/api/inventory/origin') });
  const devices = useQuery({ queryKey: ['inventory', 'devices', 'count'], queryFn: () => api<DevicePage>('GET', '/api/inventory/devices') });
  const [wanted, setWanted] = useState<Origin | null>(null);
  const chosen = wanted ?? current.data?.origin;
  const save = useMutation({
    mutationFn: (origin: Origin) => api('PUT', '/api/inventory/origin', { origin }),
    onSuccess: async () => { await queries.invalidateQueries({ queryKey: ['inventory'] }); setWanted(null); toast('success', t('inventory.saved')); },
  });
  const count = devices.data?.registered ?? 0;
  return (
    <div className="space-y-4">
      <Card title={t(`${K}.title`)}>
        <p className="text-sm">{t(`${K}.help`)}</p>
        <Refused error={current.error ?? devices.error ?? save.error} />
        {chosen && devices.data && (
          <>
            <fieldset disabled={save.isPending} className="space-y-3">
              <legend className="sr-only">{t(`${K}.title`)}</legend>
              {ORIGINS.map((origin) => (
                <label key={origin} className="flex items-start gap-3">
                  <input type="radio" name="inventory-origin" className="mt-1" checked={chosen === origin} disabled={origin === 'register' && !count && chosen !== 'register'} onChange={() => setWanted(origin)} />
                  <span>{t(`${K}.${origin}`)}<span className="block text-sm opacity-80">{t(`${K}.${origin}Help`)}</span></span>
                </label>
              ))}
            </fieldset>
            {count ? <p className="text-sm">{t(`${K}.registered`, { count })}</p> : <Notice tone="info">{t(`${K}.none`)}</Notice>}
            <Button busy={save.isPending} disabled={chosen === current.data?.origin} onClick={() => save.mutate(chosen)}>{t(`${K}.save`)}</Button>
          </>
        )}
      </Card>
      {current.data?.origin === 'systems' && devices.data && <Leave busy={save.isPending} count={count} onLeave={() => save.mutate('register')} />}
    </div>
  );
}
