import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { downloadRelease, isNewer, latestRelease, checkToken } from '../dist/index.js';

const source = { repository: 'owner/name', token: 'read-only-token' };
const release = (tag: string, extra: object = {}) => ({ tag_name: tag, body: `notes of ${tag}`, draft: false, prerelease: false, assets: [], ...extra });
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

describe('versions', () => {
  it('puts a pre-release before its release and compares numbers, not text', () => {
    expect(isNewer('8.0.0', '8.0.0-rc.1')).toBe(true);
    expect(isNewer('8.0.0-rc.2', '8.0.0-rc.1')).toBe(true);
    expect(isNewer('8.0.0-rc.1', '8.0.0')).toBe(false);
    expect(isNewer('8.10.0', '8.9.0')).toBe(true);
    expect(isNewer('8.1.0', '8.1.0')).toBe(false);
  });
});

describe('finding releases on GitHub', () => {
  it('asks for the latest full release with the token, and says there is none on a 404', async () => {
    let seen: { url: string; authorization: string | null } | undefined;
    const answer = await latestRelease(source, async (url, init) => {
      seen = { url: String(url), authorization: new Headers(init?.headers).get('authorization') };
      return json(release('v8.1.0'));
    });
    expect(seen).toEqual({ url: 'https://api.github.com/repos/owner/name/releases/latest', authorization: 'Bearer read-only-token' });
    expect(answer).toMatchObject({ version: '8.1.0', notes: 'notes of v8.1.0' });
    expect(await latestRelease(source, async () => json({}, 404))).toBeNull();
    await expect(latestRelease(source, async () => json({}, 401))).rejects.toThrow('401');
  });

  it('on the next channel takes the newest published version, skipping drafts and other tags', async () => {
    const answer = await latestRelease({ ...source, channel: 'next' }, async () =>
      json([release('v8.0.0'), release('v8.2.0-rc.1', { prerelease: true }), release('v9.0.0', { draft: true }), release('nightly'), release('v8.1.0')]),
    );
    expect(answer?.version).toBe('8.2.0-rc.1');
    expect(answer?.prerelease).toBe(true);
  });

  it('refuses a repository name that is not owner/name', async () => {
    await expect(latestRelease({ ...source, repository: '../../etc' }, async () => json({}))).rejects.toThrow('owner/name');
  });
});

describe('downloading a release', () => {
  const folders: string[] = [];
  afterAll(async () => {
    for (const folder of folders) await rm(folder, { recursive: true, force: true });
  });

  it('downloads the manifest and the archive it names, with the token, into a folder of its own', async () => {
    const folder = await mkdtemp(join(tmpdir(), 'download-'));
    folders.push(folder);
    const calls: string[] = [];
    const fetcher = async (url: string | URL | Request, init?: RequestInit) => {
      calls.push(`${String(url)} ${new Headers(init?.headers).get('accept')}`);
      if (String(url).endsWith('/assets/1')) return new Response(JSON.stringify({ version: '8.1.0', file: 'platform-8.1.0.zip', sha256: 'x', signature: 'y' }));
      return new Response('archive bytes');
    };
    const manifest = await downloadRelease(
      { version: '8.1.0', notes: '', prerelease: false, assets: [{ name: 'platform-8.1.0.json', url: 'https://api.github.com/repos/owner/name/releases/assets/1' }, { name: 'platform-8.1.0.zip', url: 'https://api.github.com/repos/owner/name/releases/assets/2' }] },
      source, folder, fetcher as typeof fetch,
    );
    expect(manifest).toBe(join(folder, '8.1.0', 'platform-8.1.0.json'));
    expect(await readFile(join(folder, '8.1.0', 'platform-8.1.0.zip'), 'utf8')).toBe('archive bytes');
    expect(calls.every((call) => call.endsWith('application/octet-stream'))).toBe(true);
  });

  it('refuses a manifest that names an archive with a path, or a release without its files', async () => {
    const folder = await mkdtemp(join(tmpdir(), 'download-'));
    folders.push(folder);
    const assets = [{ name: 'platform-8.1.0.json', url: 'https://api.github.com/x/assets/1' }];
    const evil = async () => new Response(JSON.stringify({ file: '..\\..\\evil.zip' }));
    await expect(downloadRelease({ version: '8.1.0', notes: '', prerelease: false, assets }, source, folder, evil as unknown as typeof fetch)).rejects.toThrow('valid archive');
    await expect(downloadRelease({ version: '8.1.0', notes: '', prerelease: false, assets: [] }, source, folder)).rejects.toThrow('no platform-8.1.0.json');
  });
});

describe('checking the token at setup', () => {
  const answering = (status: number) => (async () => new Response('{}', { status })) as typeof fetch;
  it('accepts a token the repository shows, and says why another does not work', async () => {
    expect(await checkToken('owner/name', 'token', answering(200))).toBeNull();
    expect(await checkToken('owner/name', 'token', answering(404))).toContain('repository access');
    expect(await checkToken('owner/name', 'token', answering(401))).toContain('mistyped or expired');
    expect(await checkToken('owner/name', 'token', (async () => { throw new Error('offline'); }) as typeof fetch)).toContain('could not be reached');
  });
  it('sends the token only to GitHub, in the header', async () => {
    let seen: { url: string; auth: string } | undefined;
    await checkToken('owner/name', 'secret-token', (async (url: string, init: RequestInit) => {
      seen = { url, auth: (init.headers as Record<string, string>).Authorization! };
      return new Response('{}');
    }) as unknown as typeof fetch);
    expect(seen).toEqual({ url: 'https://api.github.com/repos/owner/name/releases?per_page=1', auth: 'Bearer secret-token' });
  });
});
