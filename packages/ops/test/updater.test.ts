import { mkdir, mkdtemp, readFile, rm, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { handleRequest, paths, serviceDefinition, readUpdateStatus, requestUpdate, runUpdater, updaterAlive, updatePaths } from '../dist/index.js';

let root: string;
let data: string;

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'updater-'));
  data = paths(root).data;
  await mkdir(data, { recursive: true });
  await mkdir(join(root, 'data'), { recursive: true });
});
afterAll(() => rm(root, { recursive: true, force: true }));

const succeed = async (report: (message: string) => void) => {
  report('Downloading');
  report('Installing');
  return { to: '8.2.0', restart: true };
};

describe('asking for an update', () => {
  it('queues one request at a time and carries no version or path', async () => {
    expect(await requestUpdate(data, 'ana@example.com')).toEqual({ id: expect.any(String) });
    expect(await requestUpdate(data, 'ana@example.com')).toBe('busy');
    expect(Object.keys(JSON.parse(await readFile(updatePaths(data).request, 'utf8'))).sort()).toEqual(['action', 'id', 'requestedAt', 'requestedBy']);
    await rm(updatePaths(data).dir, { recursive: true, force: true });
  });

  it('lets only one of several simultaneous requests through', async () => {
    const results = await Promise.all(Array.from({ length: 5 }, () => requestUpdate(data, 'ana@example.com')));
    expect(results.filter((result) => result !== 'busy')).toHaveLength(1);
    await rm(updatePaths(data).dir, { recursive: true, force: true });
  });

  it('recovers from an empty request file left by a crash', async () => {
    await mkdir(updatePaths(data).dir, { recursive: true });
    await writeFile(updatePaths(data).request, '');
    const old = new Date(Date.now() - 3_600_000);
    await utimes(updatePaths(data).request, old, old);
    expect(await requestUpdate(data, 'ana@example.com')).toEqual({ id: expect.any(String) });
    await rm(updatePaths(data).dir, { recursive: true, force: true });
  });

  it('allows a new request once an old one is stale', async () => {
    expect(await requestUpdate(data, 'ana@example.com', new Date(Date.now() - 20 * 60_000))).toEqual({ id: expect.any(String) });
    expect(await requestUpdate(data, 'ana@example.com')).toEqual({ id: expect.any(String) });
    await rm(updatePaths(data).dir, { recursive: true, force: true });
  });
});

describe('the updater', () => {
  it('does nothing without a request', async () => {
    expect(await handleRequest(root, data, succeed)).toBe('none');
  });

  it('claims the request, records the steps and says it must restart after a changed version', async () => {
    await requestUpdate(data, 'ana@example.com');
    expect(await handleRequest(root, data, succeed)).toBe('restart');
    expect(await readUpdateStatus(data)).toMatchObject({ state: 'done', requestedBy: 'ana@example.com', to: '8.2.0', error: null });
    expect((await readUpdateStatus(data))!.steps).toEqual(['Downloading', 'Installing']);
    // Claimed: the same request is not carried out twice.
    expect(await handleRequest(root, data, succeed)).toBe('none');
  });

  it('records a failure with its reason and does not restart', async () => {
    await requestUpdate(data, 'ana@example.com', new Date(Date.now() - 20 * 60_000 + 60_000 * 15));
    await rm(updatePaths(data).status, { force: true });
    await mkdir(updatePaths(data).dir, { recursive: true });
    await writeFile(updatePaths(data).request, JSON.stringify({ id: 'x', requestedBy: 'ana@example.com', requestedAt: new Date().toISOString() }));
    expect(await handleRequest(root, data, async () => { throw new Error('The release signature does not match the trusted key'); })).toBe('handled');
    expect(await readUpdateStatus(data)).toMatchObject({ state: 'failed', error: 'The release signature does not match the trusted key' });
  });

  it('ignores a request that is too old or malformed', async () => {
    await writeFile(updatePaths(data).request, JSON.stringify({ id: 'old', requestedBy: 'ana@example.com', requestedAt: new Date(Date.now() - 3_600_000).toISOString() }));
    let ran = false;
    expect(await handleRequest(root, data, async () => { ran = true; return { to: null, restart: false }; })).toBe('handled');
    await writeFile(updatePaths(data).request, '{ not json');
    expect(await handleRequest(root, data, async () => { ran = true; return { to: null, restart: false }; })).toBe('none');
    expect(ran).toBe(false);
  });

  it('reports in while it runs, and stops when asked or after an update that replaces it', async () => {
    const stop = new AbortController();
    let restarted = false;
    await rm(updatePaths(data).dir, { recursive: true, force: true });
    const running = runUpdater(root, data, succeed, { intervalMs: 20, signal: stop.signal, onRestart: () => { restarted = true; } });
    await expect.poll(() => updaterAlive(data), { timeout: 5000 }).toBe(true);
    await requestUpdate(data, 'ana@example.com');
    await running;
    expect(restarted).toBe(true);
    expect(await updaterAlive(data, Date.now() + 60_000)).toBe(false);
    const again = new AbortController();
    const idle = runUpdater(root, data, succeed, { intervalMs: 20, signal: again.signal });
    again.abort();
    await idle;
  });

  it('keeps reporting in while a long update runs', async () => {
    const stop = new AbortController();
    await rm(updatePaths(data).dir, { recursive: true, force: true });
    let release!: () => void;
    const slow = () => new Promise<{ to: null; restart: false }>((done) => { release = () => done({ to: null, restart: false }); });
    const running = runUpdater(root, data, slow, { intervalMs: 20, signal: stop.signal });
    await new Promise((done) => setTimeout(done, 100));
    await requestUpdate(data, 'ana@example.com');
    await expect.poll(async () => (await readUpdateStatus(data))?.state, { timeout: 5000 }).toBe('running');
    const first = await readFile(updatePaths(data).heartbeat, 'utf8');
    await expect.poll(async () => readFile(updatePaths(data).heartbeat, 'utf8'), { timeout: 5000 }).not.toBe(first);
    release();
    stop.abort();
    await running;
  });

  it('marks an update cut short by a restart as failed instead of leaving it running', async () => {
    await mkdir(updatePaths(data).dir, { recursive: true });
    await writeFile(updatePaths(data).status, JSON.stringify({ id: 'z', state: 'running', requestedBy: 'ana@example.com', from: '8.1.0', to: null, startedAt: new Date().toISOString(), finishedAt: null, steps: ['Downloading'], error: null }));
    const stop = new AbortController();
    stop.abort();
    await runUpdater(root, data, succeed, { intervalMs: 20, signal: stop.signal });
    expect(await readUpdateStatus(data)).toMatchObject({ state: 'failed', error: 'interrupted', steps: ['Downloading'] });
  });
});

describe('the updater service definition', () => {
  it('runs as the system account with the updater command, unlike the application services', () => {
    const updater = serviceDefinition('C:\\Platform', { id: 'platform-updater', name: 'Checklist Platform updater' });
    expect(updater).toContain('updater --root');
    expect(updater).not.toContain('<serviceaccount>');
    expect(updater).not.toContain('<depend>');
    const api = serviceDefinition('C:\\Platform', { id: 'platform-api', name: 'Checklist Platform', script: 'api/dist/main.js' });
    expect(api).toContain('NT AUTHORITY\\LocalService');
    expect(api).toContain('--env-file=');
  });
});
