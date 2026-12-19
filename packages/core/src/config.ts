import { z } from 'zod';

const masterKey = z.string().refine((value) => Buffer.from(value, 'base64').length === 32, 'must be 32 bytes in base64');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('production'),
  HOST: z.string().default('127.0.0.1'),
  PORT: z.coerce.number().int().min(0).max(65535).default(3000),
  TRUST_PROXY: z.string().default('loopback'),
  DATABASE_URL: z.string().min(1),
  APP_MASTER_KEY: masterKey,
  APP_MASTER_KEY_PREVIOUS: z.union([z.literal(''), masterKey]).default(''),
  DATA_DIR: z.string().default('./data'),
  LOG_LEVEL: z.enum(['silent', 'error', 'warn', 'info', 'debug']).default('info'),
  /** The server's certificate. Without it the app answers plain HTTP, behind a proxy on this machine only. */
  TLS_PFX_PATH: z.string().default(''),
  TLS_PFX_PASSPHRASE: z.string().default(''),
  /** Folder with pg_dump; enables the daily backup. */
  PG_BIN: z.string().default(''),
  /** Folder where new releases are published, to announce them. */
  UPDATE_SOURCE: z.string().default(''),
  /** A private GitHub repository (`owner/name`) and a token that only reads its releases, to announce new versions. */
  UPDATE_REPOSITORY: z.string().default(''),
  UPDATE_TOKEN: z.string().default(''),
  /** Limits on how fast one address may send requests. Off only for tests and load checks. */
  RATE_LIMITS: z.enum(['on', 'off']).default('on'),
  UPDATE_CHANNEL: z.enum(['stable', 'next']).default('stable'),
});

const LOOPBACK = new Set(['127.0.0.1', '::1', 'localhost']);
const settings = schema.refine(
  (value) => value.NODE_ENV !== 'production' || value.TLS_PFX_PATH !== '' || LOOPBACK.has(value.HOST),
  { path: ['TLS_PFX_PATH'], message: 'is required to listen on the network' },
);

export type Config = z.infer<typeof schema>;

export function loadConfig(env: Record<string, string | undefined>): Config {
  const result = settings.safeParse(env);
  if (!result.success) {
    // Names only: a value may be a secret.
    throw new Error(`Invalid server settings: ${result.error.issues.map((issue) => `${issue.path.join('.')} ${issue.message}`).join('; ')}`);
  }
  return result.data;
}
