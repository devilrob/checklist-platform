import { v7Import as knowledgeBase } from '@modules/knowledge-base/import';

/** The one place where the import command learns which modules can be brought from V7. */
export const moduleImports = [knowledgeBase];
