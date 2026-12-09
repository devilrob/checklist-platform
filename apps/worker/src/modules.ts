import { daily as knowledgeBase } from '@modules/knowledge-base/daily';
import { daily as networkWatch, frequent as networkWatchChecks } from '@modules/network-watch/tasks';
import { job as printerPins } from '@modules/printer-pins/job';

/** The one place where the worker learns which modules have scheduled or queued work. */
export const dailyTasks = [knowledgeBase, networkWatch];
/** Run every quarter hour. */
export const frequentTasks = [networkWatchChecks];
export const moduleJobs = [printerPins];
