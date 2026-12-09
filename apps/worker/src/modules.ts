import { daily as checklistDaily, frequent as checklistFrequent } from '@modules/checklist/tasks';
import { job as checklist } from '@modules/checklist/job';
import { daily as inspectionsDaily, frequent as inspectionsFrequent } from '@modules/inspections/tasks';
import { job as inspections } from '@modules/inspections/job';
import { daily as knowledgeBase } from '@modules/knowledge-base/daily';
import { daily as networkWatch, frequent as networkWatchChecks } from '@modules/network-watch/tasks';
import { job as printerPins } from '@modules/printer-pins/job';

/** The one place where the worker learns which modules have scheduled or queued work. */
export const dailyTasks = [knowledgeBase, networkWatch, checklistDaily, inspectionsDaily];
/** Run every quarter hour. */
export const frequentTasks = [networkWatchChecks, checklistFrequent, inspectionsFrequent];
export const moduleJobs = [printerPins, checklist, inspections];
