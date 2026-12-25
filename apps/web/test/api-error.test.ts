import { api, ApiError } from '@platform/ui';
import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => vi.unstubAllGlobals());

it.each([['rowId'], ['fieldId'], ['existingId']])('keeps the %s the server answered with, so the screen can go to it', async (key) => {
  vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ error: 'note_required', [key]: 'here' }), { status: 400 }));
  const error = await api('POST', '/api/x', {}).catch((failure: unknown) => failure);
  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({ status: 400, code: 'note_required', fields: [], at: 'here' });
});
