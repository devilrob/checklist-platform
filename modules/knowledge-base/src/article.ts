import { z } from 'zod';

export const articleSchema = z.object({
  title: z.string().trim().min(1).max(200),
  body: z.string().max(50_000),
});

export type ArticleInput = z.infer<typeof articleSchema>;

export interface Article extends ArticleInput {
  id: string;
  updatedAt: string;
  updatedBy: string;
}
