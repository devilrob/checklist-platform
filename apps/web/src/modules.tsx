import { manifest as knowledgeBase, pages as knowledgeBasePages, texts as knowledgeBaseTexts } from '@modules/knowledge-base/web';
import { manifest as printerPins, pages as printerPinsPages, texts as printerPinsTexts } from '@modules/printer-pins/web';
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
    pages: knowledgeBasePages,
  },
  {
    manifest: printerPins,
    texts: printerPinsTexts,
    pages: printerPinsPages,
  },
];
