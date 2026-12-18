import { type Db, loginAttempts } from '@platform/db';
import { and, count, eq, gt, inArray, lt } from 'drizzle-orm';

/** How many tries each counter allows in its window: one account from one address, one account, one address. */
const LIMITS = {
  pair: { max: 5, minutes: 5 },
  account: { max: 20, minutes: 15 },
  client: { max: 30, minutes: 15 },
} as const;
type Counter = keyof typeof LIMITS;

const MINUTE = 60_000;
const keys = (email: string, ip: string): Record<Counter, string> => ({ pair: `p|${email}|${ip}`, account: `a|${email}`, client: `c|${ip}` });

export interface Attempt { ids: number[]; blocked: Counter | null }

/**
 * Each try is counted before it is judged, so tries sent at once cannot all pass. Blocked when any of the three counters is over.
 * Returns the rows written, to be dropped by `succeed`.
 */
export async function attempt(db: Pick<Db, 'insert' | 'select' | 'delete'>, email: string, ip: string): Promise<Attempt> {
  const names = keys(email, ip);
  const rows = await db.insert(loginAttempts).values(Object.values(names).map((key) => ({ key }))).returning({ id: loginAttempts.id, key: loginAttempts.key });
  let blocked: Counter | null = null;
  for (const counter of Object.keys(LIMITS) as Counter[]) {
    const { max, minutes } = LIMITS[counter];
    const [recent] = await db.select({ total: count() }).from(loginAttempts).where(and(eq(loginAttempts.key, names[counter]), gt(loginAttempts.at, new Date(Date.now() - minutes * MINUTE))));
    if ((recent?.total ?? 0) > max) blocked ??= counter;
  }
  return { ids: rows.map((row) => row.id), blocked };
}

/**
 * A right password clears the account's counters (that address and the account), but not what the address did against other
 * accounts: one valid login must not reset the guesses made from there at the rest. Its own try is not held against it.
 */
export async function succeed(db: Pick<Db, 'delete'>, email: string, ip: string, made: Attempt): Promise<void> {
  const names = keys(email, ip);
  await db.delete(loginAttempts).where(inArray(loginAttempts.key, [names.pair, names.account]));
  if (made.ids.length) await db.delete(loginAttempts).where(and(eq(loginAttempts.key, names.client), inArray(loginAttempts.id, made.ids)));
  await db.delete(loginAttempts).where(lt(loginAttempts.at, new Date(Date.now() - 15 * MINUTE)));
}
