import { describe, expect, it } from 'vitest';
import { type CompanyLogo, imageSize, withLogo } from '../src/brand.js';

/** Only the part of the picture that says its size. */
const png = (width: number, height: number) => { const data = Buffer.alloc(33); data.writeUInt32BE(0x89504e47, 0); data.writeUInt32BE(width, 16); data.writeUInt32BE(height, 20); return data; };
const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 1, 2, 0xff, 0xc2, 0, 11, 8, 0, 50, 1, 44, 3, 0, 0, 0, 0, 0]);
const logo = (content: Buffer, type = 'image/png'): CompanyLogo => ({ name: 'Example "Co"', content, type });
const mail = { to: 'ana@example.com', subject: 'Hello', text: 'One <b>\nhttps://app.example.com/x?a=1&b=2.' };

describe('the company logo in a message', () => {
  it('reads the size of a PNG and a JPEG, and of nothing else', () => {
    expect([imageSize(png(640, 80)), imageSize(jpeg), imageSize(Buffer.from('RIFFxxxxWEBP')), imageSize(Buffer.alloc(0))]).toEqual([{ width: 640, height: 80 }, { width: 300, height: 50 }, null, null]);
  });

  it('goes first inside the body, in proportion, and travels with the message', () => {
    const sent = withLogo({ ...mail, html: '<html><body style="x"><p>Text</p></body></html>' }, logo(png(640, 80)));
    expect(sent.html).toMatch(/<body style="x"><table.*<img src="cid:([^"]+)" width="220" height="28" alt="Example &#34;Co&#34;".*<\/table><p>Text/);
    expect(sent.inline).toMatchObject([{ cid: /cid:([^"]+)/.exec(sent.html!)![1], contentType: 'image/png' }]);
    // Never enlarged.
    expect(withLogo(mail, logo(png(40, 40))).html).toContain('width="40" height="40"');
  });

  it('gives a message of plain words a layout with the same words', () => {
    const sent = withLogo(mail, logo(jpeg, 'image/jpeg'));
    expect(sent.text).toBe(mail.text);
    expect(sent.html).toContain('One &#60;b&#62;<br><a href="https://app.example.com/x?a=1&#38;b=2">');
  });

  it('leaves the message alone without a logo or with one mail programs do not show', () => {
    expect(withLogo(mail, null)).toBe(mail);
    expect(withLogo(mail, logo(Buffer.from('RIFFxxxxWEBP'), 'image/webp'))).toBe(mail);
  });
});
