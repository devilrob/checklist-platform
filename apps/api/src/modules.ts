import { ChecklistModule, manifest as checklist, migrations as checklistMigrations } from '@modules/checklist/api';
import { InspectionsModule, manifest as inspections, migrations as inspectionsMigrations } from '@modules/inspections/api';
import { manifest as provisioning, migrations as provisioningMigrations, ProvisioningModule } from '@modules/provisioning/api';
import { manifest as notifications, migrations as notificationsMigrations, NotificationsModule } from '@modules/notifications/api';
import { KnowledgeBaseModule, manifest as knowledgeBase, migrations as knowledgeBaseMigrations } from '@modules/knowledge-base/api';
import { manifest as networkWatch, migrations as networkWatchMigrations, NetworkWatchModule } from '@modules/network-watch/api';
import { InventoryModule, manifest as inventory, migrations as inventoryMigrations } from '@modules/inventory/api';
import { manifest as printerPins, migrations as printerPinsMigrations, PrinterPinsModule } from '@modules/printer-pins/api';
import { environment as networkEnvironment } from '@modules/network-watch/environment';
import { evidence as networkEvidence } from '@modules/network-watch/evidence';
import { CORE_PERMISSIONS } from '@platform/contracts';
import { coreMigrations } from '@platform/db';

/** The one place where the server learns which modules exist. */
export const moduleManifests = [knowledgeBase, printerPins, networkWatch, checklist, inspections, notifications, provisioning, inventory];
export const nestModules = [KnowledgeBaseModule, PrinterPinsModule, NetworkWatchModule, ChecklistModule, InspectionsModule, NotificationsModule, ProvisioningModule, InventoryModule];
export const migrationSets = [coreMigrations, knowledgeBaseMigrations, printerPinsMigrations, networkWatchMigrations, checklistMigrations, inspectionsMigrations, notificationsMigrations, provisioningMigrations, inventoryMigrations];
/** What modules lend to the daily checklist. */
export const evidenceSources = [...networkEvidence];
/** What modules lend to the closet inspections. */
export const environmentSources = [networkEnvironment];
export const permissionMaps = [CORE_PERMISSIONS, ...moduleManifests.map((manifest) => manifest.permissions)];
