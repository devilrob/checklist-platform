import { type Db, organizationImages, organizations } from '@platform/db';
import { and, eq } from 'drizzle-orm';

/** What every report, document and email of a company carries. */
export interface Company {
  name: string;
  zone: string;
  /** The logo for light backgrounds, or null when there is none that a document or a mail program can show. */
  logo: { content: Buffer; type: 'image/png' | 'image/jpeg'; width: number; height: number } | null;
}

/** The size a PNG or JPEG says it has. Other formats are not shown by every mail program, so they have none here. */
export function imageSize(content: Buffer): { type: 'image/png' | 'image/jpeg'; width: number; height: number } | null {
  if (content.length > 24 && content.readUInt32BE(0) === 0x89504e47) return { type: 'image/png', width: content.readUInt32BE(16), height: content.readUInt32BE(20) };
  if (content.length < 4 || content.readUInt16BE(0) !== 0xffd8) return null;
  for (let at = 2; at + 9 < content.length && content[at] === 0xff;) {
    const marker = content[at + 1]!;
    // The frame header, whatever its variant; C4, C8 and CC are other things.
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { type: 'image/jpeg', width: content.readUInt16BE(at + 7), height: content.readUInt16BE(at + 5) };
    at += 2 + content.readUInt16BE(at + 2);
  }
  return null;
}

export async function readCompany(db: Pick<Db, 'select'>, orgId: string): Promise<Company> {
  const [row] = await db.select({ name: organizations.name, zone: organizations.timezone, content: organizationImages.content }).from(organizations)
    .leftJoin(organizationImages, and(eq(organizationImages.orgId, organizations.id), eq(organizationImages.kind, 'logo'))).where(eq(organizations.id, orgId));
  const size = row?.content && imageSize(row.content);
  return { name: row?.name ?? '', zone: row?.zone ?? 'UTC', logo: row?.content && size && size.width && size.height ? { content: row.content, ...size } : null };
}
