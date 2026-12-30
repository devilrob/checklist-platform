import { z } from 'zod';
import { linkSchema } from './register.js';

/** The papers of a device: its documents, where its credentials are kept, and the proof of its disposal. Pure. */

export type PaperKind = 'disposal' | 'document' | 'credential';
export const QUOTA_KEY = 'inventory.quotaMb';
export const DEFAULT_QUOTA_MB = 2048;

const SECRET = /pass|pwd|secret|token|api.?key|credential/i;
/** The page of the password manager. One that carries the secret itself is refused: it would be kept here in clear. */
export const credentialLink = linkSchema.refine((value) => {
  if (!URL.canParse(value)) return false;
  const { searchParams, hash } = new URL(value);
  return ![...searchParams.keys(), ...new URLSearchParams(hash.includes('=') ? hash.slice(hash.indexOf('?') + 1).replace(/^#/, '') : '').keys()].some((key) => SECRET.test(key));
}, 'link_with_secret');

const name = z.string().trim().min(1).max(255);
export const paperSchema = z.union([
  z.object({ kind: z.literal('credential'), name, url: credentialLink }),
  z.object({ kind: z.literal('document'), name, url: linkSchema }),
  z.object({ kind: z.literal('document'), name, fileId: z.uuid() }),
]);
export type PaperInput = z.infer<typeof paperSchema>;

export interface PaperView { id: string; kind: PaperKind; name: string; /** Null for a file kept here. */ url: string | null; size: number | null; by: string; at: string }
export interface Attached { fileId: string; name: string; size: number }
export interface Quota { used: number; quotaMb: number }

/** What proves a disposal as the form keeps it: an address as it is typed, or a file already sent. */
const FILE = 'file:';
export const proofFile = (fileId: string, name: string) => `${FILE}${fileId}:${name}`;
export const proofOf = (value: string): { disposalLink: string } | { disposalFile: { fileId: string; name: string } } | null => {
  if (value.startsWith(FILE)) { const [, fileId = '', ...name] = value.split(':'); return { disposalFile: { fileId, name: name.join(':') } }; }
  return linkSchema.safeParse(value).success ? { disposalLink: value.trim() } : null;
};
