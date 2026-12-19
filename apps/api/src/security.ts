import { BadRequestException } from '@nestjs/common';
import { IDLE_MINUTES } from '@platform/contracts';
import { readSetting, weakPassword } from '@platform/core';
import type { Db } from '@platform/db';

const KEY = 'platform.security';
export const SECURITY_KEY = KEY;

/** Whether the organization makes every account use a second factor. */
export async function requiresTwoFactor(db: Pick<Db, 'select'>, orgId: string): Promise<boolean> {
  return (await readSetting<{ requireTwoFactor?: boolean }>(db, orgId, KEY))?.requireTwoFactor === true;
}

const idleCache = new Map<string, { at: number; minutes: number }>();

/** How long a session may sit unused before it ends, as the organization chose it. Looked up at most every 30 seconds. */
export async function idleMinutesOf(db: Pick<Db, 'select'>, orgId: string, now = Date.now()): Promise<number> {
  const cached = idleCache.get(orgId);
  if (cached && now - cached.at < 30_000) return cached.minutes;
  const chosen = (await readSetting<{ idleMinutes?: number }>(db, orgId, KEY))?.idleMinutes;
  const minutes = typeof chosen === 'number' && chosen >= IDLE_MINUTES.min && chosen <= IDLE_MINUTES.max ? Math.floor(chosen) : IDLE_MINUTES.default;
  idleCache.set(orgId, { at: now, minutes });
  return minutes;
}

/** After the setting changes, so that the new limit applies at once on this server. */
export const forgetIdleMinutes = (orgId: string) => void idleCache.delete(orgId);

export const totpSecretName = (userId: string) => `totp:${userId}`;
export const pendingSecretName = (userId: string) => `totp-pending:${userId}`;

/** Refuses a weak password with the reason, so the screen can say what to fix. */
export function requireStrongPassword(password: string, email: string): void {
  const reason = weakPassword(password, email);
  if (reason) throw new BadRequestException({ error: 'weak_password', reason });
}
