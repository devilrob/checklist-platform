import { connect, organizationImages, organizations } from '@platform/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { imageType } from '../dist/controllers/branding.js';
import { PASSWORD, startPlatform } from './harness.js';

let platform: Awaited<ReturnType<typeof startPlatform>>;
let admin: ReturnType<typeof platform.client>;

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(40, 1)]);

beforeAll(async () => {
  platform = await startPlatform();
  admin = platform.client();
});

afterAll(() => platform?.stop());

describe('what shows before anyone signs in', () => {
  it('has no name until the company exists, then its name, version and whether there is a logo', async () => {
    const before = (await platform.client().call('GET', '/api/branding')).body;
    expect(before).toMatchObject({ name: '', images: { logo: 0, logoDark: 0, icon: 0 }, directory: false });
    expect(before.version).toMatch(/^\d+\.\d+\.\d+/);
    await admin.call('POST', '/api/setup', { organizationName: 'Example Co', displayName: 'Admin', email: 'admin@example.com', password: PASSWORD, code: await platform.setupCode() });
    expect((await platform.client().call('GET', '/api/branding')).body).toMatchObject({ name: 'Example Co', images: { logo: 0 } });
    expect((await platform.client().call('GET', '/api/branding/images/logo')).status).toBe(404);
  });
});

describe('the company logo', () => {
  it('accepts a real image only, small, from someone who manages settings, and serves it to everyone', async () => {
    await admin.signIn('admin@example.com');
    expect((await admin.upload('/api/branding/images/logo', 'logo.png', Buffer.from('<svg onload=alert(1)></svg>'), 'PUT')).body.error).toBe('logo_type');
    expect((await admin.upload('/api/branding/images/logo', 'logo.png', Buffer.from('not an image at all, renamed'), 'PUT')).status).toBe(400);
    expect((await admin.upload('/api/branding/images/logo', 'big.png', Buffer.concat([PNG, Buffer.alloc(600 * 1024)]), 'PUT')).status).toBe(413);
    expect((await admin.upload('/api/branding/images/logo', 'logo.png', PNG, 'PUT')).status).toBe(200);
    const shown = (await platform.client().call('GET', '/api/branding')).body;
    expect(shown.images).toMatchObject({ logoDark: 0, icon: 0 });
    // Each one has its own place.
    expect((await admin.upload('/api/branding/images/logoDark', 'dark.png', PNG, 'PUT')).status).toBe(200);
    expect((await admin.upload('/api/branding/images/banner', 'x.png', PNG, 'PUT')).status).toBe(400);
    expect(shown.images.logo).toBeGreaterThan(0);
    const logo = await platform.client().download('/api/branding/images/logo');
    expect([logo.status, logo.headers['content-type']]).toEqual([200, 'image/png']);
    expect(logo.content.equals(PNG)).toBe(true);
    expect(logo.headers['content-security-policy']).toContain("default-src 'none'");
  });

  it('can be removed, and is not for people who cannot manage settings', async () => {
    await admin.call('POST', '/api/users', { email: 'viewer@example.com', displayName: 'Viewer', role: 'viewer', password: PASSWORD });
    const viewer = platform.client();
    await viewer.signIn('viewer@example.com');
    await viewer.call('POST', '/api/auth/password', { currentPassword: PASSWORD, newPassword: `${PASSWORD}-2` });
    await viewer.signIn('viewer@example.com', `${PASSWORD}-2`);
    expect((await viewer.upload('/api/branding/images/logo', 'logo.png', PNG, 'PUT')).status).toBe(403);
    expect((await viewer.call('DELETE', '/api/branding/images/logo')).status).toBe(403);
    expect((await admin.call('DELETE', '/api/branding/images/logo')).status).toBe(200);
    expect((await platform.client().call('GET', '/api/branding')).body.images).toMatchObject({ logo: 0 });
    expect((await platform.client().call('GET', '/api/branding/images/logo')).status).toBe(404);
    expect((await admin.call('GET', '/api/auth/me')).body.idleMinutes).toBe(60);
  });

  it('shows a person their own company, not the first one of the installation', async () => {
    const database = connect(platform.config.DATABASE_URL);
    try {
      const [older] = await database.db.insert(organizations).values({ name: 'Older Co', createdAt: new Date(0) }).returning();
      const theirs = Buffer.concat([PNG, Buffer.from('theirs')]);
      await database.db.insert(organizationImages).values({ orgId: older!.id, kind: 'logo', content: theirs, type: 'image/png' });
      expect((await admin.upload('/api/branding/images/logo', 'logo.png', PNG, 'PUT')).status).toBe(200);
      expect((await platform.client().call('GET', '/api/branding')).body.name).toBe('Older Co');
      expect((await platform.client().download('/api/branding/images/logo')).content.equals(theirs)).toBe(true);
      const own = (await admin.call('GET', '/api/branding/own')).body;
      expect(own).toMatchObject({ name: 'Example Co', path: '/api/branding/own/images' });
      const logo = await admin.download(`${own.path}/logo`);
      expect(logo.content.equals(PNG)).toBe(true);
      expect(logo.headers['cache-control']).toContain('private');
      expect((await platform.client().call('GET', '/api/branding/own')).status).toBe(401);
      expect((await platform.client().call('GET', '/api/branding/own/images/logo')).status).toBe(401);
    } finally {
      await database.close();
    }
  });

  it('recognizes images by their first bytes', () => {
    expect(imageType(PNG)).toBe('image/png');
    expect(imageType(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]))).toBe('image/jpeg');
    expect(imageType(Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBPVP8 ')]))).toBe('image/webp');
    expect(imageType(Buffer.from('GIF89a......'))).toBeNull();
    expect(imageType(Buffer.alloc(0))).toBeNull();
  });
});
