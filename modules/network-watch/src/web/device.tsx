import { ACTION_SECONDARY, api, Button, Notice, SidePanel } from '@platform/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { Rules } from '../model.js';
import { Badge, deviceUrl, itemsOf, KIND_ICON, measure, Problem, ReadingText, standingOf, useDevices, useIssueText, useOverview, when } from './common.js';

/** What is open beside a list, kept in the address; closing gives the focus back to what opened it. */
export function useOpen(to: string) {
  const navigate = useNavigate();
  const { open = '', ...search } = useSearch({ strict: false }) as Record<string, string>;
  const opener = useRef<HTMLElement | null>(null);
  const show = (key: string) => {
    if (key) opener.current = document.activeElement as HTMLElement | null;
    void navigate({ to, search: { ...search, ...(key && { open: key }) } as never, replace: true });
    if (!key) opener.current?.focus();
  };
  return { open: String(open), show };
}

export function DevicePanel({ id, permissions, onClose }: { id: string; permissions: string[]; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const queries = useQueryClient();
  const text = useIssueText();
  const overview = useOverview();
  const devices = useDevices();
  const item = devices.data && itemsOf(devices.data.devices, overview.data).find((entry) => entry.key === id);
  const { device, power } = item ?? {};
  const excluded = device?.rule === 'excluded_id';
  const watch = useMutation({
    mutationFn: async () => {
      const rules = await api<Rules>('GET', '/api/network/rules');
      const others = rules.excludedDeviceIds.filter((entry) => entry !== item!.id);
      await api('PUT', '/api/network/rules', { ...rules, excludedDeviceIds: excluded ? others : [...others, item!.id] });
      // The lists come from the last check, so without one nothing would seem to change.
      if (permissions.includes('network.check')) await api('POST', '/api/network/checks');
    },
    onSettled: () => queries.invalidateQueries({ queryKey: ['network'] }),
  });
  const canChange = item?.id && !power && permissions.includes('network.settings') && (excluded || device?.role === 'switch' || device?.role === 'firewall');
  const standing = item && standingOf(item, overview.data);
  const facts = item ? [
    ['closet', power?.location || device?.location], ['ip', item.ip], ['hostname', item.hostname],
    ['lastData', device && when(device.lastPoll, i18n.language)],
    ['availability', device?.availability != null && measure('availability', device.availability)],
    ['reason', device && !power && t(`network.rule.${device.rule}`)],
  ].filter((fact): fact is [string, string] => Boolean(fact[1])) : [];
  const title = item?.name ?? t('network.device');
  return (
    <SidePanel
      label={`${t('network.device')}: ${title}`} icon={item && item.kind !== 'excluded' ? KIND_ICON[item.kind] : 'network'} title={title}
      {...(item && { subtitle: t(`network.role.${item.kind}`) })} close={t('network.close')} onClose={onClose}
    >
      <Problem error={devices.error ?? overview.error} />
      {devices.data && !item && <Notice tone="info">{t('network.gone')}</Notice>}
      {item && standing && (
        <>
          <p><Badge state={standing} label={t(`network.standing.${standing}`)} /></p>
          {item.attention.map((entry) => (
            <section key={entry.area} className="space-y-2 rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-800">
              <h3 className="font-semibold">{t('network.whatIsWrong')}</h3>
              <ul className="space-y-2">
                {entry.issues.map((issue) => (
                  <li key={issue.what}>
                    <p className="font-medium">{text(issue)}</p>
                    <p className="opacity-80">{t(`network.advice.${issue.what === 'temperature' || issue.what === 'humidity' || issue.what === 'charge' ? (issue.state === 'stale' || issue.state === 'unread' ? 'reading' : issue.what) : issue.what}`)}</p>
                  </li>
                ))}
              </ul>
              {entry.since && <p className="opacity-80">{t(entry.known ? 'network.since' : 'network.sinceAtLeast', { at: when(entry.since, i18n.language) })}</p>}
            </section>
          ))}
          {power && (
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              {(['temperature', 'humidity', 'charge'] as const).filter((what) => power[what]).map((what) => (
                <div key={what} className="contents"><dt className="opacity-80">{t(`network.${what}`)}</dt><dd className="font-semibold"><ReadingText what={what} reading={power[what]} /></dd></div>
              ))}
            </dl>
          )}
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 border-t border-slate-200 pt-3 text-sm dark:border-slate-800">
            {facts.map(([name, value]) => <div key={name} className="contents"><dt className="opacity-80">{t(`network.${name}`)}</dt><dd className="break-words">{value}</dd></div>)}
          </dl>
          <Problem error={watch.error} />
          <div className="flex flex-wrap gap-2">
            {item.id && overview.data?.url && <a className={ACTION_SECONDARY} href={deviceUrl(overview.data.url, item.id)} target="_blank" rel="noreferrer">{t('network.openLibre')}</a>}
            {canChange && <Button variant="secondary" busy={watch.isPending} onClick={() => { if (excluded || window.confirm(t('network.confirmStop', { name: item.name }))) watch.mutate(); }}>{t(excluded ? 'network.watchAgain' : 'network.stopWatching')}</Button>}
          </div>
        </>
      )}
    </SidePanel>
  );
}
