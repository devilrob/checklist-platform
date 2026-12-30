import { ChoiceTile, EmptyState, Notice, Page, Pill, SidePanel, Split } from '@platform/ui';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { PowerDevice, Reading } from '../model.js';
import { Badge, CheckNotices, Problem, ReadingText, Tabs, useOverview, when } from './common.js';
import { useOpen } from './device.js';

type What = 'temperature' | 'humidity' | 'charge';
interface Closet {
  name: string;
  devices: PowerDevice[];
  status: PowerDevice['status'];
  readings: Partial<Record<What, Reading>>;
}

const RANK: Record<PowerDevice['status'], number> = { critical: 0, warning: 1, unverified: 2, unsupported: 3, ok: 4 };
const ORDER: Record<Reading['state'], number> = { down: 0, critical: 1, warning: 2, stale: 3, unread: 3, ok: 4, unsupported: 5 };

/** The reading that says most about a closet: the worst; among equals, the hottest, the most humid or the emptiest battery. */
function worst(devices: PowerDevice[], what: What): Reading | undefined {
  const further = (a: Reading, b: Reading) => (what === 'charge' ? (a.value ?? 0) - (b.value ?? 0) : (b.value ?? 0) - (a.value ?? 0));
  return devices.flatMap((device) => device[what] ?? []).sort((a, b) => ORDER[a.state] - ORDER[b.state] || further(a, b))[0];
}

export function closetsOf(devices: PowerDevice[]): Closet[] {
  return [...new Set(devices.map((device) => device.location))].map((name): Closet => {
    const own = devices.filter((device) => device.location === name);
    const readings = Object.fromEntries((['temperature', 'humidity', 'charge'] as const).flatMap((what) => {
      const reading = worst(own, what);
      return reading ? [[what, reading]] : [];
    }));
    return { name, devices: own, readings, status: own.map((device) => device.status).sort((a, b) => RANK[a] - RANK[b])[0]! };
  }).sort((a, b) => RANK[a.status] - RANK[b.status] || a.name.localeCompare(b.name));
}

export function ClosetsPage({ permissions }: { permissions: string[] }) {
  const { t, i18n } = useTranslation();
  const overview = useOverview();
  const { open, show } = useOpen('/network/closets');
  const [only, setOnly] = useState(false);
  const latest = overview.data?.latest;
  const all = closetsOf(latest?.power.devices ?? []);
  const wrong = all.filter((closet) => closet.status !== 'ok' && closet.status !== 'unsupported');
  const shown = only ? wrong : all;
  // The one without a name has a key of its own, so that it can be opened too.
  const keyOf = (closet: Closet) => closet.name || '-';
  const current = all.find((closet) => keyOf(closet) === open);
  const name = (closet: Closet) => closet.name || t('network.noCloset');
  return (
    <Page wide title={t('network.title')}>
      <Tabs permissions={permissions} current="/network/closets" />
      <Problem error={overview.error} />
      {overview.data && <CheckNotices overview={overview.data} permissions={permissions} />}
      {overview.data && all.length === 0 && <EmptyState text={t('network.noPowerYet')} />}
      {all.length > 0 && latest && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Pill pressed={!only} onClick={() => setOnly(false)}>{t('network.all')} ({all.length})</Pill>
            <Pill pressed={only} onClick={() => setOnly(true)}>{t('network.withProblems')} ({wrong.length})</Pill>
            <span className="text-sm opacity-80">{t('network.lastCheck', { at: when(latest.at, i18n.language) })}</span>
          </div>
          <Split name="network-watch.closets" open={Boolean(current)}>
            {shown.length === 0 && (overview.data?.old || all.some((closet) => closet.status !== 'ok') ? <Notice tone="info">{t('network.nothingKnown')}</Notice> : <Notice tone="success">{t('network.closetsFine')}</Notice>)}
            {shown.length > 0 && (
              <div role="group" aria-label={t('network.closets')} className="grid min-w-0 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(17rem,1fr))]">
                {shown.map((closet) => (
                  <ChoiceTile key={keyOf(closet)} icon="inspections" pressed={current === closet} onClick={() => show(keyOf(closet))}>
                    <span className="flex flex-wrap items-center gap-2"><strong className="break-words">{name(closet)}</strong><Badge state={closet.status} label={t(`network.power.${closet.status}`)} /></span>
                    <span className="mt-1 block space-y-0.5 text-sm">
                      {(['temperature', 'humidity', 'charge'] as const).filter((what) => closet.readings[what]).map((what) => <span key={what} className="block">{t(`network.${what}`)}: <strong><ReadingText what={what} reading={closet.readings[what]} /></strong></span>)}
                    </span>
                  </ChoiceTile>
                ))}
              </div>
            )}
            {current && (
              <SidePanel key={open} label={`${t('network.closet')}: ${name(current)}`} icon="inspections" title={name(current)} close={t('network.close')} onClose={() => show('')}>
                {current.devices.map((device) => (
                  <section key={device.deviceId} className="space-y-2 rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-800">
                    <h3 className="flex flex-wrap items-center gap-2 font-semibold">
                      <Link to="/network/devices" search={{ open: device.deviceId } as never} className="break-all underline">{device.name}</Link>
                      <Badge state={device.status} label={t(device.batteryDead ? 'network.batteryDead' : `network.power.${device.status}`)} />
                    </h3>
                    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                      {(['temperature', 'humidity', 'charge'] as const).filter((what) => device[what]).map((what) => (
                        <div key={what} className="contents"><dt className="opacity-80">{t(`network.${what}`)}</dt><dd><ReadingText what={what} reading={device[what]} /></dd></div>
                      ))}
                    </dl>
                  </section>
                ))}
              </SidePanel>
            )}
          </Split>
        </>
      )}
    </Page>
  );
}
