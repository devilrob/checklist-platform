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

/** The container of an object: `CN=Ann Lee,OU=Sales,DC=x` is `OU=Sales,DC=x`. A comma escaped with a backslash belongs to the name. */
export function parentDn(dn: string): string {
  const text = dn.trim();
  // A backslash escapes the next character, including another backslash: `CN=Ann\\,OU=x` ends the name before the comma.
  for (let index = 0; index < text.length; index += 1) {
    if (text[index] === '\\') index += 1;
    else if (text[index] === ',') return text.slice(index + 1);
  }
  return '';
}

/**
 * The mail addresses of a new account. A model user's own domains win, and the one it uses as primary (`SMTP:`) stays primary;
 * without a model the configured domains are used. The first of them is the primary one.
 */
export function proxyAddressesFor(sam: string, modelAddresses: string[], fallbackDomains: string[]): string[] {
  const local = sam.trim().toLowerCase();
  const fromModel = modelAddresses
    .map((address) => /^(smtp):[^@]+@([^@\s]+)$/i.exec(address.trim()))
    .filter((match): match is RegExpExecArray => match !== null)
    .map((match) => ({ primary: match[1] === 'SMTP', domain: match[2]!.toLowerCase() }));
  const domains = [...new Set((fromModel.length ? fromModel.map((entry) => entry.domain) : fallbackDomains.map((domain) => domain.trim().toLowerCase())).filter(Boolean))];
  const primary = fromModel.find((entry) => entry.primary)?.domain ?? domains[0];
  return domains.map((domain) => `${domain === primary ? 'SMTP' : 'smtp'}:${local}@${domain}`);
}

/** A distinguished name that is safe to hand to a script: no control characters or shell metacharacters. */
export const isDistinguishedName = (value: string): boolean => /^(CN|OU|DC)=/i.test(value) && !/[`|$<>\0]/.test(value);
