import { ACTION_PRIMARY, api, Button, ChoiceTile, EmptyState, Icon, Notice, Page, Table, Split } from '@platform/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Overview } from '../model.js';
import { Badge, CheckNotices, itemKey, KIND_ICON, Problem, Tabs, useIssueText, useOverview, when } from './common.js';
import { DevicePanel, useOpen } from './device.js';

type Area = 'all' | 'network' | 'power';

function Board({ data, latest, permissions }: { data: Overview; latest: NonNullable<Overview['latest']>; permissions: string[] }) {
  const { t, i18n } = useTranslation();
  const text = useIssueText();
  const { open, show } = useOpen('/network');
  const [area, setArea] = useState<Area>('all');
  const { network, power } = latest;
  const rows = data.attention.filter((item) => area === 'all' || item.area === area);
  const wrong = (of: Area) => data.attention.filter((item) => item.area === of).length;
  const fine = {
    network: data.old || network.status === 'unavailable' ? t('network.standing.unverified') : t('network.fine', { ok: network.assessed - wrong('network'), total: network.assessed }),
    power: data.old || power.status === 'unavailable' ? t('network.standing.unverified') : power.status === 'empty' ? t('network.noPower') : t('network.fine', { ok: power.devices.filter((device) => device.status === 'ok').length, total: power.devices.length }),
  };
  const verified = !data.old && (area === 'power' || network.status !== 'unavailable') && (area === 'network' || (power.status !== 'unavailable' && power.status !== 'empty'));
  // A device without a sensor is not a problem to look at, but nothing says that it is well.
  const noSensor = area === 'network' ? 0 : power.devices.filter((device) => device.status === 'unsupported').length;
  return (
    <>
      <CheckNotices overview={data} permissions={permissions} />
      <div role="group" aria-label={t('network.show')} className="grid gap-3 sm:grid-cols-3">
        <ChoiceTile icon="bell" pressed={area === 'all'} onClick={() => setArea('all')}><strong className="block">{t('network.everything')}</strong><span className="text-sm">{t('network.toLook', { count: data.attention.length })}</span></ChoiceTile>
        <ChoiceTile icon="switch" pressed={area === 'network'} onClick={() => setArea('network')}><strong className="block">{t('network.areas.network')}</strong><span className="text-sm">{fine.network}</span></ChoiceTile>
        <ChoiceTile icon="power" pressed={area === 'power'} onClick={() => setArea('power')}><strong className="block">{t('network.areas.power')}</strong><span className="text-sm">{fine.power}</span></ChoiceTile>
      </div>
      <Split name="network-watch.now" open={Boolean(open)}>
        <div className="min-w-0 space-y-3">
          {rows.length === 0 && (verified && noSensor === 0
            ? <Notice tone="success">{t('network.allFine')}</Notice>
            : <Notice tone="info">{t('network.nothingKnown')}</Notice>)}
          {rows.length > 0 && (
            <section aria-label={t('network.attention')} className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="pb-2 text-base font-semibold">{t('network.attention')}</h2>
              <Table headings={[t('network.device'), t('network.whatIsWrong'), t('network.closet'), t('network.sinceWhen')]}>
                {rows.map((item) => {
                  const key = itemKey(item);
                  return (
                    <tr key={`${item.area}:${key}`} className={key === open ? 'bg-blue-50 dark:bg-blue-950/50' : undefined}>
                      <td>
                        <span className="flex items-center gap-3">
                          <Icon name={KIND_ICON[item.kind]} className="h-6 w-6 shrink-0" />
                          <span><button type="button" className="text-left font-semibold break-words text-blue-700 underline dark:text-blue-300" aria-expanded={key === open} onClick={() => show(key)}>{item.name}</button><span className="block text-xs opacity-80">{t(`network.role.${item.kind}`)}</span></span>
                        </span>
                      </td>
                      <td><span className="flex flex-wrap items-center gap-2"><Badge state={item.severity} label={t(`network.standing.${item.severity}`)} /> <span>{item.issues.map(text).join(' · ')}</span></span></td>
                      <td>{item.location || '—'}</td>
                      <td>{item.since ? t(item.known ? 'network.at' : 'network.before', { at: when(item.since, i18n.language) }) : '—'}</td>
                    </tr>
                  );
                })}
              </Table>
            </section>
          )}
          {network.availabilityNotReported > 0 && area !== 'power' && <p className="text-sm opacity-80">{t('network.noAvailability', { count: network.availabilityNotReported })}</p>}
          {noSensor > 0 && <p className="text-sm opacity-80">{t('network.noSensor', { count: noSensor })}</p>}
          {power.unrecognized > 0 && area !== 'network' && <p className="text-sm opacity-80">{t('network.unrecognized', { count: power.unrecognized })}</p>}
        </div>
        {open && <DevicePanel key={open} id={open} permissions={permissions} onClose={() => show('')} />}
      </Split>
    </>
  );
}

export function NowPage({ permissions }: { permissions: string[] }) {
  const { t, i18n } = useTranslation();
  const queries = useQueryClient();
  const overview = useOverview();
  const check = useMutation({
    mutationFn: () => api('POST', '/api/network/checks'),
    onSettled: () => queries.invalidateQueries({ queryKey: ['network'] }),
  });
  const data = overview.data;
  const latest = data?.latest;
  const button = data?.configured && permissions.includes('network.check') && <Button onClick={() => check.mutate()} busy={check.isPending}>{t('network.checkNow')}</Button>;
  const canConnect = permissions.includes('network.settings');
  return (
    <Page wide title={t('network.title')} actions={latest && button}>
      <Tabs permissions={permissions} current="/network" />
      <Problem error={overview.error ?? check.error} />
      {data && !data.configured && (
        <EmptyState
          text={t('network.notConfigured')} note={canConnect ? undefined : t('network.askAdmin')}
          action={canConnect ? <Link to="/network/settings" className={ACTION_PRIMARY}>{t('network.step.cta')}</Link> : undefined}
        />
      )}
      {data?.configured && !latest && <EmptyState text={t('network.noChecks')} action={button || undefined} />}
      {data && latest && (
        <>
          <p className="text-sm opacity-80">{t('network.lastCheck', { at: when(latest.at, i18n.language) })} {t('network.every')}</p>
          <Board data={data} latest={latest} permissions={permissions} />
        </>
      )}
    </Page>
  );
}
