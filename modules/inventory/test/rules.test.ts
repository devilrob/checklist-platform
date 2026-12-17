import { describe, expect, it } from 'vitest';
import type { Asset } from '../src/model.js';
import { detectSource } from '../src/source-detector.js';
import { suggestNote } from '../src/suggest-note.js';
import { traceOf } from '../src/trace.js';

describe('source detection', () => {
  it('knows a source by its columns and gives the file name a small say', () => {
    const intune = detectSource(['Device name', 'OS', 'OS version', 'Primary user UPN', 'Last check-in', 'Serial number'], 'export.csv');
    expect(intune.best?.source).toBe('intune');
    expect(intune.ambiguous).toBe(false);
    const named = detectSource(['Name', 'Operating System', 'IP address', 'Last active'], 'sophos_endpoints.csv');
    expect(named.best?.source).toBe('sophos');
  });

  it('proposes nothing when nothing looks right, and keeps the other candidates when it does', () => {
    expect(detectSource(['Colour', 'Size'], 'shirts.csv').best).toBeNull();
    // One bare column fits no source well enough to be proposed.
    expect(detectSource(['Device name'], 'devices.csv').best).toBeNull();
    const sophos = detectSource(['Name', 'Operating System', 'IP address', 'Last active'], 'x.csv');
    expect(sophos.candidates.map((entry) => entry.source)).toContain('ad');
    expect(sophos.best?.source).toBe('sophos');
  });
});

describe('a note to start from', () => {
  it('says only what the data shows, and ends where the reason begins', () => {
    const text = suggestNote({ name: 'PC-1', missing: ['intune', 'mdr'], hasIp: false, presence: { ad: { stale: false } }, staleIn: ['ad'], possibleSophos: 'PC-1.' });
    expect(text).toContain('PC-1 is missing from Intune, Sophos or Defender but appears in ad');
    expect(text).toContain('Not seen recently in ad.');
    expect(text).toContain('No valid IP');
    expect(text.endsWith('Reason:')).toBe(true);
    expect(suggestNote({ name: 'x', missing: [], hasIp: true, presence: {}, staleIn: [], possibleSophos: '' })).toBe('');
  });
});

describe('the trace of a device', () => {
  it('tells present, stale, missing and not expected apart', () => {
    const asset = {
      expected: ['ad', 'intune', 'mdr'], matrixKey: 'laptop',
      presence: { ad: { lastSeen: '2026-01-02T00:00:00.000Z', stale: true }, manageEngine: { lastSeen: '2026-01-03T00:00:00.000Z', stale: false }, sophos: { lastSeen: '2026-01-04T00:00:00.000Z', stale: false } },
    } as unknown as Asset;
    const states = Object.fromEntries(traceOf(asset).rows.map((row) => [row.system, row.state]));
    expect(states).toEqual({ ad: 'stale', locationLogic: 'not_expected', manageEngine: 'present_not_expected', intune: 'missing', mdr: 'present' });
  });
});
