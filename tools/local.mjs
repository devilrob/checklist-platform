// Runs the platform on this machine with a private PostgreSQL.
//   node tools/local.mjs dev   data in ./data, API + worker + Vite
//   node tools/local.mjs e2e   throwaway data, API (serving the built web) + worker
import { startLocalPostgres } from '@platform/db/testing';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const mode = process.argv[2] === 'e2e' ? 'e2e' : 'dev';
const data = resolve(mode === 'e2e' ? 'data/e2e' : 'data');
if (mode === 'e2e') await rm(data, { recursive: true, force: true });
await mkdir(data, { recursive: true });

const keyFile = join(data, 'master-key');
await writeFile(keyFile, randomBytes(32).toString('base64'), { flag: 'wx' }).catch((error) => {
  if (error.code !== 'EEXIST') throw error;
});

const postgres = await startLocalPostgres(join(data, 'pg'), { port: mode === 'e2e' ? 54330 : 54329 });
const env = {
  ...process.env,
  NODE_ENV: 'development',
  DATABASE_URL: await postgres.createDatabase('platform'),
  APP_MASTER_KEY: (await readFile(keyFile, 'utf8')).trim(),
  DATA_DIR: data,
  PORT: mode === 'e2e' ? '3100' : '3000',
  LOG_LEVEL: mode === 'e2e' ? 'warn' : 'info',
};

const run = (args) => spawn(process.execPath, args, { env, stdio: 'inherit' });
const children = [run(['apps/api/dist/main.js']), run(['apps/worker/dist/main.js'])];
if (mode === 'dev') {
  children.push(spawn('pnpm --filter @platform/web dev', { env, stdio: 'inherit', shell: true }));
  console.log(`Web: http://localhost:5173   Setup code (first run): ${join(data, 'setup-code.txt')}`);
}

let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill();
  await postgres.stop();
  process.exit(0);
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
for (const child of children) child.on('exit', stop);
