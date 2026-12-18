import { base32, fromBase32, newTotpSecret, otpauthUri, stepAt, totpCode, verifyTotp } from '@platform/core';
import { describe, expect, it } from 'vitest';

// RFC 6238 test secret ("12345678901234567890"), whose six low digits the RFC gives for each time.
const SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';

describe('one-time codes', () => {
  it('gives the codes of the RFC 6238 test vectors', () => {
    expect(totpCode(SECRET, stepAt(59_000))).toBe('287082');
    expect(totpCode(SECRET, stepAt(1_111_111_109_000))).toBe('081804');
    expect(totpCode(SECRET, stepAt(1_234_567_890_000))).toBe('005924');
  });

  it('reads and writes base32 both ways, and makes a secret an authenticator app accepts', () => {
    expect(base32(Buffer.from('12345678901234567890'))).toBe(SECRET);
    expect(fromBase32(SECRET.toLowerCase()).toString()).toBe('12345678901234567890');
    expect(() => fromBase32('not base32!')).toThrow();
    expect(newTotpSecret()).toMatch(/^[A-Z2-7]{32}$/);
    expect(newTotpSecret()).not.toBe(newTotpSecret());
  });

  it('accepts a code within one step either way, once, and nothing else', () => {
    const time = 1_234_567_890_000;
    const step = stepAt(time);
    expect(verifyTotp(SECRET, '005924', -1, time)).toBe(step);
    expect(verifyTotp(SECRET, totpCode(SECRET, step - 1), -1, time)).toBe(step - 1);
    expect(verifyTotp(SECRET, totpCode(SECRET, step + 1), -1, time)).toBe(step + 1);
    expect(verifyTotp(SECRET, totpCode(SECRET, step - 2), -1, time)).toBeNull();
    expect(verifyTotp(SECRET, '005924', step, time)).toBeNull();
    expect(verifyTotp(SECRET, '12345', -1, time)).toBeNull();
    expect(verifyTotp(SECRET, 'abcdef', -1, time)).toBeNull();
  });

  it('writes the address an authenticator app reads from the QR code', () => {
    const uri = otpauthUri('Example Co', 'admin@example.com', SECRET);
    expect(uri).toBe(`otpauth://totp/Example%20Co:admin%40example.com?secret=${SECRET}&issuer=Example%20Co&algorithm=SHA1&digits=6&period=30`);
  });
});
