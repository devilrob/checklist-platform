import { CLIENT_HEADER, CSRF_HEADER } from '@platform/contracts';

let csrfToken = '';
export const setCsrfToken = (token: string) => {
  csrfToken = token;
};

export class ApiError extends Error {
  /** `at` is the row, field, earlier record, devices or reason the server's answer is about, so that a screen can take the person to it. */
  constructor(readonly status: number, readonly code: string, readonly fields: string[] = [], readonly at: string | null = null) {
    super(code);
  }
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

async function send<T>(method: Method, path: string, body?: string | FormData): Promise<T> {
  const response = await fetch(path, {
    method,
    credentials: 'same-origin',
    headers: {
      [CLIENT_HEADER]: 'web',
      ...(csrfToken && { [CSRF_HEADER]: csrfToken }),
      // The browser writes the content type of a file upload itself.
      ...(typeof body === 'string' && { 'content-type': 'application/json' }),
    },
    body,
  });
  const data = (await response.json().catch(() => ({}))) as { error?: string; issues?: { field: string }[]; rowId?: string; fieldId?: string; existingId?: string; field?: string; devices?: string[]; reason?: string };
  if (!response.ok) throw new ApiError(response.status, data.error ?? 'request_failed', data.issues?.map((issue) => issue.field), data.rowId ?? data.fieldId ?? data.existingId ?? data.field ?? data.devices?.join(', ') ?? data.reason);
  return data as T;
}

export const api = <T = unknown>(method: Method, path: string, body?: unknown) =>
  send<T>(method, path, body === undefined ? undefined : JSON.stringify(body));

export function upload<T = unknown>(path: string, file: File, method: 'POST' | 'PUT' = 'POST'): Promise<T> {
  const form = new FormData();
  form.append('file', file);
  return send<T>(method, path, form);
}

/** POSTs a request whose answer is a file and hands it to the browser to save. */
export async function download(path: string, body: unknown): Promise<Headers> {
  const response = await fetch(path, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { [CLIENT_HEADER]: 'web', [CSRF_HEADER]: csrfToken, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const data = (await response.json().catch(() => ({}))) as { error?: string };
    throw new ApiError(response.status, data.error ?? 'request_failed');
  }
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = /filename="([^"]+)"/.exec(response.headers.get('content-disposition') ?? '')?.[1] ?? 'download';
  link.click();
  URL.revokeObjectURL(url);
  return response.headers;
}
