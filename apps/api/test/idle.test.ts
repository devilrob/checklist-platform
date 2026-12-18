import { idlePhase } from '@platform/contracts';
import { describe, expect, it } from 'vitest';

describe('idle time', () => {
  it('warns at half and ends at the whole of it', () => {
    const minute = 60_000;
    expect(idlePhase(10 * minute, 0, 60)).toBe('active');
    expect(idlePhase(29 * minute, 0, 60)).toBe('active');
    expect(idlePhase(30 * minute, 0, 60)).toBe('warning');
    expect(idlePhase(59 * minute, 0, 60)).toBe('warning');
    expect(idlePhase(60 * minute, 0, 60)).toBe('expired');
    expect(idlePhase(5 * minute, 5 * minute, 60)).toBe('active');
  });
});
