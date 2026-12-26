import ExcelJS from 'exceljs';
import { v7Import } from '@modules/inspections/import';
import { deliver } from '@modules/inspections/job';
import { daily, frequent } from '@modules/inspections/tasks';
import { closetEnvironment, closetKey } from '@modules/network-watch/environment';
import { SecretStore, type TaskContext } from '@platform/core';
import { connect, organizations } from '@platform/db';
import { randomBytes } from 'node:crypto';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PASSWORD, startPlatform } from './harness.js';

type Platform = Awaited<ReturnType<typeof startPlatform>>;
type Client = ReturnType<Platform['client']>;
type Mail = Parameters<TaskContext['sendMail']>[0];

const TOKEN = 'test-librenms-token';
const PNG = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.from('not really a picture')]);
const now = () => new Date().toISOString();
const today = () => new Date().toISOString().slice(0, 10);
const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

/** What the fake LibreNMS answers; tests change it. */
const lnms = { group: [] as object[], sensors: [] as object[] };

let platform: Platform;
let admin: Client;
let operator: Client;
let other: Client;
let viewer: Client;
let server: Server;
let address: string;
let context: TaskContext;
let database: ReturnType<typeof connect>;
let orgId: string;
const sent: Mail[] = [];
let mailWorks = true;

async function sql<T extends object>(text: string, values: unknown[] = []): Promise<T[]> {
  const client = new pg.Client({ connectionString: platform.config.DATABASE_URL });
  await client.connect();
  try {
    return (await client.query<T>(text, values)).rows;
  } finally {
    await client.end();
  }
}

beforeAll(async () => {
  server = createServer((request, response) => {
    const path = request.url!.split('?')[0]!;
    if (request.headers['x-auth-token'] !== TOKEN) return void response.writeHead(401).end();
    const body = path === '/api/v0/devices' ? { devices: [] }
      : path === '/api/v0/devicegroups' ? { groups: [{ id: 7, name: 'PDU & UPS' }] }
        : path === '/api/v0/devicegroups/7' ? { devices: lnms.group }
          : path === '/api/v0/resources/sensors' ? { sensors: lnms.sensors }
            : null;
    response.writeHead(body ? 200 : 404, { 'content-type': 'application/json' }).end(JSON.stringify(body ?? {}));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  address = `http://127.0.0.1:${(server.address() as { port: number }).port}`;

  platform = await startPlatform();
  admin = platform.client();
  const code = await platform.setupCode();
  await admin.call('POST', '/api/setup', { organizationName: 'Example Co', displayName: 'Admin', email: 'admin@example.com', password: PASSWORD, code });
  await admin.signIn('admin@example.com');
  operator = await platform.account(admin, 'operator', 'operator@example.com');
  other = await platform.account(admin, 'operator', 'other@example.com');
  viewer = await platform.account(admin, 'viewer', 'viewer@example.com');

  database = connect(platform.config.DATABASE_URL);
  [{ id: orgId }] = (await database.db.select().from(organizations)) as [{ id: string }];
  context = {
    db: database.db, orgId, secrets: new SecretStore(database.db, platform.config.APP_MASTER_KEY),
    sendMail: async (message) => {
      if (!mailWorks) throw new Error('The mail server refused the message');
      sent.push(message);
      return true;
    },
  };
});

afterAll(async () => {
  database.close();
  await platform.stop();
  server.close();
});

const closetBody = (code: string, changes: object = {}) => ({ code, location: `Room ${code}`, floor: '1', days: ALL_DAYS, priority: 100, active: true, ...changes });
const value = (label: string, changes: object = {}) => ({ label, color: '#00B050', min: null, max: null, active: true, ...changes });
const fieldBody = (name: string, changes: object = {}) => ({ name, reading: null, required: false, active: true, values: [value('Good'), value('Bad', { color: '#C00000' })], ...changes });
const makeCloset = async (code: string, changes: object = {}) => (await admin.call('POST', '/api/inspections/closets', closetBody(code, changes))).body;
const makeField = async (name: string, changes: object = {}) => (await admin.call('POST', '/api/inspections/fields', fieldBody(name, changes))).body;
const pick = (field: { id: string; values: { id: string; label: string }[] }, label: string) => ({ fieldId: field.id, valueId: field.values.find((entry) => entry.label === label)!.id });
const sendRaw = (client: Client, closet: { id: string }, answers: object[], extra: object = {}) =>
  client.call('POST', '/api/inspections/inspections', { id: crypto.randomUUID(), closetId: closet.id, answers, notes: '', fileIds: [], ...extra });
/** An empty list stands for "nothing in particular": one value of a shared field is chosen, because an inspection must say something. */
let shared: { id: string; values: { id: string; label: string }[] } | undefined;
const send = async (client: Client, closet: { id: string }, answers: object[], extra: object = {}) => {
  if (answers.length) return sendRaw(client, closet, answers, extra);
  shared ??= await makeField('Shared default');
  return sendRaw(client, closet, [pick(shared, 'Good')], extra);
};
const detail = async (id: string) => (await admin.call('GET', `/api/inspections/inspections/${id}`)).body;
const clear = () => sql('delete from inspections_inspections');
const settings = (changes: object = {}) => admin.call('PUT', '/api/inspections/settings', {
  recipients: [], missedNotice: true, retentionMonths: 24, subjectPrefix: 'Closet report', perDay: 1, dueTime: null, graceMinutes: 0, unit: 'F', maxPhotos: 10, ...changes,
});

describe('permissions', () => {
  it('lets everyone read, operators inspect and only administrators change the setup', async () => {
    expect((await viewer.call('GET', '/api/inspections/closets')).status).toBe(200);
    expect((await viewer.call('GET', '/api/inspections/inspections')).status).toBe(200);
    expect((await viewer.call('POST', '/api/inspections/closets', closetBody('X1'))).status).toBe(403);
    expect((await operator.call('POST', '/api/inspections/closets', closetBody('X1'))).status).toBe(403);
    expect((await operator.call('POST', '/api/inspections/fields', fieldBody('X1'))).status).toBe(403);
    expect((await operator.call('GET', '/api/inspections/settings')).status).toBe(403);
    expect((await operator.call('GET', '/api/inspections/config')).status).toBe(200);
    const closet = await makeCloset('P1');
    expect((await send(viewer, closet, [])).status).toBe(403);
    expect((await viewer.upload('/api/inspections/files', 'a.png', PNG)).status).toBe(403);
    expect((await viewer.call('POST', `/api/inspections/closets/${closet.id}/environment`)).status).toBe(403);
  });
});

describe('closets and fields', () => {
  it('keeps one code per closet and shows them by priority', async () => {
    const first = await makeCloset('C-LOW', { priority: 5 });
    expect((await admin.call('POST', '/api/inspections/closets', closetBody('c-low'))).body.error).toBe('code_in_use');
    expect((await admin.call('POST', '/api/inspections/closets', closetBody(''))).status).toBe(400);
    const saved = (await admin.call('PUT', `/api/inspections/closets/${first.id}`, closetBody('C-LOW', { location: 'Basement', active: false }))).body;
    expect(saved).toMatchObject({ location: 'Basement', active: false });
    const codes = (await viewer.call('GET', '/api/inspections/closets')).body.map((closet: { code: string }) => closet.code);
    expect(codes.indexOf('C-LOW')).toBeLessThan(codes.indexOf('P1'));
    expect((await admin.call('PUT', `/api/inspections/closets/${crypto.randomUUID()}`, closetBody('Z'))).status).toBe(404);
  });

  it('keeps the ids of the values that stay when a field is saved', async () => {
    const field = await makeField('Door');
    expect((await admin.call('POST', '/api/inspections/fields', fieldBody('door'))).body.error).toBe('name_in_use');
    const [good] = field.values;
    const saved = (await admin.call('PUT', `/api/inspections/fields/${field.id}`, { ...fieldBody('Door', { required: true }), values: [{ ...good, label: 'Locked' }, value('Open', { color: '#C00000' })] })).body;
    expect(saved.required).toBe(true);
    expect(saved.values.map((entry: { label: string }) => entry.label)).toEqual(['Locked', 'Open']);
    expect(saved.values[0].id).toBe(good.id);
    expect((await admin.call('PUT', `/api/inspections/fields/${field.id}`, { ...fieldBody('Door'), values: [{ ...good, id: crypto.randomUUID() }] })).status).toBe(400);
    expect((await admin.call('POST', '/api/inspections/fields', fieldBody('Empty', { values: [] }))).status).toBe(400);
    expect((await admin.call('POST', '/api/inspections/fields', fieldBody('Color', { values: [value('x', { color: 'green' })] }))).status).toBe(400);
    await admin.call('PUT', `/api/inspections/fields/${field.id}`, { ...fieldBody('Door'), values: saved.values });
  });
});

describe('rotation', () => {
  it('proposes the closet that has waited longest, and follows what was inspected', async () => {
    await sql('delete from inspections_drafts');
    await sql('update inspections_closets set active = false');
    const a = await makeCloset('R-A', { priority: 1 });
    await makeCloset('R-B', { priority: 2 });
    await makeCloset('R-C', { priority: 3, days: [] });
    const plan = async () => (await viewer.call('GET', `/api/inspections/plan?from=${today()}&to=${today()}`)).body[0];
    await clear();
    expect((await plan()).proposals.map((entry: { code: string }) => entry.code)).toEqual(['R-A']);
    expect((await send(operator, a, [])).status).toBe(201);
    expect(await plan()).toMatchObject({ proposals: [], done: [{ code: 'R-A' }] });
    const tomorrow = (await viewer.call('GET', `/api/inspections/plan?from=${addDay(today())}&to=${addDay(today())}`)).body[0];
    expect(tomorrow.proposals.map((entry: { code: string }) => entry.code)).toEqual(['R-B']);
    // A closet with no days is open on any day.
    expect(tomorrow.eligible).toBe(3);
    expect((await settings({ perDay: 2 })).status).toBe(200);
    expect((await plan()).proposals.map((entry: { code: string }) => entry.code)).toEqual(['R-B']);
    await settings();
    expect((await viewer.call('GET', `/api/inspections/plan?from=${today()}&to=${addDay(today(), 90)}`)).body.error).toBe('invalid_range');
    expect((await viewer.call('GET', `/api/inspections/plan?from=${addDay(today(), 3)}&to=${today()}`)).status).toBe(400);
    // A far date is refused before anything is built.
    expect((await viewer.call('GET', '/api/inspections/plan?from=9998-01-01&to=9998-01-01')).body.error).toBe('invalid_range');
    expect((await viewer.call('GET', '/api/inspections/compliance?month=9998-01')).body.error).toBe('invalid_range');
    expect((await viewer.call('GET', '/api/inspections/config')).body.today).toBe(today());
  });
});

function addDay(day: string, amount = 1) {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

describe('what there is to inspect today', () => {
  it('says how each closet stands, and shows a draft only to whoever wrote it', async () => {
    await sql('delete from inspections_drafts');
    await sql('update inspections_closets set active = false');
    await clear();
    await settings();
    const a = await makeCloset('T-A', { priority: 1, floor: '3' });
    const b = await makeCloset('T-B', { priority: 2 });
    const off = await makeCloset('T-C', { active: false });
    const read = async (client: Client) => (await client.call('GET', '/api/inspections/today')).body;
    const of = async (client: Client, closet: { id: string }) => (await read(client)).closets.find((entry: { id: string }) => entry.id === closet.id);
    expect(await of(viewer, a)).toMatchObject({ code: 'T-A', floor: '3', due: true, daysSince: null, sent: null, draft: null });
    expect(await of(viewer, b)).toMatchObject({ due: false });
    expect(await of(viewer, off)).toBeUndefined();
    expect(await read(viewer)).toMatchObject({ today: today(), late: false, next: { date: addDay(today()), codes: ['T-B'] } });

    // The one that has waited longest goes first, whatever its code says.
    await settings({ perDay: 2 });
    await admin.call('PUT', `/api/inspections/closets/${b.id}`, { code: 'T-B', location: '', floor: '', days: [], priority: 0, active: true });
    expect(await of(viewer, b)).toMatchObject({ due: true, turn: 0 });
    expect(await of(viewer, a)).toMatchObject({ due: true, turn: 1 });
    await admin.call('PUT', `/api/inspections/closets/${b.id}`, { code: 'T-B', location: '', floor: '', days: [], priority: 2, active: true });
    await settings();
    expect(await of(viewer, b)).toMatchObject({ due: false, turn: null });

    // Opening it and answering nothing is not a draft; a note is.
    const save = (changes: object) => operator.call('PUT', `/api/inspections/closets/${b.id}/draft`, { answers: [], notes: '', fileIds: [], ...changes });
    await save({});
    expect((await of(operator, b)).draft).toBeNull();
    await save({ notes: 'Door stuck' });
    expect((await of(operator, b)).draft).toMatchObject({ answered: 0 });
    const field = await makeField('Today door');
    await save({ answers: [pick(field, 'Good')] });
    expect((await of(operator, b)).draft).toMatchObject({ answered: 1 });
    expect((await of(admin, b)).draft).toBeNull();

    const id = (await send(operator, a, [])).body.id;
    expect(await of(viewer, a)).toMatchObject({ due: false, daysSince: 0, sent: { id } });
    // The list says what was answered without opening it.
    expect((await viewer.call('GET', '/api/inspections/inspections')).body.items[0].answers).toEqual([expect.objectContaining({ name: 'Shared default', label: 'Good' })]);

    // Late from the minute after the time and its margin.
    await settings({ dueTime: '00:00' });
    if (new Date().toISOString().slice(11, 16) !== '00:00') expect((await read(viewer)).late).toBe(true);
    await settings();
    await sql('delete from inspections_drafts');
    await admin.call('PUT', `/api/inspections/fields/${field.id}`, { ...fieldBody('Today door'), active: false });
  });
});

describe('readings', () => {
  it('matches a closet to its devices whatever the spelling', () => {
    expect(closetKey('IDF 4')).toBe(closetKey('idf-04'));
    expect(closetKey('IDF04')).toBe(closetKey('idf4'));
    expect(closetKey('IDF40')).not.toBe(closetKey('IDF4'));
    expect(closetKey('MDF-01')).not.toBe(closetKey('IDF-01'));
  });

  it('takes the readings of that closet only: IDF04M is not IDF04', () => {
    const pdu = (name: string, location: string, value: number) => {
      const reading = { value, state: 'ok' as const, at: new Date().toISOString() };
      return { deviceId: name, kind: 'pdu' as const, name, hostname: name, ip: null, location, status: 'ok' as const, temperature: reading, humidity: reading };
    };
    const power = { status: 'ok' as const, unrecognized: 0, devices: [pdu('pdu-a', 'IDF04', 40), pdu('pdu-idf04', 'IDF04M', 56), pdu('pdu-c', 'IDF05, floor 2', 50), pdu('pdu-idf06', 'Main street 1', 60),
      pdu('pdu-e', 'IDF-08-M', 61), pdu('pdu-idf09', 'IDF09-2', 62), pdu('pdu-g', 'IDF 10M (annex)', 63)] };
    const of = (closet: string) => closetEnvironment({ id: 'x', at: new Date().toISOString(), requestedBy: null, power } as never, closet);
    expect(of('IDF-04')).toMatchObject({ devices: ['pdu-a'], humidityPct: 40 });
    expect(of('IDF04M')).toMatchObject({ devices: ['pdu-idf04'], humidityPct: 56 });
    expect(of('IDF 5').devices).toEqual(['pdu-c']);
    expect(of('IDF06').devices).toEqual(['pdu-idf06']);
    expect(of('IDF07').available).toBe(false);
    // A closet is taken whole: never the shorter one it starts like.
    expect(of('IDF08M').devices).toEqual(['pdu-e']);
    expect(of('IDF10M').devices).toEqual(['pdu-g']);
    for (const shorter of ['IDF08', 'IDF09', 'IDF10']) expect(of(shorter).devices, shorter).toEqual([]);
  });

  it('fills nothing in while LibreNMS is not connected', async () => {
    const closet = await makeCloset('IDF04');
    const result = (await operator.call('POST', `/api/inspections/closets/${closet.id}/environment`)).body;
    expect(result).toMatchObject({ available: false, temperatureF: null, humidityPct: null, chargePct: null });
  });

  it('reads the devices of the closet, and only recent readings count', async () => {
    await admin.call('PUT', '/api/network/connection', { url: address, verifyTls: true, ca: '', token: TOKEN });
    const device = (id: number, name: string, changes: object = {}) => ({ device_id: id, hostname: name, status: true, last_polled: now(), ...changes });
    const sensor = (id: number, sensorClass: string, reading: number, changes: object = {}) => ({ sensor_id: id * 10 + sensorClass.length, device_id: id, sensor_class: sensorClass, sensor_current: reading, ...changes });
    lnms.group = [device(1, 'idf-04pdu-01'), device(2, 'idf04-ups'), device(3, 'idf-05pdu-01', { last_polled: '2020-01-01 00:00:00' })];
    lnms.sensors = [sensor(1, 'temperature', 22), sensor(1, 'humidity', 50), sensor(2, 'charge', 80), sensor(3, 'temperature', 30, { lastupdate: '2020-01-01 00:00:00' })];
    await sql('delete from network_checks');
    const closets = (await viewer.call('GET', '/api/inspections/closets')).body as { id: string; code: string }[];
    const idf04 = closets.find((closet) => closet.code === 'IDF04')!;
    expect((await operator.call('POST', `/api/inspections/closets/${idf04.id}/environment`)).body).toMatchObject({
      available: true, temperatureF: 71.6, humidityPct: 50, chargePct: 80, devices: ['idf-04pdu-01', 'idf04-ups'],
    });
    const idf05 = await makeCloset('IDF 05');
    expect((await operator.call('POST', `/api/inspections/closets/${idf05.id}/environment`)).body).toMatchObject({ available: false, temperatureF: null });
    const none = await makeCloset('IDF99');
    expect((await operator.call('POST', `/api/inspections/closets/${none.id}/environment`)).body).toMatchObject({ available: false, summary: expect.stringContaining('No PDU or UPS') });
  });

  it('records what was read, and says when the person chose another value', async () => {
    await sql('delete from inspections_drafts');
    await clear();
    const temperature = await makeField('Temperature', {
      reading: 'temperature',
      values: [value('Cool', { max: 60 }), value('Normal', { min: 60, max: 75 }), value('Hot', { min: 75, color: '#C00000' })],
    });
    const closets = (await viewer.call('GET', '/api/inspections/closets')).body as { id: string; code: string }[];
    const idf04 = closets.find((closet) => closet.code === 'IDF04')!;
    const normal = await send(operator, idf04, [pick(temperature, 'Normal')]);
    expect((await detail(normal.body.id)).answers[0]).toMatchObject({ name: 'Temperature', label: 'Normal', kind: 'temperature', reading: 71.6, overridden: false });
    expect((await detail(normal.body.id)).environment).toMatchObject({ temperatureF: 71.6, devices: ['idf-04pdu-01', 'idf04-ups'] });
    const hot = await send(operator, idf04, [pick(temperature, 'Hot')], { confirmRepeat: true });
    expect((await detail(hot.body.id)).answers[0]).toMatchObject({ label: 'Hot', overridden: true });
    // Without a recent reading nothing is overridden: there was nothing to follow.
    const idf05 = closets.find((closet) => closet.code === 'IDF 05')!;
    const unread = await send(operator, idf05, [pick(temperature, 'Cool')]);
    expect((await detail(unread.body.id)).answers[0]).toMatchObject({ label: 'Cool', reading: null, overridden: false });
    await clear();
  });
});

describe('photos', () => {
  it('keeps a draft per person and forgets what no longer exists', async () => {
    const closet = await makeCloset('D1');
    const field = await makeField('Draft field');
    const photo = (await operator.upload('/api/inspections/files', 'shot.png', PNG)).body;
    const answers = [pick(field, 'Good')];
    await operator.call('PUT', `/api/inspections/closets/${closet.id}/draft`, { answers, notes: 'half done', fileIds: [photo.id, crypto.randomUUID()] });
    expect((await operator.call('GET', `/api/inspections/closets/${closet.id}/draft`)).body).toMatchObject({ answers, notes: 'half done', files: [{ id: photo.id, name: 'shot.png' }] });
    expect((await other.call('GET', `/api/inspections/closets/${closet.id}/draft`)).body).toBeNull();
    await operator.call('DELETE', `/api/inspections/closets/${closet.id}/draft`);
    expect((await operator.call('GET', `/api/inspections/closets/${closet.id}/draft`)).body).toBeNull();
    expect((await operator.call('PUT', `/api/inspections/closets/${crypto.randomUUID()}/draft`, { answers: [], notes: '', fileIds: [] })).status).toBe(404);
  });

  it('accepts images by their content, and only the owner sees one that waits', async () => {
    expect((await operator.upload('/api/inspections/files', 'tool.exe', PNG)).body.error).toBe('file_type_not_allowed');
    expect((await operator.upload('/api/inspections/files', 'fake.png', Buffer.from('plain text'))).body.error).toBe('file_content_mismatch');
    expect((await operator.upload('/api/inspections/files', 'notes.txt', Buffer.from('plain text'))).body.error).toBe('photo_required');
    const photo = (await operator.upload('/api/inspections/files', 'mine.png', PNG)).body;
    const seen = await operator.download(`/api/inspections/files/${photo.id}`);
    expect(seen.status).toBe(200);
    expect(seen.headers['x-content-type-options']).toBe('nosniff');
    expect((await other.download(`/api/inspections/files/${photo.id}`)).status).toBe(404);
    expect((await other.call('DELETE', `/api/inspections/files/${photo.id}`)).status).toBe(404);
    expect((await operator.call('DELETE', `/api/inspections/files/${photo.id}`)).status).toBe(200);
  });

  it('limits what one person can leave waiting', async () => {
    for (let index = 0; index < 30; index += 1) expect((await other.upload('/api/inspections/files', `f${index}.png`, PNG)).status).toBe(201);
    expect((await other.upload('/api/inspections/files', 'one-more.png', PNG)).body.error).toBe('quota_exceeded');
    await sql("delete from inspections_files where uploaded_by = 'other@example.com'");
  });
});

describe('sending', () => {
  it('takes who inspects from the session and keeps names and labels as they were', async () => {
    await clear();
    const closet = await makeCloset('S1');
    const field = await makeField('Cleanliness', { values: [value('Good'), value('Bad', { color: '#C00000' })] });
    const result = await send(operator, closet, [pick(field, 'Bad')], { notes: '  dusty  ', inspector: 'Someone else' });
    expect(result.body).toMatchObject({ replay: false });
    const saved = await detail(result.body.id);
    expect(saved).toMatchObject({
      inspector: 'operator', submittedBy: 'operator@example.com', closetCode: 'S1', closetLocation: 'Room S1', localDate: today(), notes: 'dusty',
      reportStatus: 'pending', emailStatus: 'pending', imported: false, photos: 0,
    });
    expect(saved.answers).toEqual([{ fieldId: field.id, name: 'Cleanliness', label: 'Bad', color: '#C00000' }]);
    // Renaming the closet and the field later does not change what was recorded.
    await admin.call('PUT', `/api/inspections/closets/${closet.id}`, closetBody('S1-NEW'));
    await admin.call('PUT', `/api/inspections/fields/${field.id}`, { ...fieldBody('Cleanliness 2'), values: field.values });
    expect(await detail(result.body.id)).toMatchObject({ closetCode: 'S1', answers: [{ name: 'Cleanliness', label: 'Bad' }] });
  });

  it('refuses what is missing and says which field', async () => {
    const closet = await makeCloset('S2');
    const needed = await makeField('Needed', { required: true });
    const optional = await makeField('Optional');
    const refused = await send(operator, closet, [pick(optional, 'Good')]);
    expect(refused.body).toMatchObject({ error: 'field_required', fieldId: needed.id });
    expect((await send(operator, closet, [pick(needed, 'Good'), pick(needed, 'Bad')])).body.error).toBe('invalid_answers');
    expect((await send(operator, closet, [{ fieldId: needed.id, valueId: crypto.randomUUID() }])).body.error).toBe('invalid_answers');
    expect((await send(operator, closet, [{ fieldId: crypto.randomUUID(), valueId: crypto.randomUUID() }])).body.error).toBe('invalid_answers');
    expect((await send(operator, { id: crypto.randomUUID() }, [])).status).toBe(404);
    // A field switched off is no longer asked for, nor accepted.
    await admin.call('PUT', `/api/inspections/fields/${needed.id}`, { ...fieldBody('Needed', { required: true, active: false }), values: needed.values });
    expect((await send(operator, closet, [pick(optional, 'Good')])).status).toBe(201);
    expect((await send(operator, closet, [pick(needed, 'Good')], { confirmRepeat: true })).body.error).toBe('invalid_answers');
    await admin.call('PUT', `/api/inspections/fields/${needed.id}`, { ...fieldBody('Needed', { required: false }), values: needed.values });
    const off = await makeCloset('S2-OFF', { active: false });
    expect((await send(operator, off, [])).body.error).toBe('closet_inactive');
  });

  it('refuses a send that chooses nothing', async () => {
    const closet = await makeCloset('S2-EMPTY');
    expect((await sendRaw(operator, closet, [])).body.error).toBe('no_fields');
  });

  it('asks before a second inspection of the same closet on the same day', async () => {
    const closet = await makeCloset('S3');
    const first = await send(operator, closet, []);
    const second = await send(operator, closet, []);
    expect(second.status).toBe(409);
    expect(second.body).toMatchObject({ error: 'already_inspected_today', existingId: first.body.id });
    expect((await send(operator, closet, [], { confirmRepeat: true })).status).toBe(201);
  });

  it('finds the first send again when the same one arrives twice, even after the setup changed', async () => {
    const closet = await makeCloset('S4');
    const field = await makeField('Twice');
    const id = crypto.randomUUID();
    const once = await send(operator, closet, [pick(field, 'Good')], { id });
    expect(once.status).toBe(201);
    await admin.call('PUT', `/api/inspections/closets/${closet.id}`, closetBody('S4', { active: false }));
    expect((await send(operator, closet, [pick(field, 'Good')], { id })).body).toEqual({ id, replay: true });
    expect((await send(operator, closet, [pick(field, 'Bad')], { id })).body.error).toBe('submission_id_used');
    expect(await sql('select 1 from inspections_inspections where id = $1', [id])).toHaveLength(1);
    await admin.call('PUT', `/api/inspections/closets/${closet.id}`, closetBody('S4'));
    const both = crypto.randomUUID();
    const results = await Promise.all([send(operator, closet, [], { id: both, confirmRepeat: true }), send(operator, closet, [], { id: both, confirmRepeat: true })]);
    expect(results.every((result) => result.body.id === both)).toBe(true);
    expect(await sql('select 1 from inspections_inspections where id = $1', [both])).toHaveLength(1);
  });

  it('attaches the photos it was given and refuses someone else\'s, a missing one or too many', async () => {
    const closet = await makeCloset('S5');
    const mine = (await operator.upload('/api/inspections/files', 'proof.png', PNG)).body;
    const theirs = (await other.upload('/api/inspections/files', 'theirs.png', PNG)).body;
    expect((await send(operator, closet, [], { fileIds: [theirs.id] })).body.error).toBe('photo_missing');
    expect((await send(operator, closet, [], { fileIds: [crypto.randomUUID()] })).body.error).toBe('photo_missing');
    const result = await send(operator, closet, [], { fileIds: [mine.id] });
    expect((await detail(result.body.id)).files).toMatchObject([{ id: mine.id, name: 'proof.png' }]);
    expect((await send(operator, closet, [], { fileIds: [mine.id], confirmRepeat: true })).body.error).toBe('photo_missing');
    await other.call('DELETE', `/api/inspections/files/${theirs.id}`);
    await settings({ maxPhotos: 1 });
    const two = [(await operator.upload('/api/inspections/files', 'a.png', PNG)).body.id, (await operator.upload('/api/inspections/files', 'b.png', PNG)).body.id];
    expect((await send(operator, closet, [], { fileIds: two, confirmRepeat: true })).body.error).toBe('too_many_photos');
    await settings();
  });

  it('gives one photo to one inspection when two are sent at once', async () => {
    const closet = await makeCloset('S6');
    const photo = (await operator.upload('/api/inspections/files', 'once.png', PNG)).body;
    const results = await Promise.all([send(operator, closet, [], { fileIds: [photo.id] }), send(operator, closet, [], { fileIds: [photo.id], confirmRepeat: true })]);
    expect(results.map((result) => result.status).sort()).toEqual([201, 409]);
    expect(await sql('select 1 from inspections_inspections where closet_id = $1', [closet.id])).toHaveLength(1);
  });

  it('lets only one of two people sending the same closet at once skip the question', async () => {
    const closet = await makeCloset('S8');
    const results = await Promise.all([send(operator, closet, []), send(other, closet, [])]);
    expect(results.map((result) => result.status).sort()).toEqual([201, 409]);
    expect(await sql('select 1 from inspections_inspections where closet_id = $1', [closet.id])).toHaveLength(1);
  });

  it('drops the draft once the inspection is sent', async () => {
    const closet = await makeCloset('S7');
    await operator.call('PUT', `/api/inspections/closets/${closet.id}/draft`, { answers: [], notes: 'x', fileIds: [] });
    await send(operator, closet, []);
    expect((await operator.call('GET', `/api/inspections/closets/${closet.id}/draft`)).body).toBeNull();
  });
});

describe('report and email', () => {
  it('builds the PDF and ZIP and sends one email, once', async () => {
    await settings({ recipients: ['team@example.com'] });
    sent.length = 0;
    const closet = await makeCloset('M1');
    const field = await makeField('Mail field');
    const photo = (await operator.upload('/api/inspections/files', 'proof.png', PNG)).body;
    const id = (await send(operator, closet, [pick(field, 'Bad')], { fileIds: [photo.id], notes: 'Cable on the floor' })).body.id;
    await deliver(context, id, 'test');
    await deliver(context, id, 'test');
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ to: 'team@example.com', subject: `Closet report M1 ${today()}` });
    expect(sent[0]!.text).toContain('Mail field: Bad');
    expect(sent[0]!.text).toContain('Notes: Cable on the floor');
    const [pdf, zip] = sent[0]!.attachments!;
    expect(pdf!.content.subarray(0, 5).toString()).toBe('%PDF-');
    expect(zip!.content.subarray(0, 2).toString()).toBe('PK');
    expect(zip!.content.includes(Buffer.from('photos/proof.png'))).toBe(true);
    expect(await detail(id)).toMatchObject({ reportStatus: 'ready', emailStatus: 'sent', pdf: true, zip: true });
    const download = await viewer.download(`/api/inspections/inspections/${id}/pdf`);
    expect(download.headers['content-type']).toBe('application/pdf');
    expect((await viewer.download(`/api/inspections/inspections/${id}/exe`)).status).toBe(404);
  });

  it('keeps a failed email visible, and sends it again only when asked', async () => {
    sent.length = 0;
    const closet = await makeCloset('M2');
    const id = (await send(operator, closet, [])).body.id;
    mailWorks = false;
    await deliver(context, id, 'test');
    mailWorks = true;
    expect(await detail(id)).toMatchObject({ reportStatus: 'ready', emailStatus: 'failed', emailError: 'The mail server refused the message' });
    await deliver(context, id, 'test');
    expect(sent).toHaveLength(0);
    expect((await operator.call('POST', `/api/inspections/inspections/${id}/deliver`, {})).status).toBe(201);
    await deliver(context, id, 'test');
    expect(sent).toHaveLength(1);
    expect((await operator.call('POST', `/api/inspections/inspections/${id}/deliver`, {})).body.error).toBe('may_have_been_sent');
    expect((await operator.call('POST', `/api/inspections/inspections/${id}/deliver`, { again: true })).status).toBe(201);
    expect((await viewer.call('POST', `/api/inspections/inspections/${id}/deliver`, {})).status).toBe(403);
  });

  it('never repeats an email whose sending was cut off, and finishes what the queue left waiting', async () => {
    sent.length = 0;
    const closet = await makeCloset('M3');
    const cut = (await send(operator, closet, [])).body.id;
    await deliver(context, cut, 'test');
    await sql("update inspections_inspections set email_status = 'sending' where id = $1", [cut]);
    const left = (await send(operator, closet, [], { confirmRepeat: true })).body.id;
    sent.length = 0;
    await frequent.run(context);
    expect(sent).toHaveLength(0);
    await sql("update inspections_inspections set at = now() - interval '10 minutes' where id = $1", [left]);
    await frequent.run(context);
    expect(sent).toHaveLength(1);
    expect(await detail(left)).toMatchObject({ reportStatus: 'ready', emailStatus: 'sent' });
    expect((await detail(cut)).emailStatus).toBe('sending');
  });

  it('says when there is nobody to send it to, and leaves out a ZIP too big to attach', async () => {
    await settings({ recipients: [] });
    const closet = await makeCloset('M4');
    const id = (await send(operator, closet, [])).body.id;
    sent.length = 0;
    await deliver(context, id, 'test');
    expect(sent).toHaveLength(0);
    expect((await detail(id)).emailStatus).toBe('not_configured');
    await settings({ recipients: ['team@example.com'] });
    // Photos are only checked by their first bytes: a large one made of noise behind a PNG header is enough here.
    const big = (await operator.upload('/api/inspections/files', 'big.png', Buffer.concat([PNG.subarray(0, 8), randomBytes(16 * 1024 * 1024)]))).body;
    const heavy = (await send(operator, closet, [], { fileIds: [big.id], confirmRepeat: true })).body.id;
    await deliver(context, heavy, 'test');
    expect(sent[0]!.attachments).toHaveLength(1);
    expect(sent[0]!.text).toContain('too large to attach');
    await settings();
  });
});

describe('history', () => {
  it('filters, searches, pages and exports without running formulas', async () => {
    await clear();
    const closet = await makeCloset('H1');
    const other1 = await makeCloset('H2');
    const field = await makeField('History field');
    const first = (await send(operator, closet, [pick(field, 'Good')], { notes: 'looked at the unusual smell' })).body.id;
    await send(operator, other1, [pick(field, 'Bad')], { notes: '=HYPERLINK("http://example.com","x")' });
    const find = async (query: string) => (await viewer.call('GET', `/api/inspections/inspections?${query}`)).body;
    expect((await find('q=UNUSUAL+smell')).items.map((item: { id: string }) => item.id)).toEqual([first]);
    expect((await find(`closet=${other1.id}`)).total).toBe(1);
    expect((await find(`from=${today()}&to=${today()}`)).total).toBe(2);
    expect((await find(`to=${daysAgo(1)}`)).total).toBe(0);
    expect((await find('page=999')).items).toEqual([]);
    expect((await viewer.call('GET', `/api/inspections/inspections/${crypto.randomUUID()}`)).status).toBe(404);
    const csv = await viewer.download(`/api/inspections/inspections/export?from=${today()}`);
    expect(csv.headers['content-type']).toContain('text/csv');
    const text = csv.content.toString();
    expect(text).toContain('History field');
    expect(text).toContain(`"'=HYPERLINK(""http://example.com"",""x"")"`);
    expect(text).not.toMatch(/,=HYPERLINK/);
  });

  it('filters by the value of a field and by weekday, summarises, and exports Excel with the colours', async () => {
    await clear();
    const closet = await makeCloset('H3');
    const second = await makeCloset('H4');
    const field = await makeField('Colourful', { values: [{ label: 'Good', color: '#00B050', min: null, max: null, active: true }, { label: 'Bad', color: '#C00000', min: null, max: null, active: true }] });
    await send(operator, closet, [pick(field, 'Good')]);
    await send(operator, second, [pick(field, 'Bad')]);
    const find = async (query: string) => (await viewer.call('GET', `/api/inspections/inspections?${query}`)).body;
    expect((await find(`field=${field.id}&value=Bad`)).total).toBe(1);
    expect((await find(`field=${field.id}&value=Nothing`)).total).toBe(0);
    const weekday = new Date().getUTCDay();
    expect((await find(`weekdays=${weekday}`)).total).toBe(2);
    expect((await find(`weekdays=${(weekday + 1) % 7}`)).total).toBe(0);
    const summary = (await viewer.call('GET', `/api/inspections/inspections/summary?by=${field.id}`)).body;
    expect(summary).toMatchObject({ total: 2, groups: expect.arrayContaining([{ label: 'Bad', color: '#C00000', count: 1 }, { label: 'Good', color: '#00B050', count: 1 }]) });
    expect((await viewer.call('GET', '/api/inspections/inspections/summary?by=closet')).body.groups.map((group: { label: string }) => group.label).sort()).toEqual(['H3', 'H4']);
    const excel = await viewer.download('/api/inspections/inspections/export?format=xlsx');
    expect(excel.headers['content-type']).toContain('spreadsheetml');
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(excel.content as never);
    const sheet = book.getWorksheet('Inspections')!;
    const column = (sheet.getRow(1).values as string[]).indexOf('Colourful');
    const colours = [2, 3].map((row) => (sheet.getRow(row).getCell(column).fill as { fgColor?: { argb?: string } }).fgColor?.argb).sort();
    expect(colours).toEqual(['FF00B050', 'FFC00000']);
  });
});

describe('compliance and notices', () => {
  it('marks each day as complete, missed or not yet, and says how long each closet has waited', async () => {
    await clear();
    await sql('update inspections_closets set active = false');
    const closet = await makeCloset('K1');
    await sql("update inspections_closets set created_at = now() - interval '10 days' where id = $1", [closet.id]);
    for (const age of [1, 2, 4]) {
      await sql(
        `insert into inspections_inspections (id, org_id, closet_id, closet_code, submitted_by, inspector, at, local_date, answers, request_hash, search_text)
         values ($1, $2, $3, 'K1', 'a', 'a', now() - make_interval(days => $4), $5, '[]', 'h', '')`,
        [crypto.randomUUID(), orgId, closet.id, age, daysAgo(age)],
      );
    }
    const result = (await viewer.call('GET', '/api/inspections/compliance')).body;
    expect(result.today).toBe(today());
    expect(result.days[daysAgo(1)]).toBe('complete');
    expect(result.days[daysAgo(3)]).toBe('missed');
    expect(result.days[today()]).toBe('pending');
    // Ten days were expected in the last thirty (the closet is ten days old, and today is not over): three were made.
    expect(result).toMatchObject({ expected: 10, done: 3 });
    expect(result.closets.find((entry: { code: string }) => entry.code === 'K1')).toMatchObject({ last: daysAgo(1), daysSince: 1, count: 3 });
    await sql(
      `insert into inspections_inspections (id, org_id, closet_id, closet_code, submitted_by, inspector, at, local_date, answers, request_hash, search_text)
       values ($1, $2, $3, 'K1', 'a', 'a', now() - interval '60 days', $4, '[]', 'h', '')`,
      [crypto.randomUUID(), orgId, closet.id, daysAgo(60)],
    );
    // An older inspection does not count in the last 30 days.
    expect((await viewer.call('GET', '/api/inspections/compliance')).body.closets.find((entry: { code: string }) => entry.code === 'K1')).toMatchObject({ last: daysAgo(1), count: 3 });
    expect((await viewer.call('GET', '/api/inspections/compliance?month=2026-13')).body.month).toBe(today().slice(0, 7));
  });

  it('tells the recipients once when the day\'s inspection was not made', async () => {
    await clear();
    await settings({ recipients: ['team@example.com'], dueTime: '00:00' });
    await sql("update inspections_closets set created_at = now() where code = 'K1'");
    sent.length = 0;
    await frequent.run(context);
    await frequent.run(context);
    const notices = sent.filter((mail) => mail.subject.includes('not made'));
    expect(notices).toHaveLength(1);
    expect(notices[0]).toMatchObject({ to: 'team@example.com', subject: `Closet report: not made ${today()}` });
    expect(notices[0]!.text).toContain('K1');
    expect((await sql('select 1 from audit_events where action = $1', ['inspections.missed'])).length).toBe(1);
    // Once something was inspected there is nothing to tell.
    await sql('delete from inspections_notices');
    const closets = (await viewer.call('GET', '/api/inspections/closets')).body as { id: string; code: string }[];
    await send(operator, closets.find((closet) => closet.code === 'K1')!, []);
    sent.length = 0;
    await frequent.run(context);
    expect(sent.filter((mail) => mail.subject.includes('not made'))).toHaveLength(0);
    await settings();
  });

  it('forgets old inspections, unused photos and stale drafts, and keeps the rest', async () => {
    await clear();
    const closet = await makeCloset('K2');
    const fresh = (await send(operator, closet, [])).body.id;
    const old = (await send(operator, closet, [], { confirmRepeat: true })).body.id;
    await sql("update inspections_inspections set at = now() - interval '30 months' where id = $1", [old]);
    await operator.call('PUT', `/api/inspections/closets/${closet.id}/draft`, { answers: [], notes: '', fileIds: [] });
    await sql("update inspections_drafts set updated_at = now() - interval '40 days' where closet_id = $1", [closet.id]);
    const unused = (await operator.upload('/api/inspections/files', 'forgotten.png', PNG)).body.id;
    const recent = (await operator.upload('/api/inspections/files', 'recent.png', PNG)).body.id;
    await sql("update inspections_files set uploaded_at = now() - interval '3 days' where id = $1", [unused]);
    // A photo that a kept draft still holds stays, however old.
    const held = (await operator.upload('/api/inspections/files', 'held.png', PNG)).body.id;
    const other2 = await makeCloset('K3');
    await operator.call('PUT', `/api/inspections/closets/${other2.id}/draft`, { answers: [], notes: '', fileIds: [held] });
    await sql("update inspections_files set uploaded_at = now() - interval '5 days' where id = $1", [held]);
    await daily.run(context);
    expect(await sql('select 1 from inspections_files where id = $1', [held])).toHaveLength(1);
    expect(await sql('select 1 from inspections_inspections where id = $1', [old])).toHaveLength(0);
    expect(await sql('select 1 from inspections_inspections where id = $1', [fresh])).toHaveLength(1);
    expect(await sql('select 1 from inspections_files where id = $1', [unused])).toHaveLength(0);
    expect(await sql('select 1 from inspections_files where id = $1', [recent])).toHaveLength(1);
    expect(await sql('select 1 from inspections_drafts where closet_id = $1', [closet.id])).toHaveLength(0);
    expect(await sql('select 1 from audit_events where action = $1', ['inspections.retention'])).toHaveLength(1);
  });
});

describe('compliance over a period', () => {
  it('counts planned against done by closet and by period, and hands it over as CSV', async () => {
    await clear();
    await sql('update inspections_closets set active = false');
    const closet = await makeCloset('R1');
    await sql("update inspections_closets set created_at = now() - interval '10 days' where id = $1", [closet.id]);
    await send(operator, closet, []);
    const range = (query: string) => viewer.call('GET', `/api/inspections/compliance/range?${query}`);
    const week = (await range(`from=${daysAgo(6)}&to=${today()}&bucket=week`)).body;
    expect(week.done).toBe(1);
    expect(week.planned).toBeGreaterThanOrEqual(1);
    expect(week.closets).toMatchObject([{ code: 'R1', done: 1 }]);
    expect((await range(`from=${daysAgo(6)}&to=${today()}`)).body.trend.length).toBeGreaterThanOrEqual(1);
    expect((await range(`from=${today()}&to=${daysAgo(3)}`)).status).toBe(400);
    const csv = await viewer.download(`/api/inspections/compliance/range?from=${daysAgo(6)}&to=${today()}&format=csv`);
    expect(csv.content.toString()).toContain('R1,');
  });
});

describe('settings', () => {
  it('validates what it keeps and lets only administrators change it', async () => {
    expect((await settings({ recipients: ['not an email'] })).status).toBe(400);
    expect((await settings({ retentionMonths: 1 })).status).toBe(400);
    expect((await settings({ dueTime: '25:00' })).status).toBe(400);
    expect((await settings({ unit: 'K' })).status).toBe(400);
    expect((await operator.call('PUT', '/api/inspections/settings', { recipients: [] })).status).toBe(403);
    expect((await settings({ unit: 'C' })).status).toBe(200);
    expect((await viewer.call('GET', '/api/inspections/config')).body.unit).toBe('C');
    await settings();
  });
});

describe('import from V7', () => {
  it('brings closets, fields, finished inspections and their files, once, without sending anything', async () => {
    const folder = await mkdtemp(join(tmpdir(), 'v7-inspections-'));
    await mkdir(join(folder, 'inspect-idf', 'uploads', '11'), { recursive: true });
    await mkdir(join(folder, 'uploads', 'pdfs'), { recursive: true });
    await mkdir(join(folder, 'uploads', 'zips'), { recursive: true });
    await writeFile(join(folder, 'inspect-idf', 'uploads', '11', 'shot.png'), PNG);
    await writeFile(join(folder, 'uploads', 'pdfs', 'idf_one.pdf'), '%PDF-1.4 imported');
    await writeFile(join(folder, 'uploads', 'zips', 'idf_one.zip'), 'PK imported');
    const v7 = new DatabaseSync(join(folder, 'inspect-idf', 'database.db'));
    v7.exec(`
      create table idfs (id integer primary key, code text, location text, floor text, priority integer, allowed_days text, active integer, created_at text);
      create table option_sets (id integer primary key, code text, name text);
      create table option_values (id integer primary key, set_id integer, value_key text, label text, color text, sort integer, active integer);
      create table required_sets (code text primary key);
      create table settings (key text primary key, value text);
      create table inspections (id integer primary key, idf_id integer, floor text, inspection_type text, inspector text, date text, ac_temp text, lockable text,
        notes text, inspected text, additional_data text, temperature_f real, humidity_pct real, ups_battery_charge_pct real, env_device text, env_captured_at text, created_at text);
      create table inspection_photos (id integer primary key, inspection_id integer, file_path text);
      create table inspection_submission_attempts (inspection_id integer, pdf_file text, zip_file text);
    `);
    const stamp = new Date(Date.now() - 5 * 86_400_000).toISOString().slice(0, 19).replace('T', ' ');
    v7.prepare('insert into idfs values (1, ?, ?, ?, ?, ?, 1, ?)').run('IDF11', 'Third floor', '3', 4, 'Saturday,Sunday', '2024-01-05 10:00:00');
    v7.prepare('insert into idfs values (2, ?, ?, ?, ?, ?, 0, ?)').run('IDF12', 'Basement', 'B', 9, 'lunes,martes', '2024-01-05 10:00:00');
    v7.prepare('insert into option_sets values (1, ?, ?)').run('AC Temp', 'AC Temp');
    v7.prepare('insert into option_sets values (2, ?, ?)').run('Lockable', 'Lockable');
    v7.prepare('insert into option_values values (?, 1, ?, ?, ?, ?, 1)').run(1, '60-75F', '60-75F', '#00B050', 0);
    v7.prepare('insert into option_values values (?, 1, ?, ?, ?, ?, 1)').run(2, '85F+', '85F+', '#C00000', 1);
    v7.prepare('insert into option_values values (?, 2, ?, ?, ?, ?, 1)').run(3, 'Door Lock OK', 'Door Lock OK', '#00B050', 0);
    v7.prepare("insert into required_sets values ('Lockable')").run();
    v7.prepare("insert into settings values ('units', 'C')").run();
    const insert = v7.prepare('insert into inspections values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    insert.run(11, 1, '3', 'WEEKLY', 'A. Person', stamp.slice(0, 10), '60-75F', 'Door Lock OK', 'All fine', '1', JSON.stringify({ 'Unknown set': 'free text', Lockable: 'Door Lock OK' }), 72.5, 41, 90, 'pdu-11', stamp, stamp);
    insert.run(12, 1, '3', 'PLANNED', null, stamp.slice(0, 10), null, null, null, '0', null, null, null, null, null, null, stamp);
    insert.run(13, 2, 'B', 'WEEKLY', 'B. Person', stamp.slice(0, 10), '85F+', null, 'Started, never finished', '0', null, null, null, null, null, null, stamp);
    insert.run(14, 2, 'B', 'WEEKLY', 'C. Person', '2001-01-01', '85F+', null, 'Very old', '1', null, null, null, null, null, null, '2001-01-01 10:00:00');
    v7.prepare('insert into inspection_photos values (1, 11, ?)').run('shot.png');
    v7.prepare('insert into inspection_photos values (2, 11, ?)').run('gone.png');
    v7.prepare('insert into inspection_submission_attempts values (11, ?, ?)').run('pdfs/idf_one.pdf', 'zips/idf_one.zip');
    v7.close();

    const run = (apply: boolean) => v7Import.run({ db: database.db, orgId, secrets: context.secrets, folder, apply });
    const before = sent.length;
    const trial = await run(false);
    expect(trial.counts).toMatchObject({
      'closets found': 2, 'closets to import': 2, 'fields found': 2, 'fields to import': 2, 'inspections found': 4, 'planned entries left out': 1,
      'unfinished inspections left out': 1, 'older than the retention period, left out': 1, 'inspections to import': 1,
      'photos found': 1, 'photos missing': 1, 'PDF files found': 1, 'ZIP files found': 1,
    });
    expect(await sql('select 1 from inspections_inspections where imported')).toHaveLength(0);

    await run(true);
    const again = await run(true);
    expect(again.counts).toMatchObject({ 'closets to import': 0, 'fields to import': 0, 'inspections to import': 0, 'inspections already here': 1 });

    const closets = (await viewer.call('GET', '/api/inspections/closets')).body as { code: string; days: number[]; active: boolean; priority: number }[];
    expect(closets.find((closet) => closet.code === 'IDF11')).toMatchObject({ days: [0, 6], active: true, priority: 4 });
    expect(closets.find((closet) => closet.code === 'IDF12')).toMatchObject({ days: [1, 2], active: false });
    const fields = (await viewer.call('GET', '/api/inspections/fields')).body as { name: string; required: boolean; reading: null; values: { label: string; color: string }[] }[];
    expect(fields.find((field) => field.name === 'Lockable')).toMatchObject({ required: true, reading: null, values: [{ label: 'Door Lock OK', color: '#00B050' }] });
    expect((await viewer.call('GET', '/api/inspections/config')).body.unit).toBe('C');

    const imported = (await admin.call('GET', '/api/inspections/inspections?q=person')).body.items;
    expect(imported).toHaveLength(1);
    const full = await detail(imported[0].id);
    expect(full).toMatchObject({ imported: true, inspector: 'A. Person', closetCode: 'IDF11', pdf: true, zip: true, reportStatus: 'ready', photos: 1 });
    expect(full.answers.map((answer: { name: string; label: string; color: string }) => [answer.name, answer.label, answer.color]).sort()).toEqual([
      ['AC Temp', '60-75F', '#00B050'], ['Lockable', 'Door Lock OK', '#00B050'],
    ]);
    expect(full.notes).toContain('All fine');
    expect(full.notes).toContain('Unknown set: free text');
    expect(full.environment).toMatchObject({ temperatureF: 72.5, humidityPct: 41, chargePct: 90, devices: ['pdu-11'] });
    expect((await viewer.download(`/api/inspections/inspections/${full.id}/pdf`)).content.toString()).toBe('%PDF-1.4 imported');
    // Nothing is emailed, and the waiting-work task leaves imported inspections alone.
    await frequent.run(context);
    expect(sent.length).toBe(before);
    await rm(folder, { recursive: true, force: true });
  });
});
