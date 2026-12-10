/** Names, usernames and passwords for new accounts. Pure, so the rules are easy to test. */
import { randomBytes } from 'node:crypto';

// Letters Unicode does not split into a base letter and an accent.
const PLAIN_LETTERS: Record<string, string> = { ß: 'ss', æ: 'ae', œ: 'oe', ø: 'o', ł: 'l', đ: 'd', ð: 'd', þ: 'th', ħ: 'h', ı: 'i' };

/** "José Muñoz" becomes "josemunoz": accents are dropped, anything else that is not a letter or digit is too. */
export const asciiName = (value: string): string =>
  value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[ßæœøłđðþħı]/g, (letter) => PLAIN_LETTERS[letter]!).replace(/[^a-z0-9]/g, '');

export const USERNAME = /^[A-Za-z][A-Za-z0-9._-]{1,19}$/;

/** The sAMAccountName is limited to 20 characters. Null when the name leaves nothing to build one from. */
export function suggestUsername(firstName: string, lastName: string, admin = false): string | null {
  const first = asciiName(firstName);
  const last = asciiName(lastName);
  if (!first || !last) return null;
  const sam = admin ? `${first.slice(0, 1)}${last}`.slice(0, 15) + 'admin' : `${first}${last}`.slice(0, 20);
  return USERNAME.test(sam) ? sam : null;
}

/** Twelve random bytes plus a symbol: shown once to the person creating the account. */
export const generatePassword = (): string => `${randomBytes(12).toString('base64url')}!`;

/** The common name of a distinguished name: `CN=Sales,OU=Groups,DC=x` is `Sales`. */
export function cnFromDn(dn: string): string {
  const match = /^CN=((?:\\.|[^,\\])*)/i.exec(dn.trim());
  return (match?.[1] ?? dn).replace(/\\(.)/g, '$1');
}

/** A distinguished name that is safe to hand to a script: no control characters or shell metacharacters. */
export const isDistinguishedName = (value: string): boolean => /^(CN|OU|DC)=/i.test(value) && !/[`|$<>\0]/.test(value);
