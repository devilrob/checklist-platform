import { help as checklistHelp, manifest as checklist, pages as checklistPages, steps as checklistSteps, texts as checklistTexts, widgets as checklistWidgets } from '@modules/checklist/web';
import { help as inspectionsHelp, manifest as inspections, pages as inspectionsPages, steps as inspectionsSteps, texts as inspectionsTexts, widgets as inspectionsWidgets } from '@modules/inspections/web';
import { help as inventoryHelp, manifest as inventory, pages as inventoryPages, texts as inventoryTexts, widgets as inventoryWidgets } from '@modules/inventory/web';
import { help as knowledgeBaseHelp, manifest as knowledgeBase, pages as knowledgeBasePages, texts as knowledgeBaseTexts, widgets as knowledgeBaseWidgets } from '@modules/knowledge-base/web';
import { help as networkWatchHelp, manifest as networkWatch, pages as networkWatchPages, steps as networkWatchSteps, texts as networkWatchTexts, widgets as networkWatchWidgets } from '@modules/network-watch/web';
import { help as provisioningHelp, manifest as provisioning, pages as provisioningPages, texts as provisioningTexts, widgets as provisioningWidgets } from '@modules/provisioning/web';
import { help as notificationsHelp, manifest as notifications, pages as notificationsPages, texts as notificationsTexts, widgets as notificationsWidgets } from '@modules/notifications/web';
import { help as printerPinsHelp, manifest as printerPins, pages as printerPinsPages, texts as printerPinsTexts, widgets as printerPinsWidgets } from '@modules/printer-pins/web';
import type { HelpBook, Me, ModuleManifest } from '@platform/contracts';
import type { ReactNode } from 'react';

export interface WebModule {
  manifest: ModuleManifest;
  /** How this module works, in both languages; the Help module collects it. */
  help: HelpBook;
  texts: { en: object; es: object };
  /** `needs` is the permission the page asks for when it is not the module's own; without it, the module's menu permission. Any of several is enough. */
  pages: { path: string; needs?: string | string[]; render: (me: Me) => ReactNode }[];
  /** Figures this module adds to the home page, shown to people who hold the permission. */
  widgets?: { permission: string; render: () => ReactNode }[];
  /** First steps of this module, shown on the home page to people who hold the permission until each is done. */
  steps?: { id: string; permission: string; render: (report: (id: string, done: boolean) => void) => ReactNode }[];
}

/** The one place where the interface learns which modules exist. */
export const webModules: WebModule[] = [
  {
    manifest: knowledgeBase,
    help: knowledgeBaseHelp,
    texts: knowledgeBaseTexts,
    pages: knowledgeBasePages,
    widgets: knowledgeBaseWidgets,
  },
  {
    manifest: printerPins,
    help: printerPinsHelp,
    texts: printerPinsTexts,
    pages: printerPinsPages,
    widgets: printerPinsWidgets,
  },
  {
    manifest: networkWatch,
    help: networkWatchHelp,
    texts: networkWatchTexts,
    pages: networkWatchPages,
    widgets: networkWatchWidgets,
    steps: networkWatchSteps,
  },
  {
    manifest: checklist,
    help: checklistHelp,
    texts: checklistTexts,
    pages: checklistPages,
    widgets: checklistWidgets,
    steps: checklistSteps,
  },
  {
    manifest: inspections,
    help: inspectionsHelp,
    texts: inspectionsTexts,
    pages: inspectionsPages,
    widgets: inspectionsWidgets,
    steps: inspectionsSteps,
  },
  {
    manifest: notifications,
    help: notificationsHelp,
    texts: notificationsTexts,
    pages: notificationsPages,
    widgets: notificationsWidgets,
  },
  {
    manifest: provisioning,
    help: provisioningHelp,
    texts: provisioningTexts,
    pages: provisioningPages,
    widgets: provisioningWidgets,
  },
  {
    manifest: inventory,
    help: inventoryHelp,
    texts: inventoryTexts,
    pages: inventoryPages,
    widgets: inventoryWidgets,
  },
];
