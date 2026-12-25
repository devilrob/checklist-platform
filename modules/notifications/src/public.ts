/** The page anyone with the link can read. It shows what was meant to be public and nothing else. */
import { Controller, Get, HttpException, Inject, NotFoundException, Param, Req, Res } from '@nestjs/common';
import { isModuleEnabled } from '@platform/core';
import { DB, type PlatformRequest, Public } from '@platform/core/nest';
import type { Db } from '@platform/db';
import { and, asc, eq, ne } from 'drizzle-orm';
import { manifest } from './manifest.js';
import { isLive, PUBLIC_FIELDS, type PublicIncident } from './model.js';
import { incidents, updates } from './schema.js';
import { organizationName, zoneOf } from './store.js';

interface Reply {
  header(name: string, value: string): Reply;
}

const WINDOW_MS = 60_000;
/** Links that do not exist: sixty a minute is too few to guess one. */
const MAX_MISSES = 60;
/** Good links: a whole office can share one address, and its pages refresh themselves twice a minute. */
const MAX_READS = 3000;
const misses = new Map<string, number[]>();
const reads = new Map<string, number[]>();

function over(hits: Map<string, number[]>, address: string, max: number, now = Date.now()): boolean {
  const recent = (hits.get(address) ?? []).filter((at) => now - at < WINDOW_MS);
  recent.push(now);
  hits.set(address, recent);
  if (hits.size > 5000) for (const [key, times] of hits) if (!times.some((at) => now - at < WINDOW_MS)) hits.delete(key);
  return recent.length > max;
}

@Controller('api/notifications/public')
export class PublicController {
  constructor(@Inject(DB) private readonly db: Db) {}

  @Get(':token')
  @Public()
  async read(@Param('token') token: string, @Req() request: PlatformRequest, @Res({ passthrough: true }) reply: Reply): Promise<PublicIncident> {
    reply.header('Cache-Control', 'no-store').header('X-Robots-Tag', 'noindex');
    const tooMany = () => new HttpException({ error: 'too_many_requests' }, 429);
    if (over(reads, request.ip, MAX_READS)) throw tooMany();
    // The same answer for a link that never existed, one that was revoked and a module that is off.
    const missing = () => (over(misses, request.ip, MAX_MISSES) ? tooMany() : new NotFoundException({ error: 'not_found' }));
    if (!/^[0-9a-f]{48}$/.test(token)) throw missing();
    const [incident] = await this.db.select().from(incidents).where(eq(incidents.publicToken, token));
    if (!incident || incident.linkRevokedAt || incident.archivedAt || !isLive(incident.type)) throw missing();
    if (!(await isModuleEnabled(this.db, incident.orgId, manifest.id))) throw missing();
    const timeline = await this.db.select().from(updates)
      .where(and(eq(updates.incidentId, incident.id), eq(updates.visibility, 'public'), ne(updates.kind, 'initial'))).orderBy(asc(updates.createdAt));
    return {
      organization: await organizationName(this.db, incident.orgId),
      zone: await zoneOf(this.db, incident.orgId),
      number: incident.number,
      type: incident.type,
      status: incident.status,
      title: incident.fields.services ?? incident.number,
      fields: Object.fromEntries(PUBLIC_FIELDS.flatMap((key) => (incident.fields[key] ? [[key, incident.fields[key]!]] : []))),
      updates: timeline.map((entry) => ({ text: entry.text, at: entry.createdAt.toISOString(), status: entry.kind === 'status' ? entry.status : null })).reverse(),
      updatedAt: incident.updatedAt.toISOString(),
    };
  }
}
