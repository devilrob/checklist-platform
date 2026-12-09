import { api, Card, Field, Page, Select, Table } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Device } from '../model.js';
import { Problem, when } from './common.js';

/** Every device with why it is watched or not. Also used to preview rules before saving them. */
export function DeviceList({ devices }: { devices: Device[] }) {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [show, setShow] = useState<'all' | 'watched' | 'excluded'>('all');
  const wanted = search.trim().toLowerCase();
  const rows = devices.filter((device) =>
    (show === 'all' || (device.role === 'excluded') === (show === 'excluded'))
    && `${device.name} ${device.hostname} ${device.ip ?? ''} ${device.location}`.toLowerCase().includes(wanted));
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('network.search')} value={search} onChange={(e) => setSearch(e.target.value)} />
        <Select label={t('network.show')} value={show} onChange={(e) => setShow(e.target.value as typeof show)}>
          <option value="all">{t('network.all')}</option>
          <option value="watched">{t('network.watched')}</option>
          <option value="excluded">{t('network.excluded')}</option>
        </Select>
      </div>
      <p className="text-sm opacity-70">{t('network.shown', { count: rows.length })}</p>
      <Table headings={[t('network.device'), t('network.location'), t('network.role.title'), t('network.reason'), 'ID']}>
        {rows.slice(0, 500).map((device) => (
          <tr key={`${device.id}-${device.hostname}`} className="border-t border-slate-200 dark:border-slate-800">
            <td className="p-2">{device.name}<span className="block text-sm opacity-70">{device.hostname}{device.ip && ` · ${device.ip}`}</span></td>
            <td className="p-2">{device.location}</td>
            <td className="p-2">{t(`network.role.${device.role}`)}</td>
            <td className="p-2">{t(`network.rule.${device.rule}`)}</td>
            <td className="p-2">{device.id}</td>
          </tr>
        ))}
      </Table>
    </div>
  );
}

export function DevicesPage() {
  const { t, i18n } = useTranslation();
  const list = useQuery({ queryKey: ['network', 'devices'], queryFn: () => api<{ at: string | null; devices: Device[] }>('GET', '/api/network/devices') });
  return (
    <Page title={t('network.devices')}>
      <Link to="/network" className="underline">{t('network.back')}</Link>
      <Problem error={list.error} />
      {list.data && (
        <Card>
          <p className="text-sm opacity-70">{t('network.listedAt')}: {when(list.data.at, i18n.language)}</p>
          <DeviceList devices={list.data.devices} />
        </Card>
      )}
    </Page>
  );
}
