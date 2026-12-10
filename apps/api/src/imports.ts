import { v7Import as checklist } from '@modules/checklist/import';
import { v7Import as inspections } from '@modules/inspections/import';
import { v7Import as knowledgeBase } from '@modules/knowledge-base/import';
import { v7Import as networkWatch } from '@modules/network-watch/import';
import { v7Import as provisioning } from '@modules/provisioning/import';
import { v7Import as notifications } from '@modules/notifications/import';
import { v7Import as printerPins } from '@modules/printer-pins/import';

/** The one place where the import command learns which modules can be brought from V7. */
export const moduleImports = [knowledgeBase, printerPins, networkWatch, checklist, inspections, notifications, provisioning];
