/** What a module can offer beyond its API: a daily task and an import from V7. */
import type { Db } from '@platform/db';
import { readSetting } from './settings.js';

export async function isModuleEnabled(db: Db, orgId: string, id: string): Promise<boolean> {
  return (await readSetting<boolean>(db, orgId, `module.${id}.enabled`)) ?? true;
}

export interface DailyContext {
  db: Db;
  orgId: string;
  /** False when the company has no mail settings. */
  sendMail(message: { to: string; subject: string; text: string }): Promise<boolean>;
}

export interface DailyTask {
  moduleId: string;
  run(context: DailyContext): Promise<void>;
}

export interface ImportReport {
  applied: boolean;
  counts: Record<string, number>;
  notes: string[];
}

export interface ModuleImport {
  moduleId: string;
  /** `folder` is the V7 application folder and is only read. Without `apply` nothing is written. */
  run(context: { db: Db; orgId: string; folder: string; apply: boolean; requestId?: string }): Promise<ImportReport>;
}
