import { BadRequestException, Controller, Delete, Get, HttpCode, Inject, PayloadTooLargeException, Put, Req, Res } from '@nestjs/common';
import { audit } from '@platform/core';
import { type CurrentSession, DB, Permission, Public, RequestId, Session } from '@platform/core/nest';
import { type Db, organizations } from '@platform/db';
import { asc, eq } from 'drizzle-orm';
import type { FastifyReply } from 'fastify';
import { directoryOrganizations } from '../directory-sign-in.js';
import { version } from '../version.js';

const MAX_LOGO_BYTES = 512 * 1024;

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

/** The name and logo shown before anyone signs in, and the version shown in the footer. */
@Controller('api/branding')
export class BrandingController {
  constructor(@Inject(DB) private readonly db: Db) {}

  /** The installation's company: with several, the oldest one. */
  private first() {
    return this.db.select().from(organizations).orderBy(asc(organizations.createdAt)).limit(1).then(([row]) => row);
  }

  @Get()
  @Public()
  async branding() {
    const org = await this.first();
    return {
      name: org?.name ?? '',
      hasLogo: Boolean(org?.logoType),
      logoVersion: org?.logoUpdatedAt?.getTime() ?? 0,
      directory: (await directoryOrganizations(this.db)).length > 0,
      version,
    };
  }

  @Get('logo')
  @Public()
  async logo(@Res({ passthrough: true }) reply: FastifyReply) {
    const org = await this.first();
    if (!org?.logo || !org.logoType) {
      void reply.status(404);
      return { error: 'not_found' };
    }
    void reply.header('content-type', org.logoType).header('cache-control', 'public, max-age=3600').header('content-security-policy', "default-src 'none'; sandbox");
    return reply.send(org.logo);
  }

  @Put('logo')
  @Permission('settings.manage')
  async setLogo(@Req() request: UploadRequest, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const part = await request.file();
    if (!part) throw new BadRequestException({ error: 'file_required' });
    const content = await part.toBuffer();
    if (content.length > MAX_LOGO_BYTES) throw new PayloadTooLargeException({ error: 'file_too_large' });
    const type = imageType(content);
    if (!type) throw new BadRequestException({ error: 'logo_type' });
    await this.db.update(organizations).set({ logo: content, logoType: type, logoUpdatedAt: new Date() }).where(eq(organizations.id, session.orgId));
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'settings.logo.saved', detail: { bytes: content.length, type }, requestId });
    return { ok: true };
  }

  @Delete('logo')
  @HttpCode(200)
  @Permission('settings.manage')
  async removeLogo(@Session() session: CurrentSession, @RequestId() requestId: string) {
    await this.db.update(organizations).set({ logo: null, logoType: null, logoUpdatedAt: new Date() }).where(eq(organizations.id, session.orgId));
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'settings.logo.removed', requestId });
    return { ok: true };
  }
}
