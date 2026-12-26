import { type Letter, letterMail } from '@platform/contracts';
import { describe, expect, it } from 'vitest';
import { companyMark, dress, type MailCompany } from '../src/brand.js';

const company = (logo: MailCompany['logo'] = null): MailCompany => ({ name: 'Example "Co"', logo });
const logo = (width: number, height: number) => ({ content: Buffer.from('picture'), type: 'image/png', width, height });
const mail = { to: 'ana@example.com', subject: 'Hello', text: 'One <b>\nhttps://app.example.com/x?a=1&b=2.' };

describe('the look of an email', () => {
  it('puts the logo where the layout names the company, once, and only the name without one', () => {
    const html = `<body><p>${companyMark('A & B')}</p><p>A &#38; B</p></body>`;
    const sent = dress({ ...mail, html }, company(logo(100, 100)));
    expect(sent.html).toMatch(/^<body><p><img src="cid:[^>]+height="46"[^>]*><span[^>]*>&nbsp;&nbsp;A &#38; B<\/span><\/p><p>A &#38; B<\/p><\/body>$/);
    expect(sent.inline).toHaveLength(1);
    expect(dress({ ...mail, html }, company()).html).toBe(html);
  });

  it('keeps the logo in proportion, never enlarged, and it travels with the message', () => {
    const sent = dress(mail, company(logo(640, 80)));
    expect(sent.html).toMatch(/<img src="cid:[^"]+" width="220" height="28"/);
    expect(sent.inline).toMatchObject([{ cid: /cid:([^"]+)/.exec(sent.html!)![1], contentType: 'image/png' }]);
    expect(dress(mail, company(logo(40, 40))).html).toContain('width="40" height="40"');
  });

  it('gives plain words the same frame, with their subject as the title and without changing them', () => {
    const sent = dress(mail, company());
    expect(sent.text).toBe(mail.text);
    expect(sent.html).toContain('>Hello</div>');
    expect(sent.html).toMatch(/One &#60;b&#62;<br><a href="https:\/\/app.example.com\/x\?a=1&#38;b=2"/);
    expect(sent.html).not.toContain('<img');
    expect(sent.inline).toBeUndefined();
  });

  it('leaves a layout of its own that does not name the company as it is, with a logo or without', () => {
    for (const picture of [null, logo(100, 100)]) expect(dress({ ...mail, html: '<p>Mine</p>' }, company(picture))).toEqual({ ...mail, html: '<p>Mine</p>' });
  });

  it('says the same in the layout and in plain words', () => {
    const letter: Letter = { title: 'Report', status: 'Needs attention', tone: 'attention', parts: [{ facts: [['Result', '1 <failed>']] }, { heading: 'What', items: ['Printer & ink'] }, { text: 'End' }] };
    const written = letterMail(letter);
    expect(written.text).toBe('Result: 1 <failed>\n\nWhat\n- Printer & ink\n\nEnd');
    const sent = dress({ to: mail.to, subject: 'S', ...written }, company());
    for (const piece of ['Report', 'Needs attention', '1 &#60;failed&#62;', 'Printer &#38; ink', 'End']) expect(sent.html).toContain(piece);
    expect(sent).not.toHaveProperty('letter');
  });
});
