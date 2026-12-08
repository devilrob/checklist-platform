import { type Db, settings } from '@platform/db';
import { and, eq } from 'drizzle-orm';

export async function readSetting<T>(db: Pick<Db, 'select'>, orgId: string, key: string): Promise<T | null> {
  const [row] = await db.select().from(settings).where(and(eq(settings.orgId, orgId), eq(settings.key, key)));
  return row ? (row.value as T) : null;
}

export async function writeSetting(db: Pick<Db, 'insert'>, orgId: string, key: string, value: unknown): Promise<void> {
  await db
    .insert(settings)
    .values({ orgId, key, value })
    .onConflictDoUpdate({ target: [settings.orgId, settings.key], set: { value, updatedAt: new Date() } });
}
