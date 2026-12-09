/** Reads the LibreNMS API. Only GET, no redirects followed, so the token goes to the configured address only. */
import { request as http } from 'node:http';
import { request as https } from 'node:https';
import { rootCertificates } from 'node:tls';
import type { Unavailable } from './model.js';

const TIMEOUT_MS = 8000;
const MAX_BYTES = 50 * 1024 * 1024;

export class LibreNmsError extends Error {
  constructor(readonly reason: Unavailable, message: string, readonly status?: number) {
    super(message);
  }
}

export interface Target {
  url: string;
  token: string;
  verifyTls: boolean;
  ca: string;
}

export const client = (target: Target) => (path: string): Promise<unknown> =>
  new Promise((resolve, reject) => {
    const url = new URL(`${target.url}${path}`);
    const fail = (reason: Unavailable, message: string, status?: number) => reject(new LibreNmsError(reason, message, status));
    const call = (url.protocol === 'https:' ? https : http)(url, {
      headers: { 'x-auth-token': target.token, accept: 'application/json' },
      rejectUnauthorized: target.verifyTls,
      ...(target.ca && { ca: [...rootCertificates, target.ca] }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    }, (response) => {
      const status = response.statusCode ?? 0;
      if (status !== 200) {
        response.resume();
        fail(status === 401 || status === 403 ? 'unauthorized' : 'bad_response', `LibreNMS answered HTTP ${status}`, status);
        return;
      }
      const chunks: Buffer[] = [];
      let size = 0;
      response.on('data', (chunk: Buffer) => {
        size += chunk.length;
        if (size > MAX_BYTES) call.destroy(new Error('LibreNMS answered too much data'));
        else chunks.push(chunk);
      });
      response.on('error', (error) => fail('unreachable', error.message));
      response.on('end', () => {
        try {
          resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
        } catch {
          fail('bad_response', 'LibreNMS did not answer JSON');
        }
      });
    });
    call.on('error', (error: NodeJS.ErrnoException) => {
      const certificate = /CERT|SELF_SIGNED|UNABLE_TO_VERIFY|ALTNAME/.test(error.code ?? '');
      fail(certificate ? 'certificate' : 'unreachable', error.message);
    });
    call.end();
  });
