import type { Company } from '@platform/core';
import { createHash } from 'node:crypto';
import JSZip from 'jszip';

export type DocumentKind = 'remediation' | 'risk';

export interface Section { heading: string; rows: [label: string, value: string][] }
export interface Content { title: string; sections: Section[] }

export interface FindingFacts {
  id: string;
  title: string;
  hostname: string;
  assetKey: string;
  ip: string;
  port: string;
  protocol: string;
  oid: string;
  cves: string[];
  severity: number;
  bucket: string;
  status: string;
  summary: string;
  solution: string;
  firstSeen: Date;
  lastSeen: Date;
  assigneeName: string | null;
  evidence: { details: string; ticket: string; by: string; at: string }[];
  risk: { requestedBy: string; justification: string; controls: string; expiresAt: string; approvedBy?: string; approvedAt?: string } | null;
  events: { at: Date; actor: string; rule: string; to: string }[];
}

const NONE = 'Not recorded';
const stamp = (date: Date | string) => new Date(date).toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
const finding = (f: FindingFacts): Section => ({
  heading: 'Finding',
  rows: [
    ['Title', f.title], ['Device', f.hostname || f.assetKey], ['Address', f.ip || NONE], ['Service', `${f.port}/${f.protocol}`],
    ['Severity', `${f.severity} (${f.bucket})`], ['Scanner weakness id', f.oid], ['CVE', f.cves.join(', ') || NONE],
    ['First seen', stamp(f.firstSeen)], ['Last seen', stamp(f.lastSeen)], ['Status', f.status],
    ['Scanner description', f.summary || NONE], ['Scanner recommendation', f.solution || NONE],
  ],
});
const history = (f: FindingFacts): Section => ({ heading: 'History', rows: f.events.map((event) => [stamp(event.at), `${event.rule} → ${event.to} (${event.actor})`]) });

/** The scans that are said to have confirmed a fix, never more than the events show. */
function validation(f: FindingFacts): string {
  // Only the reports since the finding last came back count towards the fix being described.
  const lastBack = f.events.map((event) => event.to).lastIndexOf('REOPENED');
  const clean = f.events.slice(lastBack + 1).filter((event) => event.rule === 'FINDING_ABSENT_COMPLETED_SCAN' || event.rule === 'FINDING_ABSENT_CONSECUTIVE_SCANS');
  if (f.status === 'REMEDIATED') return `Confirmed by the scanner: ${clean.length} report(s) no longer showed it (${clean.map((event) => stamp(event.at)).join('; ')}).`;
  if (f.status === 'PENDING_VALIDATION') return `Waiting for the scanner: ${clean.length} report(s) so far did not show it.`;
  return 'Not confirmed by the scanner.';
}

/** A record of the fix: only what people entered and the scanner saw. Nothing is claimed beyond that. */
export function remediationContent(f: FindingFacts): Content {
  return {
    title: 'Vulnerability remediation record',
    sections: [
      finding(f),
      { heading: 'Ownership', rows: [['Owner', f.assigneeName ?? 'Not assigned']] },
      { heading: 'Remediation evidence', rows: f.evidence.flatMap((item, index): [string, string][] => [[`Entry ${index + 1}`, `${item.details}`], ['Ticket or change', item.ticket], ['Recorded by', `${item.by}, ${stamp(item.at)}`]]) },
      { heading: 'Scanner validation', rows: [['Result', validation(f)]] },
      history(f),
    ],
  };
}

/** A record of an accepted risk and the approval Checklist holds for it. A signature is not captured here and is not stated. */
export function riskContent(f: FindingFacts): Content {
  const risk = f.risk!;
  return {
    title: 'Risk acceptance record',
    sections: [
      finding(f),
      {
        heading: 'Risk acceptance',
        rows: [
          ['Why it is not fixed', risk.justification], ['Controls meanwhile', risk.controls], ['Requested by', risk.requestedBy],
          ['Approved by', risk.approvedBy ? `${risk.approvedBy}, ${risk.approvedAt ? stamp(risk.approvedAt) : NONE}` : NONE], ['Accepted until', stamp(risk.expiresAt)],
        ],
      },
      { heading: 'Review', rows: [['Rule', 'The finding returns to work when the term ends, and reappears if a scan sees it again after it was fixed.']] },
      history(f),
    ],
  };
}

export const hashOf = (content: Content): string => createHash('sha256').update(JSON.stringify(content)).digest('hex');

// XML 1.0 has no room for most control characters; a value that carried one would make the file unreadable.
const allowed = (code: number) => code === 9 || code === 10 || code === 13 || (code >= 0x20 && code <= 0xd7ff) || (code >= 0xe000 && code <= 0xfffd) || code >= 0x10000;
const clean = (value: string) => [...value].filter((char) => allowed(char.codePointAt(0)!)).join('');
const esc = (value: string) => clean(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const run = (text: string, props = '') => `<w:r>${props ? `<w:rPr>${props}</w:rPr>` : ''}${clean(text).split(/\r?\n/).map((line) => `<w:t xml:space="preserve">${esc(line)}</w:t>`).join('<w:br/>')}</w:r>`;
const paragraph = (text: string, props = '', space = 120, withNext = false) => `<w:p><w:pPr>${withNext ? '<w:keepNext/>' : ''}<w:spacing w:after="${space}"/></w:pPr>${run(text, props)}</w:p>`;
const cell = (text: string, width: number, name = false) => `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/>${name ? '<w:shd w:val="clear" w:color="auto" w:fill="F1F5F9"/>' : ''}</w:tcPr>${paragraph(text, name ? '<w:b/><w:color w:val="334155"/>' : '', 40)}</w:tc>`;
const border = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map((side) => `<w:${side} w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>`).join('');

/** The logo in its own proportion, at most 5 by 1.4 centimetres. */
function picture({ width, height }: { width: number; height: number }): string {
  const scale = Math.min(1_800_000 / width, 504_000 / height);
  const size = [Math.round(width * scale), Math.round(height * scale)];
  return `<w:p><w:pPr><w:spacing w:after="80"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${size[0]}" cy="${size[1]}"/><wp:docPr id="1" name="Logo"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="1" name="Logo"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${size[0]}" cy="${size[1]}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
}

/** A plain, valid DOCX: the company, a title, then each section as a heading and a two-column table, with who made it and when at the end. */
export async function renderDocx(content: Content, company: Pick<Company, 'name' | 'logo'>, generatedBy: string, generatedAt: Date, id: string): Promise<Buffer> {
  const { logo } = company;
  const file = logo && `logo.${logo.type === 'image/png' ? 'png' : 'jpeg'}`;
  const body = [
    logo ? picture(logo) : '',
    `<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="12" w:space="6" w:color="1D4ED8"/></w:pBdr><w:spacing w:after="200"/></w:pPr>${run(company.name, '<w:b/><w:color w:val="475569"/>')}</w:p>`,
    paragraph(content.title, '<w:b/><w:color w:val="0F172A"/><w:sz w:val="40"/>', 200),
    ...content.sections.flatMap((section) => [
      paragraph(section.heading, '<w:b/><w:color w:val="0F172A"/><w:sz w:val="26"/>', 80, true),
      section.rows.length
        ? `<w:tbl><w:tblPr><w:tblW w:w="9360" w:type="dxa"/><w:tblBorders>${border}</w:tblBorders><w:tblCellMar><w:top w:w="60" w:type="dxa"/><w:left w:w="110" w:type="dxa"/><w:right w:w="110" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid><w:gridCol w:w="2800"/><w:gridCol w:w="6560"/></w:tblGrid>${section.rows.map(([label, value]) => `<w:tr>${cell(label, 2800, true)}${cell(value, 6560)}</w:tr>`).join('')}</w:tbl>`
        : paragraph('Nothing recorded.'),
      paragraph('', '', 120),
    ]),
    paragraph(`Record ${id}. Generated by ${generatedBy} on ${stamp(generatedAt)}.`, '<w:i/><w:sz w:val="18"/>'),
  ].join('');
  const zip = new JSZip();
  zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${logo ? `<Default Extension="${file!.split('.')[1]}" ContentType="${logo.type}"/>` : ''}<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`, { createFolders: false });
  zip.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>', { createFolders: false });
  zip.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>${body}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1200" w:right="1440" w:bottom="1200" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`, { createFolders: false });
  if (logo) {
    zip.file(`word/media/${file}`, logo.content, { createFolders: false });
    zip.file('word/_rels/document.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${file}"/></Relationships>`, { createFolders: false });
  }
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}

export const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
