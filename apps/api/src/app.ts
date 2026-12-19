import 'reflect-metadata';
import fastifyCookie from '@fastify/cookie';
import fastifyHelmet from '@fastify/helmet';
import fastifyMultipart from '@fastify/multipart';
import fastifyStatic from '@fastify/static';
import { type DynamicModule, Module } from '@nestjs/common';
import { APP_GUARD, NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { type Config, createLogger, describeOrigin, requestTrail, runWithOrigin, SecretStore } from '@platform/core';
import { DB, ENVIRONMENT, EVIDENCE, JOBS, SECRETS } from '@platform/core/nest';
import { connect, runMigrations } from '@platform/db';
import { startJobs } from '@platform/jobs';
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { canonicalAddress, policyFor, RateLimiter } from './rate-limits.js';
import { BACKUPS, CONFIG, DIRECTORY_LOGIN } from './context.js';
import { backup } from '@platform/ops';
import { join } from 'node:path';
import { AuditController } from './controllers/audit.js';
import { AuthController } from './controllers/auth.js';
import { HealthController } from './controllers/health.js';
import { SettingsController } from './controllers/settings.js';
import { SetupController } from './controllers/setup.js';
import { SystemController } from './controllers/system.js';
import { GroupsController } from './controllers/groups.js';
import { SessionsController } from './controllers/sessions.js';
import { ModuleHealthController } from './controllers/module-health.js';
import { UpdateHistoryController } from './controllers/update-history.js';
import { BrandingController } from './controllers/branding.js';
import { AlertsController } from './controllers/alerts.js';
import { MaintenanceController } from './controllers/maintenance.js';
import { DirectorySettingsController } from './controllers/directory-settings.js';
import { type DirectoryLogin, LdapDirectoryLogin } from './directory-login.js';
import { SecurityController, TwoFactorController } from './controllers/two-factor.js';
import { UsersController } from './controllers/users.js';
import { ErrorFilter } from './errors.js';
import { AccessGuard } from './guard.js';
import { ensureAllGroups } from './groups.js';
import { environmentSources, evidenceSources, migrationSets, nestModules } from './modules.js';
import { ensureSetupCode } from './setup-code.js';

@Module({})
class ContextModule {
  static with(values: { provide: symbol; useValue: unknown }[]): DynamicModule {
    return { module: ContextModule, global: true, providers: values, exports: values.map((value) => value.provide) };
  }
}

@Module({})
class AppModule {
  static with(context: DynamicModule): DynamicModule {
    return {
      module: AppModule,
      imports: [context, ...nestModules],
      controllers: [HealthController, SetupController, AuthController, UsersController, GroupsController, TwoFactorController, SecurityController, DirectorySettingsController, MaintenanceController, AlertsController, BrandingController, UpdateHistoryController, ModuleHealthController, SessionsController, SettingsController, AuditController, SystemController],
      providers: [{ provide: APP_GUARD, useClass: AccessGuard }],
    };
  }
}

export type BackupMaker = (label: string) => Promise<string>;

export async function createApp(config: Config, options: { directoryLogin?: DirectoryLogin; backups?: BackupMaker } = {}) {
  const logger = createLogger(config.LOG_LEVEL);
  await runMigrations(config.DATABASE_URL, migrationSets);
  const database = connect(config.DATABASE_URL);
  await ensureAllGroups(database.db);
  const jobs = await startJobs(config.DATABASE_URL, (error) => logger.error({ err: error }, 'job queue error'));
  const setupFile = await ensureSetupCode(database.db, config.DATA_DIR);
  if (setupFile) logger.info({ file: setupFile }, 'first run: the setup code is in this file');

  const context = ContextModule.with([
    { provide: CONFIG, useValue: config },
    { provide: DB, useValue: database.db },
    { provide: JOBS, useValue: jobs },
    { provide: EVIDENCE, useValue: evidenceSources },
    { provide: ENVIRONMENT, useValue: environmentSources },
    {
      provide: BACKUPS,
      useValue: options.backups ?? ((label: string) => {
        if (!config.PG_BIN) throw new Error('PG_BIN is not set');
        return backup({ url: config.DATABASE_URL, binDirectory: config.PG_BIN }, join(config.DATA_DIR, 'backups'), label);
      }),
    },
    { provide: DIRECTORY_LOGIN, useValue: options.directoryLogin ?? new LdapDirectoryLogin() },
    { provide: SECRETS, useValue: new SecretStore(database.db, config.APP_MASTER_KEY, config.APP_MASTER_KEY_PREVIOUS) },
  ]);
  const https = config.TLS_PFX_PATH ? { pfx: readFileSync(config.TLS_PFX_PATH), passphrase: config.TLS_PFX_PASSPHRASE } : null;
  const adapter = new FastifyAdapter({
    trustProxy: config.TRUST_PROXY,
    genReqId: () => randomUUID(),
    bodyLimit: 1024 * 1024,
    ...(https && { https }),
  });
  const app = await NestFactory.create<NestFastifyApplication>(AppModule.with(context), adapter, { logger: false, abortOnError: false });
  app.useGlobalFilters(new ErrorFilter(logger));

  const server = app.getHttpAdapter().getInstance();
  // Who is asking travels with the request, so the audit trail and the list of sessions can say it without keeping the address.
  server.addHook('onRequest', (request, _reply, done) => {
    runWithOrigin(describeOrigin(config.APP_MASTER_KEY, request.ip, request.headers['user-agent']), done);
  });
  server.addHook('onRequest', async (request, reply) => {
    void reply.header('x-request-id', request.id);
  });
  if (config.RATE_LIMITS === 'on') {
    const limiter = new RateLimiter();
    server.addHook('onRequest', async (request, reply) => {
      const policy = policyFor(request.method, request.url, request.headers['content-type']);
      const wait = policy ? limiter.hit(policy, canonicalAddress(request.ip)) : 0;
      if (!policy || wait === 0) return;
      logger.warn({ requestId: request.id, policy, path: request.url.split('?')[0] }, 'rate limit hit');
      void reply.header('retry-after', String(wait)).status(429).send({ error: 'rate_limited', policy, requestId: request.id });
    });
  }
  server.addHook('onResponse', async (request, reply) => {
    // The path only: query strings can carry what people searched for.
    logger.info({ requestId: request.id, method: request.method, path: request.url.split('?')[0], status: reply.statusCode }, 'request');
    requestTrail.record({ requestId: request.id, method: request.method, path: request.url, status: reply.statusCode, milliseconds: reply.elapsedTime });
  });
  await app.register(fastifyCookie);
  // One file per request; every other body stays under the limit above.
  await app.register(fastifyMultipart, { limits: { files: 1, fields: 0, fileSize: 25 * 1024 * 1024 } });
  await app.register(fastifyHelmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        // On a plain HTTP test host it would break the page.
        upgradeInsecureRequests: null,
      },
    },
  });

  const web = fileURLToPath(new URL('../../web/dist', import.meta.url));
  if (existsSync(web)) {
    await app.register(fastifyStatic, { root: web, wildcard: false });
    server.get('/*', async (request, reply) => {
      if (request.url.startsWith('/api/')) return reply.status(404).send({ error: 'not_found' });
      // A status link must never be found through a search engine.
      if (request.url.startsWith('/status/')) void reply.header('X-Robots-Tag', 'noindex');
      return reply.sendFile('index.html');
    });
  }

  await app.init();
  await server.ready();
  return {
    app,
    logger,
    async close() {
      await app.close();
      await jobs.stop();
      await database.close();
    },
  };
}
