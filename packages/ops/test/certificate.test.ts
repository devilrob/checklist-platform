import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createSecureContext } from 'node:tls';
import { afterAll, describe, expect, it } from 'vitest';
import { createCertificate } from '../dist/index.js';

const folder = await mkdtemp(join(tmpdir(), 'cert-'));
afterAll(() => rm(folder, { recursive: true, force: true }));

describe.skipIf(process.platform !== 'win32')('the self-signed certificate', () => {
  it('is a PFX the server can load with its passphrase, and not without it', async () => {
    const file = join(folder, 'server.pfx');
    await createCertificate(file, 'a-test-passphrase', ['server-one', 'SERVER-ONE']);
    const pfx = await readFile(file);
    expect(() => createSecureContext({ pfx, passphrase: 'a-test-passphrase' })).not.toThrow();
    expect(() => createSecureContext({ pfx, passphrase: 'wrong' })).toThrow();
  });

  it('refuses a server name that could carry commands', async () => {
    await expect(createCertificate(join(folder, 'x.pfx'), 'p', ["a'; Remove-Item C:\\ -Recurse; '"])).rejects.toThrow('not valid');
  });
});
