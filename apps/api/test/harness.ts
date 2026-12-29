import { CLIENT_HEADER, CSRF_HEADER, type Me } from '@platform/contracts';
import { loadConfig } from '@platform/core';
import { startLocalPostgres } from '@platform/db/testing';
import { randomBytes } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../dist/app.js';

export const PASSWORD = 'A-long-Test-Pass-9!';

export async function startPlatform(options: Parameters<typeof createApp>[1] = {}, env: Record<string, string> = {}) {
  const directory = await mkdtemp(join(tmpdir(), 'platform-test-'));
  const postgres = await startLocalPostgres(join(directory, 'pg'));
  const config = loadConfig({
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',
    DATABASE_URL: await postgres.createDatabase('platform'),
    APP_MASTER_KEY: randomBytes(32).toString('base64'),
    DATA_DIR: join(directory, 'data'),
    UPDATE_SOURCE: join(directory, 'updates'),
    // Tests send far more requests from one address than a person would; the limits have their own test.
    RATE_LIMITS: 'off',
    ...env,
  });
  const running = await createApp(config, options);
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
      /** A file upload the way a browser sends it. */
      async upload(url: string, name: string, content: Buffer, method: 'POST' | 'PUT' = 'POST') {
        const boundary = 'test-boundary';
        const head = [`--${boundary}`, `content-disposition: form-data; name="file"; filename="${name}"`, 'content-type: application/octet-stream', '', ''];
        const payload = Buffer.concat([Buffer.from(head.join('\r\n')), content, Buffer.from(`\r\n--${boundary}--\r\n`)]);
        const response = await server.inject({
          method,
          url,
          payload,
          headers: { cookie, [CSRF_HEADER]: csrf, 'content-type': `multipart/form-data; boundary=${boundary}` },
        });
        return { status: response.statusCode, body: response.json() };
      },
      /** For answers that are not JSON; a body makes it a POST. */
      async download(url: string, body?: object) {
        const response = await server.inject({ method: body ? 'POST' : 'GET', url, payload: body, headers: { cookie, [CSRF_HEADER]: csrf } });
        return { status: response.statusCode, headers: response.headers, content: response.rawPayload };
      },
      async raw(url: string, payload: string) {
        const response = await server.inject({ method: 'POST', url, payload, headers: { [CLIENT_HEADER]: 'test', 'content-type': 'application/json' } });
        return response.statusCode;
      },
      async signIn(email: string, password = PASSWORD, code?: string) {
        const login = await call('POST', '/api/auth/login', { email, password, ...(code ? { code } : {}) });
        if (login.status !== 201) return login;
        const me = await call('GET', '/api/auth/me');
        csrf = (me.body as Me).csrfToken;
        return me;
      },
    };
  }

  /** A signed-in account of the given role, past its first password change. */
  async function account(admin: ReturnType<typeof client>, role: 'admin' | 'operator' | 'viewer', email: string) {
    await admin.call('POST', '/api/users', { email, displayName: role, role, password: PASSWORD });
    const person = client();
    await person.signIn(email);
    await person.call('POST', '/api/auth/password', { currentPassword: PASSWORD, newPassword: `${PASSWORD}-2` });
    await person.signIn(email, `${PASSWORD}-2`);
    return person;
  }

  return {
    account,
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
