import { BadRequestException, Body, Controller, Get, HttpCode, HttpException, Inject, Post, Put } from '@nestjs/common';
import { directoryLinksSchema, directoryLoginSchema, directorySearchSchema, directoryTestSchema } from '@platform/contracts';
import { audit, type SecretStore, writeSetting } from '@platform/core';
import { type CurrentSession, DB, Permission, RequestId, SECRETS, Session, Validate } from '@platform/core/nest';
import { type Db, directoryLinks, groups, users } from '@platform/db';
import { and, eq, sql } from 'drizzle-orm';
import { X509Certificate } from 'node:crypto';
import type { z } from 'zod';
import { DIRECTORY_LOGIN } from '../context.js';
import { type DirectoryLogin, type DirectoryLoginConfig, DirectoryLoginError } from '../directory-login.js';
import { bindSecretName, DIRECTORY_KEY, directoryConfig, directoryGroups } from '../directory-sign-in.js';

const PEM_BLOCK = /-----BEGIN CERTIFICATE-----[A-Za-z0-9+/=\r\n ]+-----END CERTIFICATE-----/g;

/** The same certificates with lines of 64 characters, however they were pasted. */
export const tidyCertificates = (pem: string | null): string | null =>
  pem && pem.replace(PEM_BLOCK, (block) => `-----BEGIN CERTIFICATE-----\n${block.replace(/-----[A-Z ]+-----|\s/g, '').replace(/.{1,64}/g, '$&\n')}-----END CERTIFICATE-----`).trim();

/** Only certificates in PEM blocks, each one readable: checked when it is saved, not when a connection fails later. */
export function validCertificates(pem: string | null): boolean {
  if (!pem) return true;
  const blocks = pem.match(PEM_BLOCK) ?? [];
  if (blocks.length === 0 || pem.replace(PEM_BLOCK, '').trim() !== '') return false;
  try {
    for (const block of blocks) new X509Certificate(block);
    return true;
  } catch {
    return false;
  }
}

/** How people of this organization sign in with the company directory (LDAPS or StartTLS; plain only if chosen on purpose). */
@Controller('api/directory-login')
export class DirectorySettingsController {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(SECRETS) private readonly secrets: SecretStore,
    @Inject(DIRECTORY_LOGIN) private readonly directory: DirectoryLogin,
  ) {}

  @Get()
  @Permission('settings.manage')
  async read(@Session() session: CurrentSession) {
    return { ...(await directoryConfig(this.db, session.orgId)), bindPasswordSet: (await this.secrets.get(session.orgId, bindSecretName)) !== null };
  }

  @Put()
  @Permission('settings.manage')
  async write(@Body(new Validate(directoryLoginSchema)) input: z.infer<typeof directoryLoginSchema>, @Session() session: CurrentSession, @RequestId() requestId: string) {
    // One line of a certificate is how a form field without lines sends it; the lines mean nothing to the reader of the file.
    const { bindPassword, ...given } = input;
    const config = { ...given, caCertificate: tidyCertificates(given.caCertificate) };
    if (!validCertificates(config.caCertificate)) throw new HttpException({ error: 'invalid_certificate' }, 400);
    const stored = (await this.secrets.get(session.orgId, bindSecretName)) !== null;
    if (config.enabled && !stored && !bindPassword) throw new HttpException({ error: 'password_required' }, 400);
    await this.db.transaction(async (tx) => {
      if (bindPassword) await this.secrets.set(session.orgId, bindSecretName, bindPassword, tx);
      await writeSetting(tx, session.orgId, DIRECTORY_KEY, config);
    });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'directory-login.updated', detail: { enabled: config.enabled, security: config.security }, requestId });
    return { ...config, bindPasswordSet: stored || Boolean(bindPassword) };
  }

  /** Which directory groups can sign in, and what each one gives here. */
  @Get('groups')
  @Permission('groups.manage')
  async links(@Session() session: CurrentSession) {
    return (await directoryGroups(this.db, session.orgId)).map((link) => ({ dn: link.dn, groupId: link.id }));
  }

  @Put('groups')
  @Permission('groups.manage')
  async saveLinks(@Body(new Validate(directoryLinksSchema)) input: z.infer<typeof directoryLinksSchema>, @Session() session: CurrentSession, @RequestId() requestId: string) {
    await this.db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`platform.groups.${session.orgId}`}))`);
      const own = (await tx.select({ id: groups.id }).from(groups).where(eq(groups.orgId, session.orgId))).map((group) => group.id);
      if (input.links.some((link) => !own.includes(link.groupId))) throw new BadRequestException({ error: 'not_found' });
      const links = [...new Map(input.links.map((link) => [`${link.groupId} ${link.dn.toLowerCase()}`, link])).values()];
      await tx.delete(directoryLinks).where(eq(directoryLinks.orgId, session.orgId));
      if (links.length) await tx.insert(directoryLinks).values(links.map((link) => ({ ...link, orgId: session.orgId })));
      for (const id of own) await tx.update(groups).set({ directoryGroup: links.find((link) => link.groupId === id)?.dn ?? null }).where(eq(groups.id, id));
      await audit(tx, { orgId: session.orgId, actor: session.email, action: 'directory-login.groups', detail: { links: links.map((link) => link.dn) }, requestId });
    });
    return { ok: true };
  }

  /** Finds groups of the directory by name, so that nobody has to write an address. It asks another server, so it is a POST. */
  @Post('groups/search')
  @HttpCode(200)
  @Permission('groups.manage')
  async searchGroups(@Body(new Validate(directorySearchSchema)) input: z.infer<typeof directorySearchSchema>, @Session() session: CurrentSession) {
    return this.asked(async (config, secret) => ({ groups: await this.directory.searchGroups(config, secret, input.text) }), session.orgId);
  }

  /**
   * Tries the saved settings and, given a person, says whether they would get in and with what: everything but their password.
   * Reports which kind of problem it was, not the server's own words.
   */
  @Post('test')
  @HttpCode(200)
  @Permission('settings.manage')
  async test(@Body(new Validate(directoryTestSchema)) input: z.infer<typeof directoryTestSchema>, @Session() session: CurrentSession) {
    const links = await directoryGroups(this.db, session.orgId);
    return this.asked(async (config, secret) => {
      const { baseDn, person, missing } = await this.directory.test(config, secret, input.username ?? '', [...new Set(links.map((link) => link.dn))]);
      if (!person) return { baseDn, links: links.length, person, missing };
      const [local] = await this.db.select({ id: users.id }).from(users).where(and(eq(sql`lower(${users.email})`, person.email), eq(users.directory, false)));
      const given = links.filter((link) => person.matched.some((dn) => dn.toLowerCase() === link.dn.toLowerCase())).map((link) => link.name);
      return { baseDn, links: links.length, person: { displayName: person.displayName, email: person.email, groups: [...new Set(given)], local: Boolean(local) }, missing };
    }, session.orgId);
  }

  private async asked<T extends object>(work: (config: DirectoryLoginConfig, secret: string) => Promise<T>, orgId: string): Promise<({ ok: true } & T) | { ok: false; reason: string }> {
    const config = await directoryConfig(this.db, orgId);
    if (!config.controller) return { ok: false, reason: 'not_configured' };
    try {
      return { ok: true, ...(await work(config, (await this.secrets.get(orgId, bindSecretName)) ?? '')) };
    } catch (error) {
      if (error instanceof DirectoryLoginError) return { ok: false, reason: error.code };
      throw error;
    }
  }
}
