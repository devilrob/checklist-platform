import { describe, expect, it } from 'vitest';
import { CONNECTOR_DEFAULTS, CONNECTOR_SCHEMAS } from '../src/connector-model.js';
import { ConnectorError, type Http, type HttpRequest } from '../src/connectors/http.js';
import { manageEngineComputer } from '../src/connectors/manage-engine.js';
import { intune, intuneDevices } from '../src/connectors/microsoft.js';
import { givenBy } from '../src/known.js';
import type { SourceRecord } from '../src/model.js';
import { parseRows } from '../src/records.js';
import { type Candidate, dueOf, fromBytes, fromManagedDevice, fromSummary } from '../src/technical.js';

/** Shaped as the documentation of each system shows it; no real server was asked. */
const SUMMARY = {
  computer_os_summary: { os_name: 'Windows 11', os_cd_key: 'KEEP-OUT' },
  computer_hardware_summary: { device_manufacturer: 'Dell', device_model: 'Latitude', device_type: 'Laptop', warranty_expiry_date: 'Nov 30, 2029', processor: 'Example CPU @ 2.10GHz', product_number: '--', memory: '16289', serial_number: 'SN-1' },
  computer_disk_summary: { free_space: '218', total_size: '298' },
};

describe('what each system says of one computer', () => {
  it('reads the summary of Endpoint Central, and keeps only what it needs', () => {
    const { data, names } = fromSummary(SUMMARY);
    expect(data).toEqual({ cpu: 'Example CPU @ 2.10GHz', ram: '16 GB', disk: '298 GB', serial: 'SN-1', maker: 'Dell', model: 'Latitude', warranty: '2029-11-30' });
    expect(names).toContain('computer_hardware_summary.memory');
    expect(JSON.stringify(names)).not.toMatch(/Dell|KEEP-OUT|16289/);
  });

  it('takes nothing for what it does not know, and keeps a size that says its unit', () => {
    expect(fromSummary({ computer_hardware_summary: { device_manufacturer: '--', memory: '8 GB', warranty_expiry_date: '--', serial_number: 'N/A' }, computer_disk_summary: { total_size: '0' } }).data).toEqual({ ram: '8 GB' });
    expect(fromSummary({ other: { thing: 1 } })).toEqual({ data: {}, names: ['other.thing'] });
  });

  it('reads one device of Intune, whose zeros mean unknown', () => {
    expect(fromManagedDevice({ '@odata.context': 'x', id: '1', physicalMemoryInBytes: 17_179_869_184, totalStorageSpaceInBytes: 1_099_511_627_776, ethernetMacAddress: null, wiFiMacAddress: 'AABB', manufacturer: 'HP', model: '', serialNumber: 'S' }))
      .toEqual({ data: { ram: '16 GB', disk: '1 TB', serial: 'S', maker: 'HP', mac: 'AABB' }, names: ['id', 'physicalMemoryInBytes', 'totalStorageSpaceInBytes', 'ethernetMacAddress', 'wiFiMacAddress', 'manufacturer', 'model', 'serialNumber'] });
    expect([fromBytes('0'), fromBytes(''), fromBytes('536870912')]).toEqual(['', '', '512 MB']);
  });
});

function fake(answer: (url: URL) => { status?: number; body: unknown }) {
  const calls: HttpRequest[] = [];
  const http: Http = async (call) => { calls.push(call); const url = new URL(call.url); const { status = 200, body } = url.host === 'login.microsoftonline.com' ? { body: { access_token: 't' } } : answer(url); return { status, body: JSON.stringify(body) }; };
  return { http, calls };
}

describe('asking about one computer', () => {
  const settings = { ...CONNECTOR_DEFAULTS.manageEngine, baseUrl: 'https://me.example.test:8383' };

  it('only reads, by the number of the computer', async () => {
    const { http, calls } = fake(() => ({ body: { status: 'success', message_response: { compdetailssummary: SUMMARY } } }));
    expect((await manageEngineComputer(settings, 'the-token', http, '30&x=1')).data.ram).toBe('16 GB');
    expect(calls[0]!.method ?? 'GET').toBe('GET');
    expect(calls[0]!.url).toBe('https://me.example.test:8383/api/1.4/inventory/compdetailssummary?resid=30%26x%3D1');
  });

  it('says why it was refused, without the token', async () => {
    const { http } = fake(() => ({ body: { status: 'error', error_code: '1010', error_description: 'the-token is not authorized' } }));
    const error = await manageEngineComputer(settings, 'the-token', http, '1').catch((reason: unknown) => reason);
    expect(error).toBeInstanceOf(ConnectorError);
    expect((error as Error).message).toContain('error 1010');
    expect((error as Error).message).not.toContain('the-token');
  });

  it('signs in to Intune once for all of them', async () => {
    const { http, calls } = fake(() => ({ body: { physicalMemoryInBytes: 8_589_934_592 } }));
    const one = await intuneDevices({ ...CONNECTOR_DEFAULTS.intune, tenantId: 't', clientId: 'c' }, 's', http);
    expect([(await one('a')).data.ram, (await one('b')).data.ram]).toEqual(['8 GB', '8 GB']);
    expect(calls.filter((call) => call.url.includes('/token'))).toHaveLength(1);
    expect(calls.at(-1)!.url).toMatch(/managedDevices\/b\?\$select=.*physicalMemoryInBytes/);
  });
});

it('keeps what the list of Intune says of the hardware apart from what a device is taken for', async () => {
  const { http } = fake(() => ({ body: { value: [{ id: 'ref-1', deviceName: 'LPT-1', operatingSystem: 'Windows', manufacturer: 'HP', model: 'EliteBook', serialNumber: 'S1', totalStorageSpaceInBytes: 274_877_906_944 }] } }));
  const [record] = parseRows('intune', await intune({ ...CONNECTOR_DEFAULTS.intune, tenantId: 't', clientId: 'c' }, 's', http)).records;
  expect(record).toMatchObject({ name: 'LPT-1', ref: 'ref-1', model: '', manufacturer: '', technical: { maker: 'HP', model: 'EliteBook', disk: '256 GB' } });
  expect(parseRows('ad', [{ Name: 'PC-1' }]).records[0]).not.toHaveProperty('ref');
});

it('stays off for a connection saved before it existed', () => {
  const saved = { enabled: true, baseUrl: 'https://me.example.test', verifyTls: true, trustedCa: '' };
  expect(CONNECTOR_SCHEMAS.manageEngine.parse(saved)).toMatchObject({ enabled: true, technical: false });
});

describe('which value is shown', () => {
  const record = (more: Partial<SourceRecord>): SourceRecord => ({ name: 'A', display: 'A', fqdn: '', os: '', osVersion: '', ips: [], lastSeen: '', user: '', type: '', model: '', manufacturer: '', serial: '', assetTag: '', ...more });
  const facts = { data: { ram: '16 GB', maker: 'Dell' }, at: '2026-12-01T00:00:00.000Z' };

  it('names the system and the day it was asked, and falls back on the other system', () => {
    const template = { systems: ['manageEngine' as const, 'intune' as const], fields: [{ field: 'ram', from: 'manageEngine' as const }, { field: 'maker', from: 'intune' as const }, { field: 'cpu', from: 'manageEngine' as const }, { field: 'disk', from: 'each' as const }] };
    expect(givenBy(template, { manageEngine: record({ facts }), intune: record({ technical: { maker: 'HP' } }) })).toEqual({ ram: { value: '16 GB', system: 'manageEngine', at: facts.at }, maker: { value: 'HP', system: 'intune' } });
    expect(givenBy(template, { manageEngine: record({ facts }) }).maker).toEqual({ value: 'Dell', system: 'manageEngine', at: facts.at });
  });
});

describe('which computers are asked about', () => {
  const now = new Date('2026-12-29T06:00:00Z');
  const ago = (days: number) => new Date(now.getTime() - days * 86_400_000);
  const template = { systems: ['manageEngine' as const], fields: [{ field: 'ram', from: 'manageEngine' as const }] };
  const candidate = (id: string, more: Partial<Candidate> = {}): Candidate => ({ id, key: id, state: 'active', template, fact: null, ...more });
  const refs = new Map(['new', 'fresh', 'old', 'older', 'failed', 'again', 'out', 'typed'].map((name) => [name, `r-${name}`]));

  it('takes the new ones and the old ones, the longest waiting first', () => {
    const fact = (name: string, read: number | null, tried: number) => ({ ref: `r-${name}`, readAt: read === null ? null : ago(read), triedAt: ago(tried) });
    const list = [
      candidate('old', { fact: fact('old', 31, 31) }), candidate('fresh', { fact: fact('fresh', 5, 5) }), candidate('older', { fact: fact('older', 60, 40) }), candidate('failed', { fact: fact('failed', null, 0.2) }),
      candidate('new'), candidate('again', { fact: { ...fact('again', 1, 1), ref: 'another' } }), candidate('out', { state: 'retired' }), candidate('unknown'),
      candidate('typed', { template: { systems: ['manageEngine'], fields: [{ field: 'ram', from: 'each' }] } }),
    ];
    expect(dueOf(list, refs, 'manageEngine', now).map((entry) => entry.id)).toEqual(['new', 'again', 'older', 'old']);
    expect(dueOf([candidate('new')], refs, 'intune', now)).toEqual([]);
  });
});
