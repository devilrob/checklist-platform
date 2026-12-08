import { daily as knowledgeBase } from '@modules/knowledge-base/daily';
import { job as printerPins } from '@modules/printer-pins/job';

/** The one place where the worker learns which modules have a daily task or queued work. */
export const dailyTasks = [knowledgeBase];
export const moduleJobs = [printerPins];
