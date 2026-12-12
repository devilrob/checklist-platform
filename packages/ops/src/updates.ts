import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { type Channel, downloadRelease, type GithubSource, latestRelease, type PublishedRelease } from './github.js';
import { paths, readServerSettings, readState, type Report, type Services, update } from './installation.js';
import { isNewer } from './versions.js';

/** Where this installation looks for releases, from its settings file. */
export async function readUpdateSource(root: string, channel?: Channel): Promise<GithubSource> {
  const settings = await readServerSettings(root);
  if (!settings.UPDATE_REPOSITORY || !settings.UPDATE_TOKEN) {
    throw new Error('Set UPDATE_REPOSITORY and UPDATE_TOKEN in config\\.env to update from GitHub');
  }
  const configured = settings.UPDATE_CHANNEL === 'next' ? 'next' : 'stable';
  return { repository: settings.UPDATE_REPOSITORY, token: settings.UPDATE_TOKEN, channel: channel ?? configured };
}

export interface UpdateCheck {
  current: string;
  release: PublishedRelease | null;
  newer: boolean;
}

export async function checkUpdate(root: string, channel?: Channel, fetcher?: typeof fetch): Promise<UpdateCheck> {
  const state = await readState(root);
  if (!state) throw new Error('Nothing is installed in this folder');
  const release = await latestRelease(await readUpdateSource(root, channel), fetcher);
  return { current: state.version, release, newer: release !== null && isNewer(release.version, state.version) };
}

/** Looks for a newer release, downloads it, and installs it with the usual checks, backup and undo. */
export async function updateFromGithub(
  root: string, services: Services, report: Report, options: { channel?: Channel; fetcher?: typeof fetch; healthSeconds?: number } = {},
): Promise<UpdateCheck> {
  const source = await readUpdateSource(root, options.channel);
  const check = await checkUpdate(root, options.channel, options.fetcher);
  if (!check.newer || !check.release) {
    report(`Version ${check.current} is the latest`);
    return check;
  }
  report(`Version ${check.release.version} found; downloading`);
  const folder = join(paths(root).data, 'downloads');
  try {
    const manifest = await downloadRelease(check.release, source, folder, options.fetcher);
    await update(root, manifest, services, report, options.healthSeconds);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
  return check;
}
