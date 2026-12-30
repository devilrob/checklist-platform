import { describe, expect, it } from 'vitest';
import { paperSchema, proofOf } from '../src/papers.js';

const credential = (url: string) => paperSchema.safeParse({ kind: 'credential', name: 'Administrator', url }).success;
const FILE = '3f0b7a52-6a0e-4d3a-9b69-0d1d3a1f7c11';

describe('where a credential is kept', () => {
  it('is the address of its page, and never one that carries the secret', () => {
    for (const url of ['https://vault.example.com/item/42', 'https://vault.example.com/#/vault?itemId=42', 'https://vault.example.com/open?view=compact']) expect([url, credential(url)]).toEqual([url, true]);
    for (const url of ['https://ana:secret@vault.example.com/', 'https://vault.example.com/?password=abc', 'https://vault.example.com/?access_token=abc', 'https://vault.example.com/#token=abc', 'https://vault.example.com/#/open?apiKey=1', 'javascript:alert(1)', 'hunter2'])
      expect([url, credential(url)]).toEqual([url, false]);
  });

  it('is never a file', () => {
    expect(paperSchema.safeParse({ kind: 'credential', name: 'x', fileId: FILE }).success).toBe(false);
    expect(paperSchema.safeParse({ kind: 'disposal', name: 'x', url: 'https://example.com' }).success).toBe(false);
    expect(paperSchema.safeParse({ kind: 'document', name: 'x', fileId: FILE }).success).toBe(true);
  });
});

it('what proves a disposal is an address or a file already sent, with its name whole', () => {
  expect(proofOf(' https://example.com/a ')).toEqual({ disposalLink: 'https://example.com/a' });
  expect(proofOf(`file:${FILE}:act: final.pdf`)).toEqual({ disposalFile: { fileId: FILE, name: 'act: final.pdf' } });
  expect([proofOf(''), proofOf('nothing')]).toEqual([null, null]);
});
