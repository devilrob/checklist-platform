import { ArticlesPage, manifest as knowledgeBase, texts as knowledgeBaseTexts } from '@modules/knowledge-base/web';
import type { Me, ModuleManifest } from '@platform/contracts';
import type { ReactNode } from 'react';

export interface WebModule {
  manifest: ModuleManifest;
  texts: { en: object; es: object };
  pages: { path: string; render: (me: Me) => ReactNode }[];
}

/** The one place where the interface learns which modules exist. */
export const webModules: WebModule[] = [
  {
    manifest: knowledgeBase,
    texts: knowledgeBaseTexts,
    pages: [{ path: '/knowledge', render: (me) => <ArticlesPage canWrite={me.permissions.includes('kb.write')} /> }],
  },
];
