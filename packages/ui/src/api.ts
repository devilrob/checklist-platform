import { CLIENT_HEADER, CSRF_HEADER } from '@platform/contracts';

let csrfToken = '';
export const setCsrfToken = (token: string) => {
  csrfToken = token;
};

export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, readonly fields: string[] = []) {
    super(code);
  }
}

export async function api<T = unknown>(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method,
    credentials: 'same-origin',
    headers: {
      [CLIENT_HEADER]: 'web',
      ...(csrfToken && { [CSRF_HEADER]: csrfToken }),
      ...(body !== undefined && { 'content-type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = (await response.json().catch(() => ({}))) as { error?: string; issues?: { field: string }[] };
  if (!response.ok) throw new ApiError(response.status, data.error ?? 'request_failed', data.issues?.map((issue) => issue.field));
  return data as T;
}
