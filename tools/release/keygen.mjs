// node tools/release/keygen.mjs <folder outside the repository>
// Run it yourself. The private key signs releases; keep it away from the repository and the servers.
import { generateKeyPairSync } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const folder = process.argv[2] && resolve(process.argv[2]);
if (!folder || folder.startsWith(resolve(import.meta.dirname, '../..'))) {
  console.error('Give a folder outside the repository.');
  process.exit(1);
}
const { privateKey, publicKey } = generateKeyPairSync('ed25519', {
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
});
await mkdir(folder, { recursive: true });
await writeFile(join(folder, 'release.key'), privateKey, { flag: 'wx', mode: 0o600 });
await writeFile(join(folder, 'release.pub'), publicKey, { flag: 'wx' });
console.log(`Private key: ${join(folder, 'release.key')}\nPublic key:  ${join(folder, 'release.pub')}`);
