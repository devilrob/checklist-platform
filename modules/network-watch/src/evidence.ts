/** What the daily checklist takes from this module when it is sent. */
import type { Evidence, EvidenceSource, EvidenceTable } from '@platform/core';
import { and, desc, eq, gt } from 'drizzle-orm';
import { runCheck } from './check.js';
import type { Check, Finding, PowerDevice, Reading } from './model.js';
import { checks } from './schema.js';

/** A checklist takes network and power one after the other: they share one reading. */
const SHARED_MS = 60_000;

const NOT_CONNECTED = 'LibreNMS is not connected, so this could not be verified.';
const FAILED: Record<string, string> = {
  unauthorized: 'LibreNMS refused the access token.',
  certificate: 'The LibreNMS certificate was not accepted.',
  unreachable: 'LibreNMS could not be reached.',
  bad_response: 'LibreNMS gave an answer that could not be used.',
  empty_scope: 'No device is in the scope of the checks.',
  no_power_group: 'The PDU and UPS group was not found in LibreNMS.',
  not_configured: NOT_CONNECTED,
};
const unverified = (reason?: string, at = new Date().toISOString()): Evidence => ({
  status: 'unverified', summary: `${(reason && FAILED[reason]) || NOT_CONNECTED} It was not verified.`, lines: [], at,
});

async function latest(context: Parameters<EvidenceSource['capture']>[0], requestedBy: string): Promise<Check | null> {
  const [recent] = await context.db.select().from(checks)
    .where(and(eq(checks.orgId, context.orgId), gt(checks.at, new Date(Date.now() - SHARED_MS))))
    .orderBy(desc(checks.at)).limit(1);
  if (recent) return { id: recent.id, at: recent.at.toISOString(), requestedBy: recent.requestedBy, network: recent.network, power: recent.power };
  return runCheck(context.db, context.secrets, context.orgId, requestedBy);
}

const finding = (item: Finding) => `${item.name}: ${{ down: 'down', stale: 'no recent data', availability: `availability ${item.availability?.toFixed(2)}%` }[item.state]}`;

const fahrenheit = (celsius: number) => Math.round((celsius * 9 / 5 + 32) * 10) / 10;
const said = (value: Reading, unit: '°F' | '%') => {
  if (value.state === 'unsupported') return 'no sensor';
  if (value.state === 'down') return 'device down';
  if (value.value === null || value.state === 'unread') return 'could not be read';
  if (value.state === 'stale') return 'old reading';
  return `${unit === '°F' ? fahrenheit(value.value) : value.value} ${unit}`;
};
const WORD = { ok: 'OK', warning: 'warning', critical: 'critical', unverified: 'not verified', unsupported: 'no sensor' } as const;
const stateOf = (device: PowerDevice) => (device.batteryDead ? 'battery dead' : WORD[device.status]);
const parts = ({ temperature, humidity, charge }: PowerDevice) => [
  ...(temperature ? [{ label: 'temperature', value: temperature, unit: '°F' as const }] : []), ...(humidity ? [{ label: 'humidity', value: humidity, unit: '%' as const }] : []),
  ...(charge ? [{ label: 'charge', value: charge, unit: '%' as const }] : []),
];
const crossed = (value: Reading) => value.state === 'warning' || value.state === 'critical';
const placed = (device: PowerDevice) => `${device.name}${device.location && ` (${device.location})`}`;
const powerLine = (device: PowerDevice) =>
  `${placed(device)}: ${[stateOf(device), ...parts(device).map(({ label, value, unit }) => `${label} ${said(value, unit)}${crossed(value) ? ` (${value.state})` : ''}`)].join(', ')}`;
const powerRow = (device: PowerDevice): EvidenceTable['rows'][number] => {
  const cell = (value: Reading | undefined, unit: '°F' | '%') => ({ text: value ? said(value, unit) : '-', ...(value && crossed(value) && { tone: value.state === 'critical' ? 'bad' as const : 'warning' as const }) });
  return [{ text: device.name }, { text: device.location || '-' }, cell(device.temperature, '°F'), cell(device.humidity, '%'), cell(device.charge, '%'), { text: stateOf(device), tone: device.status === 'critical' ? 'bad' : 'warning' }];
};

export const evidence: EvidenceSource[] = [
  {
    id: 'network',
    moduleId: 'network-watch',
    async capture(context, requestedBy) {
      const check = await latest(context, requestedBy);
      if (!check) return unverified();
      const { network } = check;
      if (network.status === 'unavailable') return unverified(network.reason, check.at);
      return {
        status: network.status === 'healthy' ? 'ok' : 'attention',
        figures: [
          { label: 'Watched', value: network.assessed }, { label: 'Online', value: Math.max(0, network.assessed - network.down - network.stale) },
          { label: 'Down', value: network.down }, { label: 'No recent data', value: network.stale },
        ],
        summary: `${network.assessed} switches and firewalls watched: ${network.down} down, ${network.stale} without recent data, ${network.lowAvailability} below the availability limit.`,
        lines: network.findings.map(finding),
        at: check.at,
      };
    },
  },
  {
    id: 'power',
    moduleId: 'network-watch',
    async capture(context, requestedBy) {
      const check = await latest(context, requestedBy);
      if (!check) return unverified();
      const { power } = check;
      if (power.status === 'unavailable') return unverified(power.reason, check.at);
      if (power.status === 'empty') return { status: 'unverified', summary: 'No PDU or UPS was found, so nothing was verified.', lines: [], at: check.at };
      const status = power.status === 'ok' ? 'ok' : power.status === 'unverified' ? 'unverified' : 'attention';
      const totals = (['critical', 'warning', 'unverified', 'unsupported'] as const).flatMap((state) => {
        const found = power.devices.filter((device) => device.status === state).length;
        return found ? [`${found} ${{ critical: 'critical', warning: 'with a warning', unverified: 'not verified', unsupported: 'without a sensor' }[state]}`] : [];
      });
      const wrong = power.devices.filter((device) => device.status !== 'ok' && device.status !== 'unsupported');
      const without = power.devices.filter((device) => device.status === 'unsupported');
      return {
        status,
        summary: `${power.devices.length} PDU and UPS devices read: ${totals.join(', ') || 'all OK'}.`,
        // Only what needs a look is listed; the totals say how many were read.
        figures: [
          { label: 'Devices', value: power.devices.length },
          ...(['ok', 'warning', 'critical', 'unverified', 'unsupported'] as const).map((state) => ({
            label: { ok: 'OK', warning: 'Warning', critical: 'Critical', unverified: 'Not verified', unsupported: 'No sensor' }[state], value: power.devices.filter((device) => device.status === state).length,
          })),
        ],
        lines: wrong.map(powerLine),
        table: {
          columns: [{ label: 'Device', share: 5 }, { label: 'Closet', share: 3 }, { label: 'Temperature', share: 3 }, { label: 'Humidity', share: 3 }, { label: 'UPS charge', share: 3 }, { label: 'State', share: 3 }],
          rows: wrong.map(powerRow),
        },
        ...(without.length && { notes: [`No sensor in LibreNMS: ${without.map(placed).join(', ')}. LibreNMS answers but has no temperature, humidity or charge for them. Check that each one has its probe connected and that LibreNMS has discovered it.`] }),
        at: check.at,
      };
    },
  },
];
