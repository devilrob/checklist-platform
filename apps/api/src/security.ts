import { BadRequestException } from '@nestjs/common';
import { readSetting, weakPassword } from '@platform/core';
import type { Db } from '@platform/db';

const KEY = 'platform.security';
export const SECURITY_KEY = KEY;

/** Whether the organization makes every account use a second factor. */
export async function requiresTwoFactor(db: Pick<Db, 'select'>, orgId: string): Promise<boolean> {
  return (await readSetting<{ requireTwoFactor?: boolean }>(db, orgId, KEY))?.requireTwoFactor === true;
}

export const totpSecretName = (userId: string) => `totp:${userId}`;
export const pendingSecretName = (userId: string) => `totp-pending:${userId}`;

/** Refuses a weak password with the reason, so the screen can say what to fix. */
export function requireStrongPassword(password: string, email: string): void {
  const reason = weakPassword(password, email);
  if (reason) throw new BadRequestException({ error: 'weak_password', reason });
}
