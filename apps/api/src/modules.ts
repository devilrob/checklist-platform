import { KnowledgeBaseModule, manifest as knowledgeBase, migrations as knowledgeBaseMigrations } from '@modules/knowledge-base/api';
import { CORE_PERMISSIONS } from '@platform/contracts';
import { coreMigrations } from '@platform/db';

/** The one place where the server learns which modules exist. */
export const moduleManifests = [knowledgeBase];
export const nestModules = [KnowledgeBaseModule];
export const migrationSets = [coreMigrations, knowledgeBaseMigrations];
export const permissionMaps = [CORE_PERMISSIONS, ...moduleManifests.map((manifest) => manifest.permissions)];
