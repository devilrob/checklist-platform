import { describe, expect, it } from 'vitest';
import { probeAddress } from '../dist/index.js';

describe('health probe', () => {
  it('asks the address the server listens on', () => {
    expect(probeAddress('0.0.0.0')).toBe('127.0.0.1');
    expect(probeAddress('::')).toBe('::1');
    expect(probeAddress('::1')).toBe('::1');
    expect(probeAddress('10.0.0.5')).toBe('10.0.0.5');
  });
});
