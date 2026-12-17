/**
 * A template may be a whole page. The visual editor changes only what is inside <body>, and the rest
 * (doctype, head, styles, the body tag itself) goes back untouched.
 */
export interface Parts { before: string; inside: string; after: string }

export function splitDocument(html: string): Parts {
  const open = /<body\b[^>]*>/i.exec(html);
  const close = html.search(/<\/body\s*>/i);
  if (!open || close < open.index + open[0].length) return { before: '', inside: html, after: '' };
  const start = open.index + open[0].length;
  return { before: html.slice(0, start), inside: html.slice(start, close), after: html.slice(close) };
}

export const joinDocument = (parts: Parts, inside: string): string => `${parts.before}${inside}${parts.after}`;

/** Pages whose head carries rules the visual editor would not keep while editing (it still returns them untouched). */
export const hasHead = (html: string): boolean => /<head\b/i.test(html);

/** What the editor writes back: tags in lower case with variables left exactly as typed (never encoded). */
export function cleanVisual(html: string): string {
  return html
    .replace(/%7B%7B([A-Za-z0-9_.]+)%7D%7D/g, '{{$1}}')
    .replace(/&#123;&#123;([A-Za-z0-9_.]+)&#125;&#125;/g, '{{$1}}')
    .replace(/<div><br><\/div>/gi, '<br>');
}
