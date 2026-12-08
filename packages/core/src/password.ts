import { hash, verify } from '@node-rs/argon2';

// argon2id is the library default. Cost follows the OWASP minimum with margin.
const options = { memoryCost: 19456, timeCost: 3, parallelism: 1 };

export const hashPassword = (password: string): Promise<string> => hash(password, options);
export const verifyPassword = (stored: string, password: string): Promise<boolean> => verify(stored, password);
