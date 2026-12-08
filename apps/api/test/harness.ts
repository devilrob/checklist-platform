import { CLIENT_HEADER, CSRF_HEADER, type Me } from '@platform/contracts';
import { loadConfig } from '@platform/core';
import { startLocalPostgres } from '@platform/db/testing';
import { randomBytes } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../dist/app.js';

export const PASSWORD = 'a-long-test-password';

export async function startPlatform() {
  const directory = await mkdtemp(join(tmpdir(), 'platform-test-'));
  const postgres = await startLocalPostgres(join(directory, 'pg'));
  const config = loadConfig({
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',
    DATABASE_URL: await postgres.createDatabase('platform'),
    APP_MASTER_KEY: randomBytes(32).toString('base64'),
    DATA_DIR: join(directory, 'data'),
    UPDATE_SOURCE: join(directory, 'updates'),
  });
  const running = await createApp(config);
  const server = running.app.getHttpAdapter().getInstance();

  /** A browser: keeps its cookie and sends the CSRF header once signed in. */
  function client() {
    let cookie = '';
    let csrf = '';
    async function call(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', url: string, body?: object, headers: Record<string, string> = {}) {
      const response = await server.inject({
        method,
        url,
        payload: body,
        headers: { [CLIENT_HEADER]: 'test', ...(cookie && { cookie }), ...(csrf && { [CSRF_HEADER]: csrf }), ...headers },
      });
      const set = response.cookies.find((item) => item.name === 'platform_session');
      if (set) cookie = set.value ? `${set.name}=${set.value}` : '';
      return { status: response.statusCode, body: response.json(), headers: response.headers };
    }
    return {
      call,
      async raw(url: string, payload: string) {
        const response = await server.inject({ method: 'POST', url, payload, headers: { [CLIENT_HEADER]: 'test', 'content-type': 'application/json' } });
        return response.statusCode;
      },
      async signIn(email: string, password = PASSWORD) {
        const login = await call('POST', '/api/auth/login', { email, password });
        if (login.status !== 201) return login;
        const me = await call('GET', '/api/auth/me');
        csrf = (me.body as Me).csrfToken;
        return me;
      },
    };
  }

  return {
    config,
    client,
    setupCode: async () => (await readFile(join(config.DATA_DIR, 'setup-code.txt'), 'utf8')).trim(),
    async stop() {
      await running.close();
      await postgres.stop();
      await rm(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    },
  };
}
