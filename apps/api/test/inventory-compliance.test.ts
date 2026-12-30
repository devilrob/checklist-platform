import { dropOldDevices, tellReview, tellWarranties } from '@modules/inventory/compliance-store';
import { announceAlerts } from '@platform/core';
import { connect, organizations } from '@platform/db';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PASSWORD, startPlatform } from './harness.js';

type Platform = Awaited<ReturnType<typeof startPlatform>>;
type Client = ReturnType<Platform['client']>;
interface Alert { id: string; key: string; status: string; title: string; detail: Record<string, unknown> }

let platform: Platform;
let admin: Client;
let operator: Client;
let database: ReturnType<typeof connect>;
let org = '';
let laptop = '';
const URL_ = '/api/inventory/devices';

async function sql<T extends object>(text: string, values: unknown[] = []): Promise<T[]> {
  const client = new pg.Client({ connectionString: platform.config.DATABASE_URL });
  await client.connect();
  try {
    return (await client.query<T>(text, values)).rows;
  } finally {
    await client.end();
  }
}
const device = (name: string, more: object = {}) => ({ name, template: laptop, place: 'Office 1', category: '2', ...more });
const add = async (name: string, more: object = {}) => { const answer = await operator.call('POST', URL_, { devices: [device(name, more)] }); expect(answer.status, JSON.stringify(answer.body)).toBe(201); return answer.body.ids[0] as string; };
const detail = async (id: string) => (await operator.call('GET', `${URL_}/${id}`)).body;
const change = async (id: string, more: object) => { const answer = await operator.call('POST', `${URL_}/change`, { devices: [{ id, version: (await detail(id)).device.version }], ...more }); expect(answer.status, JSON.stringify(answer.body)).toBe(200); return answer.body; };
const alert = async (key: string) => ((await admin.call('GET', '/api/system/alerts')).body.items as Alert[]).find((item) => item.key === key);
const mails: string[] = [];
const announce = () => announceAlerts(database.db, org, async (mail) => { mails.push(mail.text); return true; });

beforeAll(async () => {
  platform = await startPlatform();
  admin = platform.client();
  const code = await platform.setupCode();
  await admin.call('POST', '/api/setup', { organizationName: 'Example Co', displayName: 'Admin', email: 'admin@example.com', password: PASSWORD, code });
  await admin.signIn('admin@example.com');
  operator = await platform.account(admin, 'operator', 'operator@example.com');
  database = connect(platform.config.DATABASE_URL);
  org = (await database.db.select().from(organizations))[0]!.id;
  await database.db.update(organizations).set({ timezone: 'America/New_York' });
  await admin.call('POST', '/api/inventory/templates/factory', {});
  laptop = (await sql<{ id: string }>("select id from inventory_templates where name = 'Laptop'"))[0]!.id;
  await admin.call('PUT', '/api/system/alerts/settings', { emailEnabled: true, recipients: ['admin@example.com'] });
});

afterAll(async () => {
  await database.close();
  await platform.stop();
});

describe('the end of a warranty', () => {
  const KEY = 'inventory.warranty.2027-01';
  const at = (moment: string) => tellWarranties(database.db, org, new Date(moment));
  let first = '';

  it('is told once in the month its notice starts, on the calendar of the company', async () => {
    first = await add('WAR-1', { boughtOn: '2024-02-15', warrantyYears: 3, noticeDays: 30 });
    await add('WAR-2', { boughtOn: '2024-02-20', warrantyYears: 3, noticeDays: 30 });
    await add('WAR-OUT', { boughtOn: '2024-02-15', warrantyYears: 3, noticeDays: 30, state: 'retired' });
    // Already January in UTC, still December in New York.
    await at('2027-01-01T04:00:00Z');
    expect(await alert(KEY)).toBeUndefined();
    await at('2027-01-01T06:00:00Z');
    expect(await alert(KEY)).toMatchObject({ status: 'active', title: '2 devices are near the end of their warranty', detail: { devices: 2, names: 'WAR-1, WAR-2' } });
    await announce();
    for (const day of ['02', '16', '31']) { await at(`2027-01-${day}T12:00:00Z`); await announce(); }
    expect(mails).toHaveLength(1);
  });

  it('stays closed when a person closes it, and opens again only for another device', async () => {
    await admin.call('POST', `/api/system/alerts/${(await alert(KEY))!.id}/resolve`);
    await at('2027-01-20T12:00:00Z');
    expect((await alert(KEY))!.status).toBe('resolved');
    await add('WAR-3', { boughtOn: '2024-02-10', warrantyYears: 3, noticeDays: 30 });
    await at('2027-01-21T12:00:00Z');
    expect(await alert(KEY)).toMatchObject({ status: 'active', detail: { devices: 3 } });
  });

  it('is brought up to date when one leaves service, and closed when none is left', async () => {
    await change(first, { state: 'retired' });
    await at('2027-01-22T12:00:00Z');
    expect(await alert(KEY)).toMatchObject({ status: 'active', detail: { devices: 2, names: 'WAR-2, WAR-3' } });
    await at('2027-02-21T12:00:00Z');
    expect((await alert(KEY))!.status).toBe('resolved');
  });
});

describe('the review of the register', () => {
  it('is asked for when it is due, once, and closed by recording it', async () => {
    const view = (await admin.call('GET', '/api/inventory/compliance')).body;
    expect(view).toMatchObject({ reviewMonths: 12, keepYears: 0, late: false, reviews: [] });
    await tellReview(database.db, org);
    expect(await alert('inventory.review')).toBeUndefined();
    const later = new Date(Date.now() + 400 * 86_400_000);
    await tellReview(database.db, org, later);
    expect(await alert('inventory.review')).toMatchObject({ status: 'active', detail: { due: view.due } });
    await admin.call('POST', `/api/system/alerts/${(await alert('inventory.review'))!.id}/resolve`);
    await tellReview(database.db, org, later);
    expect((await alert('inventory.review'))!.status).toBe('resolved');

    expect((await operator.call('POST', '/api/inventory/compliance/reviews', { note: '' })).status).toBe(403);
    const done = await admin.call('POST', '/api/inventory/compliance/reviews', { note: 'One laptop is being looked for.' });
    expect(done.body.reviews).toMatchObject([{ by: 'admin@example.com', inService: 2, out: 2, note: 'One laptop is being looked for.' }]);
    expect(await sql("select actor, detail from audit_events where action = 'inventory.register.reviewed'")).toMatchObject([{ actor: 'admin@example.com', detail: { inService: 2, out: 2 } }]);
  });

  it('can be set to other terms, and to none it does not know', async () => {
    expect((await admin.call('PUT', '/api/inventory/compliance', { reviewMonths: 4, keepYears: 0 })).status).toBe(400);
    expect((await operator.call('PUT', '/api/inventory/compliance', { reviewMonths: 6, keepYears: 0 })).status).toBe(403);
    expect((await admin.call('PUT', '/api/inventory/compliance', { reviewMonths: 0, keepYears: 0 })).body).toMatchObject({ due: null, late: false });
  });
});

describe('devices out of service', () => {
  it('are kept for ever until the company says how long, and then go from the day they left', async () => {
    const [old, recent, back] = [await add('OLD-1', { state: 'historical' }), await add('OLD-2'), await add('OLD-3', { state: 'retired' })];
    await change(recent, { state: 'retired' });
    await change(back, { state: 'active' });
    // Registered long ago; only the first has been out all that time.
    await sql("update inventory_devices set created_at = now() - interval '6 years' where id = any($1)", [[old, recent, back]]);
    expect(await dropOldDevices(database.db, org)).toBe(0);
    expect((await admin.call('GET', '/api/inventory/compliance')).body.leaving).toMatchObject({ 0: 0, 3: 1, 5: 1, 7: 0 });
    await admin.call('PUT', '/api/inventory/compliance', { reviewMonths: 12, keepYears: 7 });
    expect(await dropOldDevices(database.db, org)).toBe(0);
    await admin.call('PUT', '/api/inventory/compliance', { reviewMonths: 12, keepYears: 5 });
    expect(await dropOldDevices(database.db, org)).toBe(1);
    expect((await operator.call('GET', `${URL_}/${old}`)).status).toBe(404);
    for (const id of [recent, back]) expect((await operator.call('GET', `${URL_}/${id}`)).status).toBe(200);
    expect(await sql("select detail from audit_events where action = 'inventory.retention'")).toEqual([{ detail: { devices: 1, years: 5 } }]);
  });
});

describe('erasing a person', () => {
  it('leaves them in no table, list, export or history, and the history stands', async () => {
    const field = (await admin.call('POST', '/api/inventory/templates/fields', { name: 'Home phone', type: 'text', options: [], personal: true })).body as { id: string };
    const { templates } = (await admin.call('GET', '/api/inventory/templates')).body as { templates: { id: string; name: string; version: number }[] };
    const template = templates.find((entry) => entry.id === laptop)!;
    const { version, fields } = template as unknown as { version: number; fields: { field: string; from: string }[] };
    const definition = Object.fromEntries(['name', 'icon', 'kind', 'inReport', 'systems', 'otherSystems', 'mdrEither', 'whenKnown', 'tools', 'norms'].map((part) => [part, (template as unknown as Record<string, unknown>)[part]]));
    const saved = await admin.call('PUT', `/api/inventory/templates/${laptop}`, { version, definition: { ...definition, fields: [...fields, { field: field.id, from: 'each' }] } });
    expect(saved.status, JSON.stringify(saved.body)).toBe(200);

    const held = await add('ERA-1', { person: { name: 'Ana Lopez', email: 'ana@example.com' }, values: { [field.id]: '555-0100' } });
    const before = await add('ERA-2', { person: { name: 'Ana Lopez', email: 'ana@example.com' }, values: { [field.id]: '555-0101' } });
    await change(before, { state: 'spare' });
    const now = (await detail(before)).device;
    const edited = await operator.call('PUT', `${URL_}/${before}`, { version: now.version, device: { name: 'ERA-2', template: laptop, place: 'Office 1', category: '2', state: 'active', person: { name: 'Luis Perez', email: '' }, values: { [field.id]: '555-0199' } } });
    expect(edited.status, JSON.stringify(edited.body)).toBe(200);
    // Given back, and in nobody's hands since.
    const idle = await add('ERA-4', { person: { name: 'Ana Lopez', email: 'ana@example.com' }, values: { [field.id]: '555-0102' } });
    await change(idle, { state: 'spare' });
    const untouched = await add('ERA-5', { values: { [field.id]: '555-0300' } });
    await add('ERA-3', { note: 'Was on the desk of Ana Lopez.' });

    const people = (await admin.call('GET', '/api/inventory/people')).body as { id: string; name: string; devices: number }[];
    const ana = people.find((person) => person.name === 'Ana Lopez')!;
    expect(ana.devices).toBe(1);
    expect((await operator.call('DELETE', `/api/inventory/people/${ana.id}`)).status).toBe(403);
    expect((await admin.call('DELETE', `/api/inventory/people/${ana.id}`)).body).toEqual({ freed: 1, mentioned: ['ERA-2', 'ERA-3'] });
    expect((await admin.call('DELETE', `/api/inventory/people/${ana.id}`)).status).toBe(404);

    const after = await detail(held);
    expect(after.device.person).toBeNull();
    expect(after.history.map((event: { action: string }) => event.action)).toEqual(['edited', 'created']);
    expect((await detail(before)).device).toMatchObject({ person: { name: 'Luis Perez' }, values: { [field.id]: '555-0199' } });
    await sql("update inventory_devices set note = '' where name = 'ERA-3'");
    const everything = JSON.stringify([await sql('select * from inventory_devices'), await sql('select * from inventory_people'), await sql('select * from inventory_device_events'), await sql('select * from audit_events'), (await operator.call('GET', '/api/inventory/lists')).body]);
    for (const trace of ['Ana Lopez', 'ana@example.com', '555-0100', '555-0101', '555-0102']) expect(everything).not.toContain(trace);
    const file = (await operator.download(`${URL_}/export`, { filter: {}, format: 'csv', people: true, language: 'en' })).content.toString();
    expect(file).not.toMatch(/Ana Lopez|555-010/);
    expect(file).toContain('Luis Perez');
    expect((await detail(untouched)).device.values).toEqual({ [field.id]: '555-0300' });
  });

  it('never reaches another organization', async () => {
    const [other] = await database.db.insert(organizations).values({ name: 'Other Co' }).returning();
    const [person] = await sql<{ id: string }>("insert into inventory_people (org_id, name, email, created_by) values ($1, 'Eva Ruiz', '', 'x') returning id", [other!.id]);
    await sql("insert into inventory_reviews (org_id, by, in_service, needs, out, note) values ($1, 'x', 9, 9, 9, 'Theirs')", [other!.id]);
    expect((await admin.call('DELETE', `/api/inventory/people/${person!.id}`)).status).toBe(404);
    expect(JSON.stringify((await admin.call('GET', '/api/inventory/people')).body)).not.toContain('Eva Ruiz');
    expect(JSON.stringify((await admin.call('GET', '/api/inventory/compliance')).body)).not.toContain('Theirs');
  });
});
