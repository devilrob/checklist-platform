import { createHash, createPrivateKey, createPublicKey, sign, verify } from 'node:crypto';
import { createReadStream } from 'node:fs';

export interface ReleaseManifest {
  version: string;
  file: string;
  sha256: string;
  signature: string;
}

const VERSION = /^\d{1,4}\.\d{1,4}\.\d{1,6}(-[a-z0-9]+(\.[a-z0-9]+)*)?$/;

/** A version names a folder, so nothing else is accepted. */
export function assertVersion(version: string): string {
  if (!VERSION.test(version)) throw new Error('The release version is not valid');
  return version;
}

export async function sha256File(path: string): Promise<string> {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path)) hash.update(chunk as Buffer);
  return hash.digest('hex');
}

const signed = (manifest: Omit<ReleaseManifest, 'signature'>) => Buffer.from(`${manifest.version}\n${manifest.file}\n${manifest.sha256}`);

export function signManifest(manifest: Omit<ReleaseManifest, 'signature'>, privateKeyPem: string): ReleaseManifest {
  return { ...manifest, signature: sign(null, signed(manifest), createPrivateKey(privateKeyPem)).toString('base64') };
}

export function verifyManifest(value: unknown, publicKeyPem: string): ReleaseManifest {
  const manifest = value as Partial<ReleaseManifest> | null;
  const { version, file, sha256, signature } = manifest ?? {};
  if (typeof version !== 'string' || typeof file !== 'string' || typeof sha256 !== 'string' || typeof signature !== 'string') {
    throw new Error('The release manifest is incomplete');
  }
  assertVersion(version);
  if (!/^[\w.-]+\.zip$/.test(file)) throw new Error('The release file name is not valid');
  if (!verify(null, signed({ version, file, sha256 }), createPublicKey(publicKeyPem), Buffer.from(signature, 'base64'))) {
    throw new Error('The release signature does not match the trusted key');
  }
  return { version, file, sha256, signature };
}
