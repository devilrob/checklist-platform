import { api, Tile, TileGap } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { Overview } from '../model.js';

export function Widget() {
  const { t, i18n } = useTranslation();
  const data = useQuery({ queryKey: ['home', 'network'], queryFn: () => api<Overview>('GET', '/api/network/overview'), refetchInterval: 60_000 });
  if (!data.data) return <TileGap href="/network" title={t('network.widget.title')} failed={data.isError} />;
  const { configured, latest, old } = data.data;
  if (!configured || !latest) return <Tile href="/network" title={t('network.widget.title')} value="—" state={t('network.widget.none')} />;
  const note = t('network.widget.note', { at: new Date(latest.at).toLocaleString(i18n.language) });
  // What an old check said is not how things are now.
  if (old) return <Tile href="/network" title={t('network.widget.title')} tone="warn" value="—" state={t('network.widget.old')} note={note} />;
  const network = latest.network.status;
  const power = latest.power.status;
  const powerBad = ['critical', 'warning', 'unverified', 'unavailable'].includes(power);
  const tone = network === 'unavailable' || power === 'critical' ? 'bad' : network === 'attention' || powerBad ? 'warn' : 'good';
  return (
    <Tile href="/network" title={t('network.widget.title')} tone={tone}
      value={t(`network.widget.network.${network}`)}
      state={powerBad ? t('network.widget.power') : power === 'ok' ? t('network.widget.powerOk') : t('network.widget.powerNone')}
      note={note} />
  );
}
