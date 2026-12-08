import { KnowledgeBaseModule, manifest as knowledgeBase, migrations as knowledgeBaseMigrations } from '@modules/knowledge-base/api';
import { manifest as printerPins, migrations as printerPinsMigrations, PrinterPinsModule } from '@modules/printer-pins/api';
import { CORE_PERMISSIONS } from '@platform/contracts';
import { coreMigrations } from '@platform/db';

/** The one place where the server learns which modules exist. */
export const moduleManifests = [knowledgeBase, printerPins];
export const nestModules = [KnowledgeBaseModule, PrinterPinsModule];
export const migrationSets = [coreMigrations, knowledgeBaseMigrations, printerPinsMigrations];
export const permissionMaps = [CORE_PERMISSIONS, ...moduleManifests.map((manifest) => manifest.permissions)];
