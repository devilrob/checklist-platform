import { ChecklistModule, manifest as checklist, migrations as checklistMigrations } from '@modules/checklist/api';
import { KnowledgeBaseModule, manifest as knowledgeBase, migrations as knowledgeBaseMigrations } from '@modules/knowledge-base/api';
import { manifest as networkWatch, migrations as networkWatchMigrations, NetworkWatchModule } from '@modules/network-watch/api';
import { manifest as printerPins, migrations as printerPinsMigrations, PrinterPinsModule } from '@modules/printer-pins/api';
import { evidence as networkEvidence } from '@modules/network-watch/evidence';
import { CORE_PERMISSIONS } from '@platform/contracts';
import { coreMigrations } from '@platform/db';

/** The one place where the server learns which modules exist. */
export const moduleManifests = [knowledgeBase, printerPins, networkWatch, checklist];
export const nestModules = [KnowledgeBaseModule, PrinterPinsModule, NetworkWatchModule, ChecklistModule];
export const migrationSets = [coreMigrations, knowledgeBaseMigrations, printerPinsMigrations, networkWatchMigrations, checklistMigrations];
/** What modules lend to the daily checklist. */
export const evidenceSources = [...networkEvidence];
export const permissionMaps = [CORE_PERMISSIONS, ...moduleManifests.map((manifest) => manifest.permissions)];
