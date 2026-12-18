import type { SourceKey, SourceStatus } from './model.js';

/** The sources whose data a file made now would not fully reflect: a read that failed, or an upload older than the limit. */
export function exportWarnings(sources: Pick<SourceStatus, 'source' | 'stale' | 'automatic'>[]): { source: SourceKey; reason: 'failed' | 'stale' }[] {
  const warnings: { source: SourceKey; reason: 'failed' | 'stale' }[] = [];
  for (const status of sources) {
    if (status.automatic?.state === 'failed') warnings.push({ source: status.source, reason: 'failed' });
    else if (status.stale) warnings.push({ source: status.source, reason: 'stale' });
  }
  return warnings;
}
