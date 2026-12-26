import { BadRequestException, Controller, Delete, Get, HttpCode, Inject, Param, ParseEnumPipe, PayloadTooLargeException, Put, Req, Res } from '@nestjs/common';
import { audit } from '@platform/core';
import { Authenticated, type CurrentSession, DB, Permission, Public, RequestId, Session } from '@platform/core/nest';
import { type Db, type ImageKind, organizationImages, organizations } from '@platform/db';
import { and, asc, eq, type SQL } from 'drizzle-orm';
import type { FastifyReply } from 'fastify';
import { directoryOrganizations } from '../directory-sign-in.js';
import { version } from '../version.js';

const MAX_IMAGE_BYTES = 512 * 1024;
const KIND = new ParseEnumPipe({ logo: 'logo', logoDark: 'logoDark', icon: 'icon' });

interface UploadRequest {
  file(): Promise<{ toBuffer(): Promise<Buffer> } | undefined>;
}

/** What the file really is, from its first bytes: the name and the type the browser sent are not trusted. */
export function imageType(content: Buffer): 'image/png' | 'image/jpeg' | 'image/webp' | null {
  if (content.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (content.length > 3 && content[0] === 0xff && content[1] === 0xd8 && content[2] === 0xff) return 'image/jpeg';
  if (content.length > 12 && content.subarray(0, 4).toString('latin1') === 'RIFF' && content.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  return null;
}

/** The name and pictures shown before anyone signs in, and the version shown in the footer. */
@Controller('api/branding')
export class BrandingController {
  constructor(@Inject(DB) private readonly db: Db) {}

  /** The company asked for or, before anyone signs in, that of the installation: with several, the oldest one. */
  private company(where?: SQL) {
    return this.db.select({ id: organizations.id, name: organizations.name, locale: organizations.locale }).from(organizations).where(where).orderBy(asc(organizations.createdAt)).limit(1).then(([row]) => row);
  }

  @Get()
  @Public()
  branding() {
    return this.describe('/api/branding/images');
  }

  /** That of the person who is signed in, which with several companies is not always the installation's. */
  @Get('own')
  @Authenticated()
  own(@Session() session: CurrentSession) {
    return this.describe('/api/branding/own/images', eq(organizations.id, session.orgId));
  }

  /** `path` is where its pictures are. */
  private async describe(path: string, where?: SQL) {
    const org = await this.company(where);
    const pictures = org ? await this.db.select({ kind: organizationImages.kind, at: organizationImages.updatedAt }).from(organizationImages).where(eq(organizationImages.orgId, org.id)) : [];
    // When each one was set, which its address carries so that a new one is seen at once; 0 when there is none.
    const since = (kind: ImageKind) => pictures.find((picture) => picture.kind === kind)?.at.getTime() ?? 0;
    return {
      path,
      name: org?.name ?? '',
      locale: org?.locale ?? 'en',
      images: { logo: since('logo'), logoDark: since('logoDark'), icon: since('icon') },
      directory: (await directoryOrganizations(this.db)).length > 0,
      version,
    };
  }

  @Get('images/:kind')
  @Public()
  async image(@Param('kind', KIND) kind: ImageKind, @Res({ passthrough: true }) reply: FastifyReply) {
    const org = await this.company();
    return this.send(org?.id, kind, 'public', reply);
  }

  @Get('own/images/:kind')
  @Authenticated()
  ownImage(@Param('kind', KIND) kind: ImageKind, @Session() session: CurrentSession, @Res({ passthrough: true }) reply: FastifyReply) {
    return this.send(session.orgId, kind, 'private', reply);
  }

  private async send(orgId: string | undefined, kind: ImageKind, kept: 'public' | 'private', reply: FastifyReply) {
    const [picture] = orgId ? await this.db.select().from(organizationImages).where(and(eq(organizationImages.orgId, orgId), eq(organizationImages.kind, kind))) : [];
    if (!picture) {
      void reply.status(404);
      return { error: 'not_found' };
    }
    void reply.header('content-type', picture.type).header('cache-control', `${kept}, max-age=3600`).header('content-security-policy', "default-src 'none'; sandbox");
    return reply.send(picture.content);
  }

  @Put('images/:kind')
  @Permission('settings.manage')
  async setImage(@Param('kind', KIND) kind: ImageKind, @Req() request: UploadRequest, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const part = await request.file();
    if (!part) throw new BadRequestException({ error: 'file_required' });
    const content = await part.toBuffer();
    if (content.length > MAX_IMAGE_BYTES) throw new PayloadTooLargeException({ error: 'file_too_large' });
    const type = imageType(content);
    if (!type) throw new BadRequestException({ error: 'logo_type' });
    const values = { content, type, updatedAt: new Date() };
    await this.db.insert(organizationImages).values({ orgId: session.orgId, kind, ...values }).onConflictDoUpdate({ target: [organizationImages.orgId, organizationImages.kind], set: values });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'settings.logo.saved', target: kind, detail: { bytes: content.length, type }, requestId });
    return { ok: true };
  }

  @Delete('images/:kind')
  @HttpCode(200)
  @Permission('settings.manage')
  async removeImage(@Param('kind', KIND) kind: ImageKind, @Session() session: CurrentSession, @RequestId() requestId: string) {
    await this.db.delete(organizationImages).where(and(eq(organizationImages.orgId, session.orgId), eq(organizationImages.kind, kind)));
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'settings.logo.removed', target: kind, requestId });
    return { ok: true };
  }
}
