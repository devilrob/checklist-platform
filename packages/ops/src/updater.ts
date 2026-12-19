import { randomUUID } from 'node:crypto';
import { link, mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { readState, type Report } from './installation.js';

/** What the updater can be asked to do. A request never carries a version, path or address; a restore names a backup the updater itself lists. */
export type UpdateAction = 'update' | 'rollback' | 'restore' | 'restart';
export interface Job {
  action: UpdateAction;
  /** For `restore`: the file name of one of this installation's backups. */
  backup?: string;
}

export interface UpdateStatus {
  id: string;
  action?: UpdateAction;
  state: 'running' | 'done' | 'failed';
  requestedBy: string;
  from: string | null;
  to: string | null;
  startedAt: string;
  finishedAt: string | null;
  /** What was done so far, in the order it happened. */
  steps: string[];
  error: string | null;
}

interface UpdateRequest {
  id: string;
  action?: UpdateAction;
  backup?: string;
  requestedBy: string;
  requestedAt: string;
}

export const updatePaths = (dataDir: string) => {
  const dir = join(dataDir, 'updates');
  return { dir, request: join(dir, 'request.json'), status: join(dir, 'status.json'), heartbeat: join(dir, 'updater.json') };
};

/** A request older than this is a leftover and is ignored. */
const REQUEST_LIFE_MS = 10 * 60_000;
/** The updater reports in every few seconds; this long without a sign means it is not running. */
const ALIVE_MS = 30_000;

/** Written whole and renamed, so a reader never sees half a file. */
async function writeJson(file: string, value: unknown): Promise<void> {
  const partial = `${file}.${randomUUID()}.partial`;
  await writeFile(partial, JSON.stringify(value));
  // Windows refuses to replace a file that someone is reading at that moment; it is a matter of a few milliseconds.
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await rename(partial, file);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (attempt >= 20 || (code !== 'EPERM' && code !== 'EACCES' && code !== 'EBUSY')) {
        await rm(partial, { force: true });
        throw error;
      }
      await new Promise((done) => setTimeout(done, 50));
    }
  }
}

async function readJson<T>(file: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(file, 'utf8')) as T;
  } catch {
    return null;
  }
}

export const readUpdateStatus = (dataDir: string) => readJson<UpdateStatus>(updatePaths(dataDir).status);

/** What the updater says about the installation: the version it runs and the one a rollback would return to. */
export async function readUpdaterInfo(dataDir: string): Promise<{ current?: string; previous?: string | null }> {
  return (await readJson<{ current?: string; previous?: string | null }>(updatePaths(dataDir).heartbeat)) ?? {};
}

export async function updaterAlive(dataDir: string, now = Date.now()): Promise<boolean> {
  const beat = await readJson<{ at?: string }>(updatePaths(dataDir).heartbeat);
  return Boolean(beat?.at) && now - Date.parse(beat!.at!) < ALIVE_MS;
}

/** The application asks; the updater decides what to install. The request carries no version, path or address. */
export async function requestUpdate(dataDir: string, requestedBy: string, now = new Date(), job: Job = { action: 'update' }): Promise<{ id: string } | 'busy'> {
  const files = updatePaths(dataDir);
  await mkdir(files.dir, { recursive: true });
  const status = await readUpdateStatus(dataDir);
  const pending = await readJson<UpdateRequest>(files.request);
  const fresh = (at: string) => now.getTime() - Date.parse(at) < REQUEST_LIFE_MS;
  if ((status?.state === 'running' && fresh(status.startedAt)) || (pending && fresh(pending.requestedAt))) return 'busy';
  // A leftover that cannot be read (cut short) and is old is removed; a readable stale one too.
  const leftover = await stat(files.request).catch(() => null);
  if (leftover && (pending || now.getTime() - leftover.mtimeMs > REQUEST_LIFE_MS)) await rm(files.request, { force: true });
  // Written whole first, then linked into place: the name is taken by one caller only and is never seen half written.
  const partial = `${files.request}.${randomUUID()}.partial`;
  const id = randomUUID();
  await writeFile(partial, JSON.stringify({ id, requestedBy, requestedAt: now.toISOString(), action: job.action, ...(job.backup ? { backup: job.backup } : {}) } satisfies UpdateRequest));
  try {
    await link(partial, files.request);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST') return 'busy';
    throw error;
  } finally {
    await rm(partial, { force: true });
  }
  return { id };
}

export interface Outcome {
  /** The version now running, when it changed. */
  to: string | null;
  /** The updater was replaced by the update and must start again from the new files. */
  restart: boolean;
}

/** Looks for one request and carries it out. Returns what happened. */
export async function handleRequest(
  root: string, dataDir: string, perform: (report: Report, job: Job) => Promise<Outcome>, now = new Date(),
): Promise<'none' | 'handled' | 'restart'> {
  const files = updatePaths(dataDir);
  const request = await readJson<UpdateRequest>(files.request);
  if (!request) return 'none';
  // Claimed before anything is done: a crash never repeats an update by itself.
  await rm(files.request, { force: true });
  if (typeof request.id !== 'string' || typeof request.requestedBy !== 'string' || now.getTime() - Date.parse(request.requestedAt) > REQUEST_LIFE_MS) return 'handled';
  const status: UpdateStatus = {
    id: request.id, action: request.action ?? 'update', state: 'running', requestedBy: request.requestedBy, from: (await readState(root))?.version ?? null, to: null,
    startedAt: now.toISOString(), finishedAt: null, steps: [], error: null,
  };
  await writeJson(files.status, status);
  // Writes follow each other, never overlap; a failed write of progress must not stop the update.
  let writing: Promise<void> = Promise.resolve();
  const save = () => (writing = writing.then(() => writeJson(files.status, { ...status, steps: [...status.steps] })).catch(() => undefined));
  const report: Report = (message) => {
    status.steps.push(message);
    void save();
  };
  try {
    const outcome = await perform(report, { action: request.action ?? 'update', ...(request.backup ? { backup: request.backup } : {}) });
    status.state = 'done';
    status.to = outcome.to ?? status.from;
    status.finishedAt = new Date().toISOString();
    await save();
    return outcome.restart ? 'restart' : 'handled';
  } catch (error) {
    status.state = 'failed';
    status.error = (error as Error).message;
    status.finishedAt = new Date().toISOString();
    await save();
    return 'handled';
  }
}

/** The service: reports in, and looks for a request, every few seconds until told to stop. */
export async function runUpdater(
  root: string, dataDir: string, perform: (report: Report, job: Job) => Promise<Outcome>,
  options: { intervalMs?: number; signal?: AbortSignal; onRestart?: () => void; describe?: () => Promise<Record<string, unknown>> } = {},
): Promise<void> {
  const files = updatePaths(dataDir);
  await mkdir(files.dir, { recursive: true });
  // An update that was running when this service started was cut short (a crash or a restart); it is not replayed.
  const left = await readUpdateStatus(dataDir);
  if (left?.state === 'running') {
    await writeJson(files.status, { ...left, state: 'failed', finishedAt: new Date().toISOString(), error: 'interrupted' } satisfies UpdateStatus);
  }
  // Reports in on its own clock: a long update must not look like a stopped service.
  const beat = async () => writeJson(files.heartbeat, { ...(await options.describe?.().catch(() => ({}))), at: new Date().toISOString() }).catch(() => undefined);
  await beat();
  const timer = setInterval(() => void beat(), Math.min(options.intervalMs ?? 5000, 5000));
  try {
    await loop();
  } finally {
    clearInterval(timer);
  }

  async function loop(): Promise<void> {
  while (!options.signal?.aborted) {
    const result = await handleRequest(root, dataDir, perform).catch(() => 'none' as const);
    if (result === 'restart') {
      options.onRestart?.();
      return;
    }
    await new Promise((done) => setTimeout(done, options.intervalMs ?? 5000));
  }
  }
}
