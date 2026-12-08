/** Shapes shared by the server, the interface and the V7 import. */
import { z } from 'zod';

export const SEVERITIES = ['', 'Low', 'Medium', 'High', 'Critical'] as const;
export type Severity = (typeof SEVERITIES)[number];
/** A template is a starting point for new articles and never shows in the library. */
export const STATUSES = ['draft', 'published', 'template'] as const;
export type Status = (typeof STATUSES)[number];

export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const PAGE_SIZE = 20;

const markdown = z.string().max(200_000);
const termId = z.uuid().nullable();

export const articleSchema = z.object({
  title: z.string().trim().min(1).max(500),
  problem: markdown,
  solution: markdown,
  notes: markdown,
  tags: z.array(z.string().trim().min(1).max(60)).max(50),
  categoryId: termId,
  systemId: termId,
  severity: z.enum(SEVERITIES),
  status: z.enum(STATUSES),
  reviewMonths: z.number().int().min(1).max(60).nullable(),
  files: z.array(z.object({ fileId: z.uuid(), name: z.string().trim().min(1).max(255) })).max(100),
});
export type ArticleInput = z.infer<typeof articleSchema>;

/** `version` is the one that was edited; a newer one is only replaced with `overwrite`. */
export const articleUpdateSchema = articleSchema.extend({ version: z.number().int().min(1), overwrite: z.boolean().optional() });
export type ArticleUpdate = z.infer<typeof articleUpdateSchema>;

export const feedbackSchema = z.object({ useful: z.boolean() });
export const termSchema = z.object({ kind: z.enum(['category', 'system']), name: z.string().trim().min(1).max(120), parentId: termId });
export const termRenameSchema = z.object({ name: z.string().trim().min(1).max(120) });
export type TermInput = z.infer<typeof termSchema>;

export interface Term extends TermInput {
  id: string;
}

export interface ArticleSummary {
  id: string;
  title: string;
  snippet: string;
  tags: string[];
  categoryId: string | null;
  systemId: string | null;
  severity: Severity;
  status: Status;
  updatedAt: string;
  updatedBy: string;
  needsReview: boolean;
  views: number;
}

export interface ArticleList {
  items: ArticleSummary[];
  total: number;
  tags: string[];
}

export interface ArticleFile {
  fileId: string;
  name: string;
  mime: string;
  size: number;
  attached: boolean;
}

export interface Article extends Omit<ArticleInput, 'files'> {
  id: string;
  author: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
  version: number;
  reviewedOn: string | null;
  reviewDue: string | null;
  needsReview: boolean;
  views: number;
  files: ArticleFile[];
  useful: { yes: number; no: number; mine: boolean | null };
}

export interface VersionRow {
  version: number;
  title: string;
  savedBy: string;
  savedAt: string;
}

export interface TrashRow {
  id: string;
  title: string;
  deletedAt: string;
  deletedBy: string;
}

export interface LibraryFile {
  id: string;
  name: string;
  mime: string;
  size: number;
  uploadedBy: string;
  uploadedAt: string;
  usedBy: { id: string; title: string }[];
  /** An earlier version of an article has it. */
  inHistory: boolean;
}

export const fileUrl = (id: string) => `/api/knowledge/files/${id}`;
export const isImage = (mime: string) => /^image\/(png|jpeg|gif|webp|bmp)$/.test(mime);

const INLINE_FILE = /\/api\/knowledge\/files\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/g;

/** Files that the text itself shows or links. */
export function inlineFileIds(...texts: string[]): string[] {
  return [...new Set(texts.flatMap((value) => [...value.matchAll(INLINE_FILE)].map((match) => match[1]!)))];
}

/** For search: lower case and without accents, so "impresion" finds "Impresión". */
export const normalize = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
