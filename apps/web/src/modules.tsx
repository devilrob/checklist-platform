import { manifest as checklist, pages as checklistPages, texts as checklistTexts, widgets as checklistWidgets } from '@modules/checklist/web';
import { manifest as inspections, pages as inspectionsPages, texts as inspectionsTexts, widgets as inspectionsWidgets } from '@modules/inspections/web';
import { manifest as inventory, pages as inventoryPages, texts as inventoryTexts, widgets as inventoryWidgets } from '@modules/inventory/web';
import { manifest as knowledgeBase, pages as knowledgeBasePages, texts as knowledgeBaseTexts } from '@modules/knowledge-base/web';
import { manifest as networkWatch, pages as networkWatchPages, texts as networkWatchTexts, widgets as networkWatchWidgets } from '@modules/network-watch/web';
import { manifest as provisioning, pages as provisioningPages, texts as provisioningTexts } from '@modules/provisioning/web';
import { manifest as notifications, pages as notificationsPages, texts as notificationsTexts, widgets as notificationsWidgets } from '@modules/notifications/web';
import { manifest as printerPins, pages as printerPinsPages, texts as printerPinsTexts } from '@modules/printer-pins/web';
import type { Me, ModuleManifest } from '@platform/contracts';
import type { ReactNode } from 'react';

export interface WebModule {
  manifest: ModuleManifest;
  texts: { en: object; es: object };
  pages: { path: string; render: (me: Me) => ReactNode }[];
  /** Figures this module adds to the home page, shown to people who hold the permission. */
  widgets?: { permission: string; render: () => ReactNode }[];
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
  {
    manifest: networkWatch,
    texts: networkWatchTexts,
    pages: networkWatchPages,
    widgets: networkWatchWidgets,
  },
  {
    manifest: checklist,
    texts: checklistTexts,
    pages: checklistPages,
    widgets: checklistWidgets,
  },
  {
    manifest: inspections,
    texts: inspectionsTexts,
    pages: inspectionsPages,
    widgets: inspectionsWidgets,
  },
  {
    manifest: notifications,
    texts: notificationsTexts,
    pages: notificationsPages,
    widgets: notificationsWidgets,
  },
  {
    manifest: provisioning,
    texts: provisioningTexts,
    pages: provisioningPages,
  },
  {
    manifest: inventory,
    texts: inventoryTexts,
    pages: inventoryPages,
    widgets: inventoryWidgets,
  },
];
