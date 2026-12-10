import { type Db, secrets } from '@platform/db';
import { and, eq } from 'drizzle-orm';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

interface Key {
  id: string;
  bytes: Buffer;
}

function readKey(base64: string): Key {
  const bytes = Buffer.from(base64, 'base64');
  return { id: createHash('sha256').update(bytes).digest('hex').slice(0, 8), bytes };
}

/**
 * Company secrets, encrypted with the server's master key. The ciphertext is bound to its
 * organization and name, so a row copied elsewhere does not decrypt.
 */
export class SecretStore {
  private readonly current: Key;
  private readonly keys: Key[];

  constructor(private readonly db: Db, masterKey: string, previousKey = '') {
    this.current = readKey(masterKey);
    this.keys = previousKey ? [this.current, readKey(previousKey)] : [this.current];
  }

  /** `db` lets a write join the caller's transaction; the same applies to `remove`. */
  async set(orgId: string, name: string, value: string, db: Pick<Db, 'insert'> = this.db): Promise<void> {
    const ciphertext = this.seal(orgId, name, value);
    await db
      .insert(secrets)
      .values({ orgId, key: name, ciphertext })
      .onConflictDoUpdate({ target: [secrets.orgId, secrets.key], set: { ciphertext, updatedAt: new Date() } });
  }

  private seal(orgId: string, name: string, value: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.current.bytes, iv);
    cipher.setAAD(Buffer.from(`${orgId}:${name}`));
    const data = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
    return ['v1', this.current.id, iv.toString('base64'), cipher.getAuthTag().toString('base64'), data.toString('base64')].join(':');
  }

  /** The stored value, writing `create()` first if there is none. Concurrent callers all get the same one. */
  async getOrCreate(orgId: string, name: string, create: () => string): Promise<string> {
    const found = await this.get(orgId, name);
    if (found !== null) return found;
    await this.db.insert(secrets).values({ orgId, key: name, ciphertext: this.seal(orgId, name, create()) }).onConflictDoNothing();
    return (await this.get(orgId, name))!;
  }

  /** `db` lets a read use the caller's transaction connection instead of taking another from the pool. */
  async get(orgId: string, name: string, db: Pick<Db, 'select'> = this.db): Promise<string | null> {
    const [row] = await db.select().from(secrets).where(and(eq(secrets.orgId, orgId), eq(secrets.key, name)));
    if (!row) return null;
    const [version, keyId, iv, tag, data] = row.ciphertext.split(':');
    const key = this.keys.find((candidate) => candidate.id === keyId);
    if (version !== 'v1' || !key || !iv || !tag || data === undefined) {
      throw new Error(`Secret ${name} cannot be read with the configured master key`);
    }
    const decipher = createDecipheriv('aes-256-gcm', key.bytes, Buffer.from(iv, 'base64'));
    decipher.setAAD(Buffer.from(`${orgId}:${name}`));
    decipher.setAuthTag(Buffer.from(tag, 'base64'));
    return Buffer.concat([decipher.update(Buffer.from(data, 'base64')), decipher.final()]).toString('utf8');
  }

  async remove(orgId: string, name: string, db: Pick<Db, 'delete'> = this.db): Promise<void> {
    await db.delete(secrets).where(and(eq(secrets.orgId, orgId), eq(secrets.key, name)));
  }
}
