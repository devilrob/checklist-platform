/** Allowed extensions, with their media type and the leading bytes such a file has (none: plain text). */
const ZIP = ['504b'];
const OLE = ['d0cf11e0'];
const TEXT = 'text/plain';
const office = (kind: string) => `application/vnd.openxmlformats-officedocument.${kind}`;

/** `starts` are hex prefixes at `offset` bytes (0 unless said). */
const TYPES: Record<string, { mime: string; starts?: string[]; offset?: number }> = {
  png: { mime: 'image/png', starts: ['89504e47'] },
  jpg: { mime: 'image/jpeg', starts: ['ffd8ff'] },
  jpeg: { mime: 'image/jpeg', starts: ['ffd8ff'] },
  gif: { mime: 'image/gif', starts: ['47494638'] },
  webp: { mime: 'image/webp', starts: ['52494646'] },
  // Phone photos: an ISO media file says `ftyp` after its four size bytes.
  heic: { mime: 'image/heic', starts: ['66747970'], offset: 4 },
  heif: { mime: 'image/heif', starts: ['66747970'], offset: 4 },
  // A web page saved as one file; it is only ever downloaded, never shown as a page.
  mht: { mime: 'message/rfc822' },
  mhtml: { mime: 'message/rfc822' },
  bmp: { mime: 'image/bmp', starts: ['424d'] },
  pdf: { mime: 'application/pdf', starts: ['25504446'] },
  zip: { mime: 'application/zip', starts: ZIP },
  '7z': { mime: 'application/x-7z-compressed', starts: ['377abcaf'] },
  docx: { mime: office('wordprocessingml.document'), starts: ZIP },
  xlsx: { mime: office('spreadsheetml.sheet'), starts: ZIP },
  pptx: { mime: office('presentationml.presentation'), starts: ZIP },
  vsdx: { mime: 'application/vnd.ms-visio.drawing', starts: ZIP },
  doc: { mime: 'application/msword', starts: OLE },
  xls: { mime: 'application/vnd.ms-excel', starts: OLE },
  ppt: { mime: 'application/vnd.ms-powerpoint', starts: OLE },
  msg: { mime: 'application/vnd.ms-outlook', starts: OLE },
  vsd: { mime: 'application/vnd.visio', starts: OLE },
  ...Object.fromEntries(
    ['txt', 'log', 'md', 'csv', 'json', 'xml', 'eml', 'ini', 'cfg', 'conf', 'ps1', 'bat', 'cmd', 'sh', 'reg', 'sql', 'yml', 'yaml', 'rtf']
      .map((extension) => [extension, { mime: TEXT }]),
  ),
};

const extensionOf = (name: string) => (name.includes('.') ? name.slice(name.lastIndexOf('.') + 1).toLowerCase() : '');

export const mimeFor = (name: string) => TYPES[extensionOf(name)]?.mime ?? 'application/octet-stream';

/** Why an upload is refused, or null. The browser's declared type is not used. */
export function refusal(name: string, content: Buffer): 'file_type_not_allowed' | 'file_content_mismatch' | null {
  const type = TYPES[extensionOf(name)];
  if (!type) return 'file_type_not_allowed';
  const head = content.subarray(type.offset ?? 0, (type.offset ?? 0) + 8).toString('hex');
  if (type.starts && !type.starts.some((start) => head.startsWith(start))) return 'file_content_mismatch';
  return null;
}
