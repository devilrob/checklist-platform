import { connect, organizations } from '@platform/db';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PASSWORD, startPlatform } from './harness.js';

type Platform = Awaited<ReturnType<typeof startPlatform>>;
type Client = ReturnType<Platform['client']>;
interface Template { id: string; name: string; version: number; inUse: number; archived: boolean; systems: string[]; norms: string[]; fields: { field: string; from: string }[]; pending: { by: string; parts: string[] } | null; [key: string]: unknown }

let platform: Platform;
let admin: Client;
let second: Client;
let operator: Client;
let viewer: Client;
let database: ReturnType<typeof connect>;

async function sql<T extends object>(text: string, values: unknown[] = []): Promise<T[]> {
  const client = new pg.Client({ connectionString: platform.config.DATABASE_URL });
  await client.connect();
  try {
    return (await client.query<T>(text, values)).rows;
  } finally {
    await client.end();
  }
}

const URL = '/api/inventory/templates';
const PARTS = ['name', 'icon', 'kind', 'inReport', 'systems', 'otherSystems', 'mdrEither', 'whenKnown', 'fields', 'tools', 'norms'];
const all = async (client: Client = admin) => (await client.call('GET', URL)).body as { templates: Template[]; fields: { id: string; name: string; inUse: number }[] };
const named = async (name: string) => (await all()).templates.find((template) => template.name === name)!;
const definition = (template: Template) => Object.fromEntries(PARTS.map((part) => [part, template[part]]));
const save = async (name: string, changes: object, client: Client = admin) => {
  const template = await named(name);
  return client.call('PUT', `${URL}/${template.id}`, { version: template.version, definition: { ...definition(template), ...changes } });
};
const decide = async (name: string, approve: boolean, client: Client) => { const template = await named(name); return client.call('POST', `${URL}/${template.id}/decision`, { version: template.version, approve }); };
const register = (name: string, template: string, more: object = {}) => operator.call('POST', '/api/inventory/devices', { devices: [{ name, template, place: 'Office 1', category: '2', ...more }] });

beforeAll(async () => {
  platform = await startPlatform();
  admin = platform.client();
  const code = await platform.setupCode();
  await admin.call('POST', '/api/setup', { organizationName: 'Example Co', displayName: 'Admin', email: 'admin@example.com', password: PASSWORD, code });
  await admin.signIn('admin@example.com');
  second = await platform.account(admin, 'admin', 'second@example.com');
  operator = await platform.account(admin, 'operator', 'operator@example.com');
  viewer = await platform.account(admin, 'viewer', 'viewer@example.com');
  database = connect(platform.config.DATABASE_URL);
});

afterAll(async () => {
  await database.close();
  await platform.stop();
});

describe('the templates of a company', () => {
  it('start from what its settings ask today, once, and only an administrator makes them', async () => {
    const settings = (await admin.call('GET', '/api/inventory/settings')).body;
    await admin.call('PUT', '/api/inventory/settings', { ...settings, expectations: { ...settings.expectations, laptop: { locationLogic: true, ad: true, manageEngine: false, intune: true, mdr: false } } });
    expect((await viewer.call('GET', URL)).status).toBe(403);
    expect((await operator.call('POST', `${URL}/factory`, {})).status).toBe(403);
    expect((await admin.call('POST', `${URL}/factory`, {})).body).toEqual({ created: 34 });
    expect((await admin.call('POST', `${URL}/factory`, {})).body).toEqual({ created: 0 });
    expect((await named('Laptop')).systems).toEqual(['ad', 'intune']);
    expect((await all(operator)).templates).toHaveLength(34);
  });

  it('are made with a name and a picture, and no two have the same name', async () => {
    const made = await admin.call('POST', URL, { name: 'Projector', icon: 'projector' });
    expect(made.status).toBe(201);
    expect((await admin.call('POST', URL, { name: 'PROJECTOR', icon: 'box' }))).toMatchObject({ status: 409, body: { error: 'template_name_in_use' } });
    expect((await admin.call('POST', URL, { name: 'Other', icon: 'nothing' })).status).toBe(400);
    expect((await save('Projector', { name: 'laptop' })).body.error).toBe('template_name_in_use');
    expect((await save('Projector', { systems: ['locationLogic'] })).status).toBe(400);
    expect((await save('Projector', { fields: [] }))).toMatchObject({ status: 400, body: { error: 'template_field_required' } });
    expect((await save('Projector', { inReport: true }, operator)).status).toBe(403);
    expect((await save('Projector', { inReport: true })).body).toEqual({ waiting: false });
    expect(await named('Projector')).toMatchObject({ inReport: true, version: 2, updatedBy: 'admin@example.com' });
  });

  it('refuse a save made over someone else\'s change', async () => {
    const old = await named('Projector');
    expect((await save('Projector', { icon: 'box' }, second)).status).toBe(200);
    expect(await admin.call('PUT', `${URL}/${old.id}`, { version: old.version, definition: { ...definition(old), icon: 'tv' } })).toMatchObject({ status: 409, body: { error: 'changed_since' } });
    expect(await named('Projector')).toMatchObject({ icon: 'box' });
  });
});

describe('a template that has to comply with SOX', () => {
  it('changes only when someone else approves it, and stays as it was meanwhile', async () => {
    expect((await save('Server', { systems: ['ad', 'manageEngine'] })).body).toEqual({ waiting: true });
    expect(await named('Server')).toMatchObject({ systems: ['ad'], pending: { by: 'admin@example.com', parts: ['systems'] } });
    expect(await decide('Server', true, admin)).toMatchObject({ status: 403, body: { error: 'own_request' } });
    expect((await decide('Server', true, operator)).status).toBe(403);
    expect((await decide('Server', true, second)).status).toBe(200);
    expect(await named('Server')).toMatchObject({ systems: ['ad', 'manageEngine'], pending: null, updatedBy: 'admin@example.com' });
    expect((await decide('Server', true, second)).body.error).toBe('template_nothing_pending');
  });

  it('cannot be freed of SOX, or approved after someone rewrote the request, by one person alone', async () => {
    expect((await save('Server', { norms: ['iso', 'nis'] })).body).toEqual({ waiting: true });
    const asked = await named('Server');
    // Whoever rewrites the request is the one who asks from then on.
    expect((await save('Server', { inReport: false }, second)).body).toEqual({ waiting: true });
    expect(await second.call('POST', `${URL}/${asked.id}/decision`, { version: asked.version, approve: true })).toMatchObject({ status: 409, body: { error: 'changed_since' } });
    expect((await decide('Server', true, second)).body.error).toBe('own_request');
    expect((await decide('Server', false, admin)).status).toBe(200);
    expect(await named('Server')).toMatchObject({ norms: ['iso', 'nis', 'sox'], inReport: true, pending: null });
  });

  it('forgets a request that is saved again as it was', async () => {
    await save('Server', { inReport: false });
    expect((await named('Server')).pending).not.toBeNull();
    expect((await save('Server', {})).body).toEqual({ waiting: false });
    expect(await named('Server')).toMatchObject({ inReport: true, pending: null });
  });
});

describe('the data a company makes for itself', () => {
  it('is carried by its templates, and not deleted while one carries it or waits to', async () => {
    const lumens = (await admin.call('POST', `${URL}/fields`, { name: 'Lumens', type: 'number' })).body.id;
    expect((await admin.call('POST', `${URL}/fields`, { name: 'lumens', type: 'text' })).body.error).toBe('field_name_in_use');
    expect((await admin.call('POST', `${URL}/fields`, { name: 'Colour', type: 'choice', options: ['Red'] })).status).toBe(400);
    expect((await operator.call('POST', `${URL}/fields`, { name: 'Weight', type: 'number' })).status).toBe(403);
    // It would take the place of a column of the sheets, in either language.
    for (const name of ['name', 'Nombre', 'Depends on']) expect((await admin.call('POST', `${URL}/fields`, { name, type: 'text' })).body.error).toBe('field_name_in_use');
    const projector = await named('Projector');
    expect((await save('Projector', { fields: [...projector.fields, { field: lumens, from: 'each' }] })).status).toBe(200);
    expect((await admin.call('DELETE', `${URL}/fields/${lumens}`)).body.error).toBe('field_in_use');
    expect((await save('Projector', { fields: projector.fields })).status).toBe(200);
    const server = await named('Server');
    expect((await save('Server', { fields: [...server.fields, { field: lumens, from: 'each' }] })).body).toEqual({ waiting: true });
    expect((await admin.call('DELETE', `${URL}/fields/${lumens}`)).body.error).toBe('field_in_use');
    await decide('Server', false, second);
    expect((await admin.call('DELETE', `${URL}/fields/${lumens}`)).status).toBe(200);
    expect((await save('Projector', { fields: [...projector.fields, { field: lumens, from: 'each' }] })).body.error).toBe('template_field_unknown');
  });
});

describe('devices and their template', () => {
  it('keep one in use from being deleted; archived, it takes no new devices', async () => {
    const projector = await named('Projector');
    const { body } = await register('PRJ-1', projector.id);
    expect((await admin.call('DELETE', `${URL}/${projector.id}`))).toMatchObject({ status: 409, body: { error: 'template_in_use' } });
    expect((await admin.call('POST', `${URL}/${projector.id}/archive`, { archived: true })).status).toBe(200);
    expect(await named('Projector')).toMatchObject({ archived: true, inUse: 1 });
    expect(await register('PRJ-2', projector.id)).toMatchObject({ status: 400, body: { error: 'template_invalid', devices: ['PRJ-2'] } });
    // The one that has it is still kept up to date.
    const { device } = (await operator.call('GET', `/api/inventory/devices/${body.ids[0]}`)).body;
    const fields = Object.fromEntries(['name', 'template', 'tag', 'serial', 'maker', 'model', 'state', 'place', 'owner', 'category', 'boughtOn', 'warrantyYears', 'noticeDays', 'ips', 'note'].map((field) => [field, device[field]]));
    expect((await operator.call('PUT', `/api/inventory/devices/${device.id}`, { version: 1, device: { ...fields, place: 'Gym' } })).status).toBe(200);
    const moved = await operator.call('PUT', `/api/inventory/devices/${device.id}`, { version: 2, device: { ...fields, place: 'Gym', template: (await named('Television')).id } });
    expect(moved.body.history[0].changes).toMatchObject([{ field: 'template', from: projector.id }]);
    expect((await admin.call('DELETE', `${URL}/${projector.id}`)).status).toBe(200);
    expect(await named('Projector')).toBeUndefined();
  });

  it('are asked for what the template says as soon as it changes, and count in the report only if it says so', async () => {
    await register('PAD-1', (await named('iPad')).id);
    await register('TV-9', (await named('Television')).id);
    await admin.upload('/api/inventory/snapshots?source=intune', 'intune.csv', Buffer.from('Device name,OS\nOTHER-1,Windows 11\n'));
    await admin.call('PUT', '/api/inventory/origin', { origin: 'register' });
    const missing = async (key: string) => (await admin.call('GET', `/api/inventory/assets?q=${key}`)).body.items[0].missing;
    const noted = async () => ((await admin.call('GET', '/api/inventory/notes')).body.items as { device: string }[]).map((item) => item.device);
    const covered = async () => ((await admin.call('GET', '/api/inventory/vulnerabilities/coverage')).body.items as { key: string }[]).map((item) => item.key);
    expect(await missing('PAD-1')).toEqual([]);
    expect((await save('iPad', { systems: ['intune'] })).body).toEqual({ waiting: false });
    expect(await missing('PAD-1')).toEqual(['intune']);
    expect(await noted()).not.toContain('PAD-1');
    expect(await covered()).not.toContain('PAD-1');
    await save('iPad', { inReport: true });
    expect(await noted()).toContain('PAD-1');
    expect(await covered()).toContain('PAD-1');
    expect(await covered()).not.toContain('TV-9');
  });

  it('are never hidden from the coverage once a scan finds something on them', async () => {
    const now = Date.now();
    const at = (hours: number) => new Date(now - hours * 3_600_000).toISOString();
    const report = `<report id="r-1"><report id="r-1"><scan_run_status>Done</scan_run_status><scan_start>${at(0.02)}</scan_start><scan_end>${at(0.01)}</scan_end><task id="t-1"><name>Task</name></task>
      <host><ip>192.0.2.60</ip><end>${at(0.01)}</end><detail><name>hostname</name><value>TV-9</value></detail></host>
      <results max="100" start="1"><result id="x-1"><name>Old TLS</name><host>192.0.2.60<hostname>TV-9</hostname></host><port>443/tcp</port><nvt oid="1.2.3"><cves/></nvt><severity>7.5</severity><qod><value>98</value></qod></result></results></report></report>`;
    expect((await admin.upload('/api/inventory/vulnerabilities/reports', 'scan.xml', Buffer.from(report))).status).toBe(201);
    expect(((await admin.call('GET', '/api/inventory/vulnerabilities/coverage')).body.items as { key: string }[]).map((item) => item.key)).toContain('TV-9');
  });
});

describe('the audit and the walls between companies', () => {
  it('records every step with the parts that changed', async () => {
    const events = await sql<{ action: string; detail: unknown }>("select action, detail from audit_events where action like 'inventory.template%' or action like 'inventory.field%'");
    expect(new Set(events.map((event) => event.action.replace('inventory.', '')))).toEqual(new Set([
      'templates.created', 'template.created', 'template.changed', 'template.proposed', 'template.approved', 'template.rejected', 'template.withdrawn', 'template.archived', 'template.deleted', 'field.created', 'field.deleted',
    ]));
    expect(events).toContainEqual({ action: 'inventory.template.approved', detail: { parts: ['systems'], askedBy: 'admin@example.com' } });
  });

  it('never shows, uses or changes what another organization has', async () => {
    const [other] = await database.db.insert(organizations).values({ name: 'Other Co' }).returning();
    const [foreign] = await sql<{ id: string }>(`insert into inventory_templates (org_id, name, icon, kind, in_report, systems, mdr_either, when_known, fields, tools, norms, updated_by)
      select $1, 'Laptop', icon, kind, in_report, systems, mdr_either, when_known, fields, tools, norms, 'x' from inventory_templates where name = 'Laptop' returning id`, [other!.id]);
    const [field] = await sql<{ id: string }>("insert into inventory_fields (org_id, name, type, options, personal, created_by) values ($1, 'Secret', 'text', '[]', false, 'x') returning id", [other!.id]);
    const mine = await all();
    expect(mine.templates.some((template) => template.id === foreign!.id) || mine.fields.length > 0).toBe(false);
    const laptop = await named('Laptop');
    const answers = [
      await admin.call('PUT', `${URL}/${foreign!.id}`, { version: 1, definition: { ...definition(laptop), name: 'Mine' } }), await admin.call('POST', `${URL}/${foreign!.id}/decision`, { version: 1, approve: true }),
      await admin.call('POST', `${URL}/${foreign!.id}/archive`, { archived: true }), await admin.call('DELETE', `${URL}/${foreign!.id}`), await admin.call('DELETE', `${URL}/fields/${field!.id}`),
    ];
    expect(answers.map((answer) => answer.status)).toEqual([404, 404, 404, 404, 404]);
    expect((await register('MINE-1', foreign!.id)).body.error).toBe('template_invalid');
    expect((await save('Laptop', { fields: [...laptop.fields, { field: field!.id, from: 'each' }] })).body.error).toBe('template_field_unknown');
    expect(await sql('select name, archived, version from inventory_templates where id = $1', [foreign!.id])).toEqual([{ name: 'Laptop', archived: false, version: 1 }]);
  });
});
