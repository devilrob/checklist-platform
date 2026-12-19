import { hashPassword } from '@platform/core';
import { connect, organizations, users } from '@platform/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ensureGroups, setRoleGroup } from '../dist/groups.js';
import { PASSWORD, startPlatform } from './harness.js';

// A one-pixel PNG: the content check wants real image bytes.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

describe('files belong to one company and are served safely', () => {
  let platform: Awaited<ReturnType<typeof startPlatform>>;
  let admin: ReturnType<typeof platform.client>;
  let stranger: ReturnType<typeof platform.client>;
  let database: ReturnType<typeof connect>;
  const ids: Record<string, string> = {};

  beforeAll(async () => {
    platform = await startPlatform();
    admin = platform.client();
    await admin.call('POST', '/api/setup', { organizationName: 'Example Co', displayName: 'Admin', email: 'admin@example.com', password: PASSWORD, code: await platform.setupCode() });
    await admin.signIn('admin@example.com');
    database = connect(platform.config.DATABASE_URL);
    // A second company, with its own administrator, in the same database.
    const [other] = await database.db.insert(organizations).values({ name: 'Other Co' }).returning();
    await ensureGroups(database.db, other!.id);
    const [person] = await database.db.insert(users).values({ orgId: other!.id, email: 'admin@other.example', displayName: 'Other Admin', passwordHash: await hashPassword(PASSWORD), role: 'admin' }).returning();
    await database.db.transaction((tx) => setRoleGroup(tx, other!.id, person!.id, 'admin'));
    stranger = platform.client();
    await stranger.signIn('admin@other.example');
    for (const [name, path] of [['checklist', '/api/checklist/files'], ['inspections', '/api/inspections/files'], ['knowledge', '/api/knowledge/files']] as const) {
      const made = await admin.upload(path, 'photo.png', PNG);
      expect(made.status).toBe(201);
      ids[name] = made.body.id ?? made.body.fileId;
    }
  });
  afterAll(async () => {
    await database?.close();
    await platform?.stop();
  });

  const urls = (id: (name: string) => string) => ({
    checklist: `/api/checklist/files/${id('checklist')}`,
    inspections: `/api/inspections/files/${id('inspections')}`,
    knowledge: `/api/knowledge/files/${id('knowledge')}`,
  });

  it('are never given to an administrator of another company, whatever the module', async () => {
    for (const [name, url] of Object.entries(urls((key) => ids[key]!))) {
      expect([name, (await stranger.download(url)).status]).toEqual([name, 404]);
    }
  });

  it('are given to the company that owns them, shown as an image only when they are one, and never sniffed', async () => {
    for (const [name, url] of Object.entries(urls((key) => ids[key]!))) {
      const response = await admin.download(url);
      expect([name, response.status]).toEqual([name, 200]);
      expect(response.headers['content-type']).toBe('image/png');
      expect(response.headers['x-content-type-options']).toBe('nosniff');
      expect(String(response.headers['cache-control'])).toContain('private');
    }
  });

  it('are served as a download, not shown, when they are not an image or a PDF', async () => {
    const note = await admin.upload('/api/knowledge/files', 'notes.txt', Buffer.from('plain'));
    const response = await admin.download(`/api/knowledge/files/${note.body.fileId}`);
    expect(response.headers['content-disposition']).toMatch(/^attachment/);
    expect(response.headers['content-type']).toContain('text/plain');
  });

  it('need a signed-in person', async () => {
    for (const url of Object.values(urls((key) => ids[key]!))) expect((await platform.client().download(url)).status).toBe(401);
  });
});
