import { type Jobs, LONG_JOB } from '@platform/jobs';
import { manifest } from './manifest.js';

/** What a device just registered, or a template just changed, now expects of a system is asked for at once and not the next morning. */
export const askTechnical = (jobs: Jobs, orgId: string, requestId: string) => jobs.send(LONG_JOB, { moduleId: manifest.id, orgId, data: { technical: true }, requestId });
