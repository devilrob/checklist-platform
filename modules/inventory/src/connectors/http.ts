import { request } from 'node:https';
import type { Row } from '../readers.js';

export interface HttpRequest {
  url: string;
  method?: 'GET' | 'POST';
  headers?: Record<string, string>;
  body?: string;
  /** Only ManageEngine may switch the certificate check off or name its own authority. */
  verifyTls?: boolean;
  ca?: string;
}
export interface HttpResponse { status: number; body: string }
/** Every connector reaches its system through this one function, so tests replace it. */
export type Http = (request: HttpRequest) => Promise<HttpResponse>;

/** What a person should read about a failed read. It never carries an address with a key in it, or a secret. */
export class ConnectorError extends Error {}

const TIMEOUT_MS = 60_000;
const MAX_BYTES = 50 * 1024 * 1024;

export const realHttp: Http = ({ url, method = 'GET', headers = {}, body, verifyTls = true, ca }) => new Promise((resolve, reject) => {
  const sent = request(url, { method, headers, rejectUnauthorized: verifyTls, ...(verifyTls && ca ? { ca } : {}), timeout: TIMEOUT_MS }, (response) => {
    const chunks: Buffer[] = [];
    let size = 0;
    response.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BYTES) sent.destroy(new ConnectorError('The answer was too large.'));
      else chunks.push(chunk);
    });
    response.on('end', () => resolve({ status: response.statusCode ?? 0, body: Buffer.concat(chunks).toString('utf8') }));
    response.on('error', reject);
  });
  // The idle timeout above does not end a slow trickle; this one does.
  const limit = setTimeout(() => sent.destroy(new ConnectorError('The system did not answer in time.')), TIMEOUT_MS * 2);
  sent.on('timeout', () => sent.destroy(new ConnectorError('The system did not answer in time.')));
  sent.on('error', (error: NodeJS.ErrnoException) => {
    if (error instanceof ConnectorError) return reject(error);
    // The code says what went wrong (certificate, name, refused) without repeating the address.
    reject(new ConnectorError(`The system could not be reached${error.code ? ` (${error.code})` : ''}.`));
  });
  sent.on('close', () => clearTimeout(limit));
  sent.end(body);
});

/** A JSON answer, or the reason there is none. `explain` turns a refusal into the system's own words. */
export async function json(http: Http, call: HttpRequest, system: string, explain: (status: number, payload: unknown) => string = () => ''): Promise<unknown> {
  const response = await http(call);
  let payload: unknown;
  try {
    payload = response.body ? JSON.parse(response.body) : {};
  } catch {
    payload = undefined;
  }
  if (response.status < 200 || response.status >= 300) {
    throw new ConnectorError(explain(response.status, payload) || `${system} refused the request (HTTP ${response.status}).`);
  }
  if (payload === undefined) throw new ConnectorError(`${system} answered with something that is not JSON.`);
  return payload;
}

export type Json = Record<string, unknown>;
export const object = (value: unknown): Json => (value && typeof value === 'object' && !Array.isArray(value) ? value as Json : {});
/** The first of these fields that has a value, as text. */
export const pick = (record: Json, ...keys: string[]) => {
  for (const key of keys) {
    const value = record[key];
    if ((typeof value === 'string' || typeof value === 'number') && String(value).trim()) return String(value).trim();
  }
  return '';
};
/** What a reader may be asked, and what it may say about what it found (counts shown next to the last read). */
export interface ReadContext { note?: (key: string, count: number) => void; firstPageOnly?: boolean }
export type Reader<Settings> = (settings: Settings, secret: string, http: Http, context?: ReadContext) => Promise<Row[]>;
