import { hash, verify } from '@node-rs/argon2';

// argon2id is the library default. Cost follows the OWASP minimum with margin.
const options = { memoryCost: 19456, timeCost: 3, parallelism: 1 };

export const hashPassword = (password: string): Promise<string> => hash(password, options);
export const verifyPassword = (stored: string, password: string): Promise<boolean> => verify(stored, password);

const COMMON = ['password', 'passw0rd', 'letmein', 'welcome', 'admin', 'changeme', 'iloveyou', 'monkey', 'dragon', 'football'];
const SEQUENCES = ['1234', '2345', '3456', '4567', '5678', '6789', 'abcd', 'bcde', 'cdef', 'qwerty', 'asdf', 'zxcv'];

/** Why a new password is refused, or null when it is strong enough. `name` is the sign-in name, whose own text is not allowed inside. */
export function weakPassword(password: string, name = '', minimum = 12): 'too_short' | 'missing_kinds' | 'has_name' | 'common' | 'sequence' | 'repeated' | null {
  if (password.length < minimum) return 'too_short';
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password) || !/[^A-Za-z0-9]/.test(password)) return 'missing_kinds';
  const lower = password.toLowerCase();
  const local = name.split('@')[0]?.toLowerCase() ?? '';
  if (local.length >= 3 && lower.includes(local)) return 'has_name';
  if (COMMON.some((word) => lower.includes(word))) return 'common';
  if (SEQUENCES.some((run) => lower.includes(run))) return 'sequence';
  if (/(.)\1\1/.test(password)) return 'repeated';
  return null;
}
