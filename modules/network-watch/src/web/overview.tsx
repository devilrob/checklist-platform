import { api, Button, Card, EmptyState, Notice, Page, Table } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import type { Overview, PowerDevice, Reading } from '../model.js';
import { Badge, deviceUrl, fahrenheit, Problem, when } from './common.js';

function ReadingCell({ reading, unit }: { reading?: Reading; unit: 'F' | '%' }) {
  const { t } = useTranslation();
  if (!reading) return <td className="p-2">—</td>;
  const value = reading.value === null ? null : `${unit === 'F' ? fahrenheit(reading.value) : reading.value} ${unit === 'F' ? '°F' : '%'}`;
  const label = reading.state === 'ok' ? '' : t(`network.reading.${reading.state}`) + (reading.direction && reading.state !== 'stale' ? ` (${t(`network.${reading.direction}`)})` : '');
  return (
    <td className="p-2">
      <span className="mr-2">{value}</span>
      {label && <Badge state={reading.state} label={label} />}
    </td>
  );
}

function PowerTable({ devices, url }: { devices: PowerDevice[]; url: string }) {
  const { t } = useTranslation();
  return (
    <Table headings={[t('network.device'), t('network.location'), t('network.status'), t('network.temperature'), t('network.humidity'), t('network.battery')]}>
      {devices.map((device) => (
        <tr key={device.deviceId} className="border-t border-slate-200 dark:border-slate-800">
          <td className="p-2">
            <a className="underline" href={deviceUrl(url, device.deviceId)} target="_blank" rel="noreferrer">{device.name}</a>
            <span className="block text-sm opacity-70">{device.kind.toUpperCase()}</span>
          </td>
          <td className="p-2">{device.location}</td>
          <td className="p-2">
            <Badge state={device.status} label={device.batteryDead ? t('network.batteryDead') : t(`network.power.${device.status}`)} />
          </td>
          <ReadingCell reading={device.temperature} unit="F" />
          <ReadingCell reading={device.humidity} unit="%" />
          <ReadingCell reading={device.charge} unit="%" />
        </tr>
      ))}
    </Table>
  );
}

export function OverviewPage({ permissions }: { permissions: string[] }) {
  const { t, i18n } = useTranslation();
  const queries = useQueryClient();
  const overview = useQuery({ queryKey: ['network', 'overview'], queryFn: () => api<Overview>('GET', '/api/network/overview'), refetchInterval: 60_000 });
  const check = useMutation({
    mutationFn: () => api('POST', '/api/network/checks'),
    onSettled: () => queries.invalidateQueries({ queryKey: ['network'] }),
  });
  const data = overview.data;
  const latest = data?.latest;

  return (
    <Page title={t('network.title')}>
      <div className="flex flex-wrap items-center gap-3">
        {data?.configured && permissions.includes('network.check') && (
          <Button onClick={() => check.mutate()} disabled={check.isPending}>{check.isPending ? t('network.checking') : t('network.checkNow')}</Button>
        )}
        <Link to="/network/devices" className="underline">{t('network.devices')}</Link>
        {permissions.includes('network.settings') && <Link to="/network/settings" className="underline">{t('network.settings')}</Link>}
        {latest && <span className="text-sm opacity-70">{t('network.lastCheck')}: {when(latest.at, i18n.language)}</span>}
      </div>
      <Problem error={overview.error ?? check.error} />
      {data && !data.configured && (
        <EmptyState
          text={t('network.notConfigured')}
          action={permissions.includes('network.settings') ? <Link to="/network/settings" className="inline-block rounded-md bg-blue-700 px-4 py-2 text-sm font-semibold text-white no-underline">{t('network.step.cta')}</Link> : undefined}
          note={permissions.includes('network.settings') ? undefined : t('network.askAdmin')}
        />
      )}
      {data?.configured && !latest && <Notice tone="info">{t('network.noChecks')}</Notice>}

      {latest && data && (
        <>
          <Card title={t('network.network')}>
            <p>
              <Badge state={latest.network.status} label={t(`network.state.${latest.network.status}`)} />{' '}
              {latest.network.status === 'unavailable'
                ? t(`network.errors.${latest.network.reason}`)
                : t('network.summary', { assessed: latest.network.assessed, down: latest.network.down, stale: latest.network.stale, low: latest.network.lowAvailability })}
            </p>
            {latest.network.availabilityNotReported > 0 && (
              <p className="text-sm opacity-70">{t('network.noAvailability', { count: latest.network.availabilityNotReported })}</p>
            )}
            {latest.network.findings.length > 0 && (
              <Table headings={[t('network.device'), t('network.location'), t('network.status'), t('network.lastPoll')]}>
                {latest.network.findings.map((finding) => (
                  <tr key={`${finding.deviceId}-${finding.name}`} className="border-t border-slate-200 dark:border-slate-800">
                    <td className="p-2">
                      {finding.deviceId && data.url
                        ? <a className="underline" href={deviceUrl(data.url, finding.deviceId)} target="_blank" rel="noreferrer">{finding.name}</a>
                        : finding.name}
                      <span className="block text-sm opacity-70">{t(`network.role.${finding.role}`)}{finding.ip && ` · ${finding.ip}`}</span>
                    </td>
                    <td className="p-2">{finding.location}</td>
                    <td className="p-2">
                      <Badge state={finding.state} label={t(`network.finding.${finding.state}`)} />
                      {finding.state === 'availability' && ` ${finding.availability?.toFixed(2)}%`}
                    </td>
                    <td className="p-2">{when(finding.since, i18n.language)}</td>
                  </tr>
                ))}
              </Table>
            )}
          </Card>

          <Card title={t('network.powerTitle')}>
            <p>
              <Badge state={latest.power.status} label={t(`network.power.${latest.power.status}`)} />{' '}
              {latest.power.status === 'unavailable' && t(`network.errors.${latest.power.reason}`)}
              {latest.power.unrecognized > 0 && <span className="text-sm opacity-70">{t('network.unrecognized', { count: latest.power.unrecognized })}</span>}
            </p>
            {latest.power.devices.length > 0 && <PowerTable devices={latest.power.devices} url={data.url!} />}
          </Card>

          <Card title={t('network.lastDays')}>
            <Table headings={[t('network.day'), t('network.checks'), t('network.withProblems'), t('network.notVerified'), t('network.powerIssues'), t('network.maxTemperature')]}>
              {data.days.map((day) => (
                <tr key={day.day} className="border-t border-slate-200 dark:border-slate-800">
                  <td className="p-2">{day.day}</td>
                  <td className="p-2">{day.checks}</td>
                  <td className="p-2">{day.attention}</td>
                  <td className="p-2">{day.unavailable}</td>
                  <td className="p-2">{day.powerProblems}</td>
                  <td className="p-2">{day.maxTemperature === null ? '—' : `${fahrenheit(day.maxTemperature)} °F`}</td>
                </tr>
              ))}
            </Table>
          </Card>
        </>
      )}
    </Page>
  );
}
