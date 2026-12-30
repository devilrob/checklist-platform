import { daily as checklistDaily, frequent as checklistFrequent } from '@modules/checklist/tasks';
import { job as checklist } from '@modules/checklist/job';
import { daily as inspectionsDaily, frequent as inspectionsFrequent } from '@modules/inspections/tasks';
import { job as inspections } from '@modules/inspections/job';
import { job as provisioning } from '@modules/provisioning/job';
import { daily as provisioningDaily, frequent as provisioningFrequent } from '@modules/provisioning/tasks';
import { job as notifications } from '@modules/notifications/job';
import { daily as notificationsDaily, frequent as notificationsFrequent } from '@modules/notifications/tasks';
import { daily as knowledgeBase } from '@modules/knowledge-base/daily';
import { daily as networkWatch, frequent as networkWatchChecks } from '@modules/network-watch/tasks';
import { daily as inventoryDaily, frequent as inventoryFrequent } from '@modules/inventory/tasks';
import { job as inventory } from '@modules/inventory/job';
import { job as printerPins } from '@modules/printer-pins/job';

/** The one place where the worker learns which modules have scheduled or queued work. */
export const dailyTasks = [knowledgeBase, networkWatch, checklistDaily, inspectionsDaily, notificationsDaily, provisioningDaily, inventoryDaily];
/** Run every quarter hour. */
export const frequentTasks = [networkWatchChecks, checklistFrequent, inspectionsFrequent, notificationsFrequent, provisioningFrequent, inventoryFrequent];
export const moduleJobs = [printerPins, checklist, inspections, notifications, provisioning, inventory];
