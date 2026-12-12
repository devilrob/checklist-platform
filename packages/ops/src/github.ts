import { createWriteStream } from 'node:fs';
import { mkdir, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { assertVersion } from './signature.js';
import { isNewer } from './versions.js';

export type Channel = 'stable' | 'next';

export interface GithubSource {
  /** `owner/name`. */
  repository: string;
  /** A token that can only read the repository's releases. */
  token: string;
  /** `stable` follows full releases; `next` also follows pre-releases. */
  channel?: Channel;
}

export interface PublishedRelease {
  version: string;
  notes: string;
  prerelease: boolean;
  assets: { name: string; url: string }[];
}

type Fetch = typeof fetch;

const VERSION_TAG = /^v?\d{1,4}\.\d{1,4}\.\d{1,6}(-[a-z0-9]+(\.[a-z0-9]+)*)?$/;
const REPOSITORY = /^[\w.-]+\/[\w.-]+$/;
const API = 'https://api.github.com';

function headers(token: string, accept = 'application/vnd.github+json'): Record<string, string> {
  return { accept, authorization: `Bearer ${token}`, 'x-github-api-version': '2022-11-28', 'user-agent': 'checklist-platform-updater' };
}

interface ApiRelease {
  tag_name: string;
  body: string | null;
  draft: boolean;
  prerelease: boolean;
  assets: { name: string; url: string }[];
}

function describe(release: ApiRelease): PublishedRelease {
  return {
    // The tag is `v8.1.0`; the version is what the manifest signs.
    version: assertVersion(release.tag_name.replace(/^v/, '')),
    notes: release.body ?? '',
    prerelease: release.prerelease,
    assets: release.assets.map((asset) => ({ name: asset.name, url: asset.url })),
  };
}

/** The newest published release of the channel, or null when there is none. */
export async function latestRelease(source: GithubSource, fetcher: Fetch = fetch): Promise<PublishedRelease | null> {
  if (!REPOSITORY.test(source.repository)) throw new Error('The update repository must look like owner/name');
  const stable = (source.channel ?? 'stable') === 'stable';
  const response = await fetcher(`${API}/repos/${source.repository}/releases${stable ? '/latest' : '?per_page=20'}`, {
    headers: headers(source.token),
    signal: AbortSignal.timeout(15_000),
  });
  if (response.status === 404 && stable) return null;
  if (!response.ok) throw new Error(`GitHub answered ${response.status} when looking for releases; check the repository and the token`);
  const body = (await response.json()) as ApiRelease | ApiRelease[];
  const releases = (Array.isArray(body) ? body : [body]).filter((release) => !release.draft);
  // The newest by version, whatever order GitHub lists them in.
  const chosen = releases
    .filter((release) => /^v?\d/.test(release.tag_name) && VERSION_TAG.test(release.tag_name))
    .sort((a, b) => (isNewer(a.tag_name.replace(/^v/, ''), b.tag_name.replace(/^v/, '')) ? -1 : 1))[0];
  return chosen ? describe(chosen) : null;
}

/**
 * Downloads the manifest and the archive of a release into a folder of its own and returns the manifest path.
 * Nothing here is trusted: `update` checks the signature and the checksum before it unpacks anything.
 */
export async function downloadRelease(
  release: PublishedRelease, source: GithubSource, folder: string, fetcher: Fetch = fetch,
): Promise<string> {
  const manifestName = `platform-${release.version}.json`;
  const manifestAsset = release.assets.find((asset) => asset.name === manifestName);
  if (!manifestAsset) throw new Error(`The release has no ${manifestName}`);
  const target = join(folder, release.version);
  await rm(target, { recursive: true, force: true });
  await mkdir(target, { recursive: true });
  const get = async (asset: { name: string; url: string }, file: string) => {
    const response = await fetcher(asset.url, { headers: headers(source.token, 'application/octet-stream'), redirect: 'follow' });
    if (!response.ok || !response.body) throw new Error(`Could not download ${asset.name} (${response.status})`);
    await pipeline(Readable.fromWeb(response.body as never), createWriteStream(file));
  };
  const manifestFile = join(target, manifestName);
  await get(manifestAsset, manifestFile);
  const { file } = JSON.parse(await readFile(manifestFile, 'utf8')) as { file?: unknown };
  if (typeof file !== 'string' || !/^[\w.-]+\.zip$/.test(file)) throw new Error('The release manifest does not name a valid archive');
  const archive = release.assets.find((asset) => asset.name === file);
  if (!archive) throw new Error(`The release has no ${file}`);
  await get(archive, join(target, file));
  return manifestFile;
}

/** Asks for the list of releases (what updates need: Contents read), not the repository, which a token with only Metadata read can also see. Checks the token against GitHub, so a wrong one is known at setup and not at the first update. Returns what is wrong, or null. */
export async function checkToken(repository: string, token: string, fetcher: typeof fetch = fetch): Promise<string | null> {
  try {
    const response = await fetcher(`https://api.github.com/repos/${repository}/releases?per_page=1`, {
      headers: { Authorization: `Bearer ${token}`, 'User-Agent': 'platform-setup', Accept: 'application/vnd.github+json' },
      signal: AbortSignal.timeout(15_000),
    });
    if (response.ok) return null;
    if (response.status === 404) return "GitHub does not show that repository to this token (is it selected in the token's repository access?)";
    if (response.status === 401) return 'GitHub does not accept the token (mistyped or expired)';
    return `GitHub answered ${response.status}`;
  } catch {
    return 'GitHub could not be reached from this server';
  }
}
