# Function ledger: PL

Process: docs/process/PORTING.md. Verify with `node tools/ledger.mjs check <this file>`.

## Files

| File | Lines | Read ranges | State |
|---|---|---|---|
| server.js | 1182 | 1-400,401-800,801-1182 | read |
| core/adDirectoryProvider.js | 108 | | unread |
| core/adSecondFactor.js | 32 | | unread |
| core/alertEngine.js | 224 | | unread |
| core/alertStore.js | 146 | | unread |
| core/appBackup.js | 201 | | unread |
| core/auditLog.js | 138 | | unread |
| core/auth.js | 125 | | unread |
| core/authThrottle.js | 53 | | unread |
| core/csrfAdapter.js | 104 | | unread |
| core/csrfStrategy.js | 54 | | unread |
| core/dbStrategy.js | 117 | | unread |
| core/dependencyGraph.js | 51 | | unread |
| core/eventBus.js | 110 | | unread |
| core/healthChecks.js | 82 | | unread |
| core/mailProvider.js | 107 | | unread |
| core/metrics.js | 187 | | unread |
| core/metricsHistory.js | 95 | | unread |
| core/moduleFlags.js | 264 | | unread |
| core/moduleRegistry.js | 244 | | unread |
| core/moduleSettings.js | 49 | | unread |
| core/operationsSchedule.js | 188 | | unread |
| core/rateLimits.js | 61 | | unread |
| core/retentionManager.js | 150 | | unread |
| core/serviceControl.js | 12 | | unread |
| core/sessionStore.js | 217 | | unread |
| core/sessionUserGuard.js | 43 | | unread |
| core/smtp.js | 71 | | unread |
| core/sqliteAdapter.js | 90 | | unread |
| core/trustProxy.js | 41 | | unread |
| core/updateCenter/downloader.js | 58 | | unread |
| core/updateCenter/installer.js | 588 | | unread |
| core/updateCenter/manifestClient.js | 127 | | unread |
| core/updateCenter/safety.js | 111 | | unread |
| core/updateCenter/scheduledTaskLauncher.js | 353 | | unread |
| core/updateCenter/signature.js | 43 | | unread |
| core/updateCenter/store.js | 484 | | unread |
| core/updateCenter/version.js | 128 | | unread |
| routes/auth.js | 542 | | unread |
| routes/admin.js | 689 | | unread |
| routes/adminUpdates.js | 251 | | unread |
| routes/config.js | 31 | | unread |
| utils/logger.js | 184 | | unread |
| utils/crypto.js | 42 | | unread |
| utils/password.js | 35 | | unread |
| utils/totpSecret.js | 21 | | unread |
| utils/sealedValue.js | 15 | | unread |
| utils/db.js | 78 | | unread |
| utils/dataUtil.js | 123 | | unread |
| utils/validators.js | 76 | | unread |
| utils/clientIp.js | 32 | | unread |
| utils/idleMinutes.js | 15 | | unread |
| utils/auth.js | 102 | | unread |
| utils/mailUtil.js | 153 | | unread |
| utils/emailAttachmentPolicy.js | 115 | | unread |
| utils/attachmentPolicy.js | 101 | | unread |
| server/secure-uploads.js | 67 | | unread |
| scripts/build-release-zip.js | 133 | | unread |
| scripts/generate-release-key.js | 29 | | unread |
| scripts/generate-version.js | 39 | | unread |
| scripts/recover-admin.js | 32 | | unread |
| scripts/run-node-tests.js | 50 | | unread |
| scripts/smoke_system.js | 104 | | unread |
| scripts/test-sandbox.js | 120 | | unread |
| scripts/update-release-manifests.js | 98 | | unread |
| scripts/updater/backup-data.js | 41 | | unread |
| scripts/updater/run-update.ps1 | 980 | | unread |
| tools/create-local-admin.mjs | 70 | | unread |
| tools/migrate-to-sqlite.mjs | 57 | | unread |
| tools/normalize-from-kv.mjs | 5 | | unread |
| tools/prune.mjs | 317 | | unread |
| public/app.js | 3748 | | unread |
| public/csrf.js | 116 | | unread |
| public/login.js | 97 | | unread |
| public/2fa.js | 47 | | unread |
| public/setup.js | 106 | | unread |
| public/mobile.js | 53 | | unread |
| public/ux-icons.js | 221 | | unread |
| public/shared/js/api-client.js | 53 | | unread |
| public/shared/js/busy-manager.js | 41 | | unread |
| public/shared/js/error-manager.js | 25 | | unread |
| public/shared/js/session-idle.js | 67 | | unread |
| public/shared/js/shell.js | 169 | | unread |
| public/shared/js/toast-manager.js | 42 | | unread |
| public/system-dashboard/dashboard.js | 163 | | unread |
| public/index.html | 63 | | unread |
| public/login.html | 49 | | unread |
| public/2fa.html | 71 | | unread |
| public/setup.html | 83 | | unread |
| public/system-dashboard/index.html | 81 | | unread |

## Functions

| ID | V7 (file:line) | What it does | Decision | Approved | V8 | Test | Status |
|---|---|---|---|---|---|---|---|
| PL-001 | server.js:112 | `retentionFiles`: lista los archivos que poda la retención: auditoría, historial de métricas y alertas (estas se compactan), cada uno con sus días por defecto | improve | | | | read |
| PL-002 | server.js:125 | `mustStrongSecret`: termina el proceso si SESSION_SECRET falta, tiene menos de 64 caracteres o contiene chang, secret, default o test; la misma clave cifra los secretos guardados | improve | | | | read |
| PL-003 | server.js:137 | `getConfig`: nombre del proyecto desde data/config.json (por defecto "Checklist Pro") y estrategia de acceso fija en local | improve | | | | read |
| PL-004 | server.js:145 | `getAuthUser`: usuario de la sesión o de req.user | keep | | | | read |
| PL-005 | server.js:149 | `getRequestId`: toma x-request-id si viene, si no genera un UUID (sin validar su forma) | improve | | | | read |
| PL-006 | server.js:154 | `getCorrelationId`: toma x-correlation-id, o x-request-id, o el id de la petición | keep | | | | read |
| PL-007 | server.js:159 | `getInlineScriptHashes`: recorre public/ y calcula el hash sha256 de cada script inline de los .html para la política CSP, normalizando CRLF | drop | | | | read |
| PL-008 | server.js:163 | `visit`: recorrido recursivo de carpetas dentro del cálculo de hashes de scripts inline | drop | | | | read |
| PL-009 | server.js:200 | `createInlineScriptHashProvider`: caché de hashes CSP con firma por mtime y tamaño de los .html; recalcula si cambia; ante error devuelve el último conjunto bueno | drop | | | | read |
| PL-010 | server.js:204 | `computeSignature`: firma de los .html (ruta, mtime, tamaño) para saber si hay que recalcular hashes | drop | | | | read |
| PL-011 | server.js:206 | `visit`: recorrido recursivo auxiliar de la firma | drop | | | | read |
| PL-012 | server.js:245 | `coreHealth`: estado healthy o degraded según: servidor, carpeta data y uploads con lectura y escritura, base de datos (SELECT 1) y si existe PUBLIC_BASE_URL o ALLOWED_HOSTS | improve | | | | read |
| PL-013 | server.js:269 | `getModuleApiBases`: bases de API de los módulos registrados distintas de /api | drop | | | | read |
| PL-014 | server.js:278 | `getModuleCsrfBases`: bases (ruta o API) de cada módulo para aplicarles CSRF | drop | | | | read |
| PL-015 | server.js:285 | `isModuleApiRequest`: decide si una petición es de API de módulo para saltarse el parser JSON global (los módulos traen el suyo) | drop | | | | read |
| PL-016 | server.js:307 | `logModuleFlag`: registra en el log si cada módulo está activo o no, con su variable de entorno | improve | | | | read |
| PL-017 | server.js:315 | `registerEnabledModule`: monta un módulo solo si su variable de entorno lo activa; un módulo desconocido lanza error; activar uno nuevo exige reiniciar | improve | | | | read |
| PL-018 | server.js:558 | `csrfJsonHandler`: responde el token CSRF como csrfToken y token, sin caché | keep | | | | read |
| PL-019 | server.js:564 | `requireAuthenticatedForCsrf`: 401 si no hay usuario ni sesión de alta inicial (onboarding) | keep | | | | read |
| PL-020 | server.js:571 | `GET /api/csrf`: GET /api/csrf y GET <base>/csrf de cada módulo: entregan el token a quien tenga sesión | keep | | | | read |
| PL-021 | server.js:574 | `applyCsrfForMutations`: GET, HEAD y OPTIONS pasan; el login queda exento; toda otra mutación bajo /api y bajo las rutas de módulos valida CSRF | keep | | | | read |
| PL-022 | server.js:613 | `GET /setup.html`: sirve setup.html solo con sesión de alta inicial; si no, redirige a / | keep | | | | read |
| PL-023 | server.js:645 | `disabledModuleHandler`: 403 con JSON {code MODULE_DISABLED} para API, o una página HTML "Module disabled" para el navegador | improve | | | | read |
| PL-024 | server.js:672 | `safeDecodePath`: decodifica la ruta con tolerancia a errores (solo la usa la compuerta de la página de Printer PIN) | drop | | | | read |
| PL-025 | server.js:720 | `GET /favicon.ico`: favicon desde logoWeb de data/config.json (ruta absoluta o archivo de public) o el logo de la empresa por defecto | improve | | | | read |
| PL-026 | server.js:884 | `GET /api/whoami`: modo local, nombre del proyecto, usuario de la sesión y sus grupos | improve | | | | read |
| PL-027 | server.js:893 | `GET /api/system/modules`: solo admin: lista de módulos con su salud; registra métricas de salud | improve | | | | read |
| PL-028 | server.js:908 | `GET /api/system/metrics`: solo admin: instantánea de métricas, sin caché | keep | | | | read |
| PL-029 | server.js:916 | `GET /api/system/db-inventory`: solo admin: inventario de bases SQLite y de archivos JSON que persisten datos | drop | | | | read |
| PL-030 | server.js:925 | `GET /api/system/csrf-strategy`: solo admin: estrategia CSRF activa y su adaptador | drop | | | | read |
| PL-031 | server.js:930 | `GET /api/system/audit-log`: solo admin: consulta la auditoría con límite, acción, módulo, resultado y desde; audita su propio acceso | improve | | | | read |
| PL-032 | server.js:951 | `GET /api/system/alerts`: solo admin: lista alertas y resumen | improve | | | | read |
| PL-033 | server.js:956 | `POST /api/system/alerts/:id/ack`: solo admin: reconoce una alerta (actor de la sesión), 404 si no existe, audita | keep | | | | read |
| PL-034 | server.js:964 | `POST /api/system/alerts/:id/resolve`: solo admin: resuelve una alerta, 404 si no existe, audita | keep | | | | read |
| PL-035 | server.js:972 | `GET /api/system/metrics/history`: solo admin: historial de métricas con límite, desde y modo compacto | improve | | | | read |
| PL-036 | server.js:985 | `GET /api/system/retention/status`: solo admin: estado de la retención de los archivos | improve | | | | read |
| PL-037 | server.js:990 | `POST /api/system/retention/run`: solo admin: ejecuta la retención; por defecto en simulación (dryRun salvo false explícito); audita los bytes liberados | improve | | | | read |
| PL-038 | server.js:997 | `GET /api/system/dependency-graph`: solo admin: grafo de dependencias entre módulos y banderas de riesgo (módulos sin cobertura de salud) | drop | | | | read |
| PL-039 | server.js:1002 | `GET /api/system/overview`: solo admin: panel de estado con app, módulos, alertas, métricas, errores recientes, auditoría reciente, bases, riesgo de dependencias, operaciones (retención, CSRF, plan de nodemailer 8, plan de migración SQLite) y versiones | improve | | | | read |
| PL-040 | server.js:1073 | `GET /health`: 200 ok o 503 degraded con el detalle de comprobaciones; público | keep | | | | read |
| PL-041 | server.js:1079 | `GET /healthz`: ok y estado del heartbeat del antiguo Ping Manager; público | improve | | | | read |
| PL-042 | server.js:1083 | `GET /readyz`: salud de cada módulo (503 si alguno está unhealthy); evalúa alertas; público | keep | | | | read |
| PL-043 | server.js:1120 | `sealTwoFactorSecrets`: a la hora de arrancar cifra los secretos TOTP guardados en claro (espera 1 h para que un rollback automático aún los lea); registra la cantidad | drop | | | | read |
| PL-044 | core/adDirectoryProvider.js:15 | `resolveAdSecurity` | | | | | unread |
| PL-045 | core/adDirectoryProvider.js:20 | `connectionFor` | | | | | unread |
| PL-046 | core/adDirectoryProvider.js:40 | `openAdClient` | | | | | unread |
| PL-047 | core/adDirectoryProvider.js:52 | `loadGlobalAdConfig` | | | | | unread |
| PL-048 | core/adDirectoryProvider.js:65 | `assertConfigured` | | | | | unread |
| PL-049 | core/adDirectoryProvider.js:73 | `withClient` | | | | | unread |
| PL-050 | core/adDirectoryProvider.js:87 | `testConnection` | | | | | unread |
| PL-051 | core/adDirectoryProvider.js:91 | `fetchEnabledComputers` | | | | | unread |
| PL-052 | core/adSecondFactor.js:11 | `key` | | | | | unread |
| PL-053 | core/adSecondFactor.js:13 | `get` | | | | | unread |
| PL-054 | core/adSecondFactor.js:18 | `set` | | | | | unread |
| PL-055 | core/adSecondFactor.js:24 | `remove` | | | | | unread |
| PL-056 | core/adSecondFactor.js:28 | `list` | | | | | unread |
| PL-057 | core/alertEngine.js:9 | `nowIso` | | | | | unread |
| PL-058 | core/alertEngine.js:13 | `normalizeSeverity` | | | | | unread |
| PL-059 | core/alertEngine.js:17 | `raiseAlert` | | | | | unread |
| PL-060 | core/alertEngine.js:58 | `findById` | | | | | unread |
| PL-061 | core/alertEngine.js:62 | `ackAlert` | | | | | unread |
| PL-062 | core/alertEngine.js:71 | `resolveAlert` | | | | | unread |
| PL-063 | core/alertEngine.js:82 | `markNotified` | | | | | unread |
| PL-064 | core/alertEngine.js:90 | `listAlerts` | | | | | unread |
| PL-065 | core/alertEngine.js:96 | `getSummary` | | | | | unread |
| PL-066 | core/alertEngine.js:106 | `evaluate` | | | | | unread |
| PL-067 | core/alertEngine.js:197 | `resetForTests` | | | | | unread |
| PL-068 | core/alertEngine.js:201 | `loadFromStore` | | | | | unread |
| PL-069 | core/alertEngine.js:209 | `persistenceStatus` | | | | | unread |
| PL-070 | core/alertStore.js:12 | `ensureDir` | | | | | unread |
| PL-071 | core/alertStore.js:16 | `safeAlert` | | | | | unread |
| PL-072 | core/alertStore.js:38 | `append` | | | | | unread |
| PL-073 | core/alertStore.js:57 | `saveCreated` | | | | | unread |
| PL-074 | core/alertStore.js:61 | `saveUpdated` | | | | | unread |
| PL-075 | core/alertStore.js:65 | `saveAcknowledged` | | | | | unread |
| PL-076 | core/alertStore.js:69 | `saveResolved` | | | | | unread |
| PL-077 | core/alertStore.js:73 | `loadCurrent` | | | | | unread |
| PL-078 | core/alertStore.js:95 | `compact` | | | | | unread |
| PL-079 | core/alertStore.js:118 | `status` | | | | | unread |
| PL-080 | core/alertStore.js:131 | `setStorePathForTests` | | | | | unread |
| PL-081 | core/appBackup.js:17 | `getBackupSources` | | | | | unread |
| PL-082 | core/appBackup.js:18 | `at` | | | | | unread |
| PL-083 | core/appBackup.js:19 | `override` | | | | | unread |
| PL-084 | core/appBackup.js:47 | `copyDatabase` | | | | | unread |
| PL-085 | core/appBackup.js:56 | `assertDatabaseIntact` | | | | | unread |
| PL-086 | core/appBackup.js:66 | `zipDirectory` | | | | | unread |
| PL-087 | core/appBackup.js:82 | `createBackup` | | | | | unread |
| PL-088 | core/appBackup.js:87 | `collect` | | | | | unread |
| PL-089 | core/appBackup.js:104 | `copyAndCheck` | | | | | unread |
| PL-090 | core/appBackup.js:136 | `replaceDirectory` | | | | | unread |
| PL-091 | core/appBackup.js:158 | `restoreBackup` | | | | | unread |
| PL-092 | core/appBackup.js:164 | `apply` | | | | | unread |
| PL-093 | core/auditLog.js:15 | `ensureDir` | | | | | unread |
| PL-094 | core/auditLog.js:19 | `safeActor` | | | | | unread |
| PL-095 | core/auditLog.js:29 | `safeIp` | | | | | unread |
| PL-096 | core/auditLog.js:38 | `record` | | | | | unread |
| PL-097 | core/auditLog.js:58 | `parseLine` | | | | | unread |
| PL-098 | core/auditLog.js:67 | `logFiles` | | | | | unread |
| PL-099 | core/auditLog.js:77 | `linesFromEnd` | | | | | unread |
| PL-100 | core/auditLog.js:102 | `query` | | | | | unread |
| PL-101 | core/auditLog.js:121 | `setLogPathForTests` | | | | | unread |
| PL-102 | core/auditLog.js:125 | `status` | | | | | unread |
| PL-103 | core/auth.js:7 | `wantsJson` | | | | | unread |
| PL-104 | core/auth.js:11 | `getNormalizedUser` | | | | | unread |
| PL-105 | core/auth.js:21 | `requireAuth` | | | | | unread |
| PL-106 | core/auth.js:31 | `requireRole` | | | | | unread |
| PL-107 | core/auth.js:53 | `allowRoles` | | | | | unread |
| PL-108 | core/auth.js:57 | `requireAdmin` | | | | | unread |
| PL-109 | core/auth.js:80 | `isSuperAdminUser` | | | | | unread |
| PL-110 | core/auth.js:93 | `requireSuperAdmin` | | | | | unread |
| PL-111 | core/auth.js:106 | `allowPublicRoute` | | | | | unread |
| PL-112 | core/authThrottle.js:18 | `keys` | | | | | unread |
| PL-113 | core/authThrottle.js:23 | `check` | | | | | unread |
| PL-114 | core/authThrottle.js:34 | `fail` | | | | | unread |
| PL-115 | core/authThrottle.js:44 | `succeed` | | | | | unread |
| PL-116 | core/authThrottle.js:49 | `reset` | | | | | unread |
| PL-117 | core/csrfAdapter.js:8 | `getMode` | | | | | unread |
| PL-118 | core/csrfAdapter.js:12 | `ensureSessionSecret` | | | | | unread |
| PL-119 | core/csrfAdapter.js:24 | `createSessionToken` | | | | | unread |
| PL-120 | core/csrfAdapter.js:28 | `verifySessionToken` | | | | | unread |
| PL-121 | core/csrfAdapter.js:35 | `getSubmittedToken` | | | | | unread |
| PL-122 | core/csrfAdapter.js:39 | `installToken` | | | | | unread |
| PL-123 | core/csrfAdapter.js:43 | `tokenMiddleware` | | | | | unread |
| PL-124 | core/csrfAdapter.js:54 | `mutationMiddleware` | | | | | unread |
| PL-125 | core/csrfAdapter.js:67 | `handleFailure` | | | | | unread |
| PL-126 | core/csrfAdapter.js:78 | `status` | | | | | unread |
| PL-127 | core/csrfAdapter.js:89 | `startupLog` | | | | | unread |
| PL-128 | core/csrfStrategy.js:5 | `getEnabledModuleApiBases` | | | | | unread |
| PL-129 | core/csrfStrategy.js:46 | `getCsrfStrategy` | | | | | unread |
| PL-130 | core/dbStrategy.js:58 | `applyBetterSqlitePragmas` | | | | | unread |
| PL-131 | core/dbStrategy.js:65 | `betterSqliteHealth` | | | | | unread |
| PL-132 | core/dbStrategy.js:76 | `withRetry` | | | | | unread |
| PL-133 | core/dbStrategy.js:92 | `jsonPersistenceInventory` | | | | | unread |
| PL-134 | core/dependencyGraph.js:3 | `addNode` | | | | | unread |
| PL-135 | core/dependencyGraph.js:8 | `buildDependencyGraph` | | | | | unread |
| PL-136 | core/eventBus.js:8 | `normalizeEventName` | | | | | unread |
| PL-137 | core/eventBus.js:14 | `matches` | | | | | unread |
| PL-138 | core/eventBus.js:20 | `listHandlers` | | | | | unread |
| PL-139 | core/eventBus.js:29 | `updateMetrics` | | | | | unread |
| PL-140 | core/eventBus.js:51 | `emit` | | | | | unread |
| PL-141 | core/eventBus.js:84 | `subscribe` | | | | | unread |
| PL-142 | core/eventBus.js:92 | `unsubscribe` | | | | | unread |
| PL-143 | core/eventBus.js:101 | `resetForTests` | | | | | unread |
| PL-144 | core/healthChecks.js:3 | `nowIso` | | | | | unread |
| PL-145 | core/healthChecks.js:7 | `createCachedCheck` | | | | | unread |
| PL-146 | core/healthChecks.js:15 | `run` | | | | | unread |
| PL-147 | core/healthChecks.js:66 | `statusFromChecks` | | | | | unread |
| PL-148 | core/healthChecks.js:68 | `visit` | | | | | unread |
| PL-149 | core/mailProvider.js:7 | `redactConfig` | | | | | unread |
| PL-150 | core/mailProvider.js:11 | `normalize` | | | | | unread |
| PL-151 | core/mailProvider.js:27 | `buildTransportOptions` | | | | | unread |
| PL-152 | core/mailProvider.js:43 | `createTransport` | | | | | unread |
| PL-153 | core/mailProvider.js:50 | `verifyTransport` | | | | | unread |
| PL-154 | core/mailProvider.js:60 | `sendMail` | | | | | unread |
| PL-155 | core/mailProvider.js:83 | `smokeTest` | | | | | unread |
| PL-156 | core/mailProvider.js:87 | `nodemailerUpgradePlan` | | | | | unread |
| PL-157 | core/metrics.js:26 | `sanitizeRoute` | | | | | unread |
| PL-158 | core/metrics.js:33 | `inferModuleId` | | | | | unread |
| PL-159 | core/metrics.js:42 | `incrementMap` | | | | | unread |
| PL-160 | core/metrics.js:47 | `pushLimited` | | | | | unread |
| PL-161 | core/metrics.js:52 | `recordRequest` | | | | | unread |
| PL-162 | core/metrics.js:76 | `recordAuthFailure` | | | | | unread |
| PL-163 | core/metrics.js:83 | `recordRateLimit` | | | | | unread |
| PL-164 | core/metrics.js:90 | `recordBackgroundJobFailure` | | | | | unread |
| PL-165 | core/metrics.js:96 | `recordError` | | | | | unread |
| PL-166 | core/metrics.js:109 | `recordModuleHealth` | | | | | unread |
| PL-167 | core/metrics.js:119 | `incrementEventCounter` | | | | | unread |
| PL-168 | core/metrics.js:123 | `emitEvent` | | | | | unread |
| PL-169 | core/metrics.js:129 | `mapToObject` | | | | | unread |
| PL-170 | core/metrics.js:133 | `snapshot` | | | | | unread |
| PL-171 | core/metrics.js:160 | `resetForTests` | | | | | unread |
| PL-172 | core/metricsHistory.js:14 | `ensureDir` | | | | | unread |
| PL-173 | core/metricsHistory.js:18 | `compactSnapshot` | | | | | unread |
| PL-174 | core/metricsHistory.js:32 | `writeSnapshot` | | | | | unread |
| PL-175 | core/metricsHistory.js:40 | `start` | | | | | unread |
| PL-176 | core/metricsHistory.js:53 | `stop` | | | | | unread |
| PL-177 | core/metricsHistory.js:59 | `status` | | | | | unread |
| PL-178 | core/metricsHistory.js:67 | `query` | | | | | unread |
| PL-179 | core/metricsHistory.js:84 | `setHistoryPathForTests` | | | | | unread |
| PL-180 | core/moduleFlags.js:126 | `envFlag` | | | | | unread |
| PL-181 | core/moduleFlags.js:138 | `getModuleDefinition` | | | | | unread |
| PL-182 | core/moduleFlags.js:147 | `moduleBasePaths` | | | | | unread |
| PL-183 | core/moduleFlags.js:161 | `isModuleEnabled` | | | | | unread |
| PL-184 | core/moduleFlags.js:176 | `isModuleLiveEnabled` | | | | | unread |
| PL-185 | core/moduleFlags.js:189 | `requiresModuleRestart` | | | | | unread |
| PL-186 | core/moduleFlags.js:196 | `getModuleFlags` | | | | | unread |
| PL-187 | core/moduleFlags.js:204 | `getDisabledModuleBasePaths` | | | | | unread |
| PL-188 | core/moduleFlags.js:210 | `getDisabledModuleRoutes` | | | | | unread |
| PL-189 | core/moduleFlags.js:222 | `getEnabledModulePublicConfig` | | | | | unread |
| PL-190 | core/moduleFlags.js:232 | `getModuleFlagsLive` | | | | | unread |
| PL-191 | core/moduleRegistry.js:6 | `nowIso` | | | | | unread |
| PL-192 | core/moduleRegistry.js:10 | `normalizeStatus` | | | | | unread |
| PL-193 | core/moduleRegistry.js:15 | `normalizeHealth` | | | | | unread |
| PL-194 | core/moduleRegistry.js:29 | `aggregateStatus` | | | | | unread |
| PL-195 | core/moduleRegistry.js:37 | `validateModule` | | | | | unread |
| PL-196 | core/moduleRegistry.js:61 | `withTimeout` | | | | | unread |
| PL-197 | core/moduleRegistry.js:74 | `createModuleRegistry` | | | | | unread |
| PL-198 | core/moduleRegistry.js:80 | `emitEvent` | | | | | unread |
| PL-199 | core/moduleRegistry.js:86 | `register` | | | | | unread |
| PL-200 | core/moduleRegistry.js:115 | `getModule` | | | | | unread |
| PL-201 | core/moduleRegistry.js:119 | `getModules` | | | | | unread |
| PL-202 | core/moduleRegistry.js:138 | `mountAll` | | | | | unread |
| PL-203 | core/moduleRegistry.js:147 | `startAll` | | | | | unread |
| PL-204 | core/moduleRegistry.js:169 | `stopAll` | | | | | unread |
| PL-205 | core/moduleRegistry.js:192 | `health` | | | | | unread |
| PL-206 | core/moduleSettings.js:23 | `getOverrides` | | | | | unread |
| PL-207 | core/moduleSettings.js:27 | `getOverride` | | | | | unread |
| PL-208 | core/moduleSettings.js:36 | `setOverride` | | | | | unread |
| PL-209 | core/operationsSchedule.js:30 | `loadSettings` | | | | | unread |
| PL-210 | core/operationsSchedule.js:35 | `loadState` | | | | | unread |
| PL-211 | core/operationsSchedule.js:36 | `saveState` | | | | | unread |
| PL-212 | core/operationsSchedule.js:38 | `invalid` | | | | | unread |
| PL-213 | core/operationsSchedule.js:42 | `wholeNumber` | | | | | unread |
| PL-214 | core/operationsSchedule.js:48 | `copyFolder` | | | | | unread |
| PL-215 | core/operationsSchedule.js:57 | `saveSettings` | | | | | unread |
| PL-216 | core/operationsSchedule.js:78 | `prune` | | | | | unread |
| PL-217 | core/operationsSchedule.js:83 | `copyElsewhere` | | | | | unread |
| PL-218 | core/operationsSchedule.js:91 | `problem` | | | | | unread |
| PL-219 | core/operationsSchedule.js:96 | `localDay` | | | | | unread |
| PL-220 | core/operationsSchedule.js:98 | `runDueBackup` | | | | | unread |
| PL-221 | core/operationsSchedule.js:130 | `notifyAlerts` | | | | | unread |
| PL-222 | core/operationsSchedule.js:159 | `tick` | | | | | unread |
| PL-223 | core/operationsSchedule.js:175 | `start` | | | | | unread |
| PL-224 | core/operationsSchedule.js:181 | `stop` | | | | | unread |
| PL-225 | core/operationsSchedule.js:186 | `status` | | | | | unread |
| PL-226 | core/rateLimits.js:22 | `createRateLimiter` | | | | | unread |
| PL-227 | core/retentionManager.js:19 | `cutoffMs` | | | | | unread |
| PL-228 | core/retentionManager.js:23 | `fileTimestamp` | | | | | unread |
| PL-229 | core/retentionManager.js:30 | `rotatePath` | | | | | unread |
| PL-230 | core/retentionManager.js:35 | `rotateIfLarge` | | | | | unread |
| PL-231 | core/retentionManager.js:51 | `cleanupOldRotations` | | | | | unread |
| PL-232 | core/retentionManager.js:70 | `runRetention` | | | | | unread |
| PL-233 | core/retentionManager.js:102 | `start` | | | | | unread |
| PL-234 | core/retentionManager.js:115 | `stop` | | | | | unread |
| PL-235 | core/retentionManager.js:121 | `status` | | | | | unread |
| PL-236 | core/serviceControl.js:6 | `restartSupported` | | | | | unread |
| PL-237 | core/sessionStore.js:14 | `parsePositiveInteger` | | | | | unread |
| PL-238 | core/sessionStore.js:19 | `resolveSessionDbConfig` | | | | | unread |
| PL-239 | core/sessionStore.js:34 | `getCookieExpiryMs` | | | | | unread |
| PL-240 | core/sessionStore.js:45 | `callCallback` | | | | | unread |
| PL-241 | core/sessionStore.js:49 | `createSessionStore` | | | | | unread |
| PL-242 | core/sessionStore.js:100 | `expiryFor` | | | | | unread |
| PL-243 | core/sessionStore.js:104 | `get` | | | | | unread |
| PL-244 | core/sessionStore.js:118 | `set` | | | | | unread |
| PL-245 | core/sessionStore.js:130 | `touch` | | | | | unread |
| PL-246 | core/sessionStore.js:143 | `destroy` | | | | | unread |
| PL-247 | core/sessionStore.js:153 | `clear` | | | | | unread |
| PL-248 | core/sessionStore.js:164 | `length` | | | | | unread |
| PL-249 | core/sessionStore.js:173 | `all` | | | | | unread |
| PL-250 | core/sessionStore.js:182 | `reapExpired` | | | | | unread |
| PL-251 | core/sessionStore.js:194 | `close` | | | | | unread |
| PL-252 | core/sessionStore.js:200 | `status` | | | | | unread |
| PL-253 | core/sessionUserGuard.js:10 | `sameGroups` | | | | | unread |
| PL-254 | core/sessionUserGuard.js:14 | `createSessionUserGuard` | | | | | unread |
| PL-255 | core/smtp.js:5 | `validateSmtpConfig` | | | | | unread |
| PL-256 | core/smtp.js:17 | `buildSafeTransportOptions` | | | | | unread |
| PL-257 | core/smtp.js:35 | `verifyWithTimeout` | | | | | unread |
| PL-258 | core/smtp.js:62 | `safeSmtpLogPayload` | | | | | unread |
| PL-259 | core/sqliteAdapter.js:6 | `normalizeRunInfo` | | | | | unread |
| PL-260 | core/sqliteAdapter.js:13 | `open` | | | | | unread |
| PL-261 | core/sqliteAdapter.js:17 | `close` | | | | | unread |
| PL-262 | core/sqliteAdapter.js:21 | `run` | | | | | unread |
| PL-263 | core/sqliteAdapter.js:24 | `get` | | | | | unread |
| PL-264 | core/sqliteAdapter.js:27 | `all` | | | | | unread |
| PL-265 | core/sqliteAdapter.js:30 | `exec` | | | | | unread |
| PL-266 | core/sqliteAdapter.js:34 | `transaction` | | | | | unread |
| PL-267 | core/sqliteAdapter.js:45 | `health` | | | | | unread |
| PL-268 | core/sqliteAdapter.js:57 | `migrate` | | | | | unread |
| PL-269 | core/sqliteAdapter.js:78 | `migrationPlan` | | | | | unread |
| PL-270 | core/trustProxy.js:8 | `parseTrustProxy` | | | | | unread |
| PL-271 | core/trustProxy.js:31 | `buildTrustProxy` | | | | | unread |
| PL-272 | core/updateCenter/downloader.js:10 | `sha256Hex` | | | | | unread |
| PL-273 | core/updateCenter/downloader.js:18 | `downloadAndVerifyArtifact` | | | | | unread |
| PL-274 | core/updateCenter/downloader.js:36 | `extractZip` | | | | | unread |
| PL-275 | core/updateCenter/installer.js:60 | `defaultUpdateRoot` | | | | | unread |
| PL-276 | core/updateCenter/installer.js:64 | `updateLayout` | | | | | unread |
| PL-277 | core/updateCenter/installer.js:68 | `buildUpdateCheckResult` | | | | | unread |
| PL-278 | core/updateCenter/installer.js:79 | `checkForUpdate` | | | | | unread |
| PL-279 | core/updateCenter/installer.js:91 | `releaseDirFor` | | | | | unread |
| PL-280 | core/updateCenter/installer.js:103 | `realDir` | | | | | unread |
| PL-281 | core/updateCenter/installer.js:107 | `isRunningDir` | | | | | unread |
| PL-282 | core/updateCenter/installer.js:113 | `extractInto` | | | | | unread |
| PL-283 | core/updateCenter/installer.js:130 | `selectRollbackBackup` | | | | | unread |
| PL-284 | core/updateCenter/installer.js:142 | `keepCopies` | | | | | unread |
| PL-285 | core/updateCenter/installer.js:149 | `downloadUpdate` | | | | | unread |
| PL-286 | core/updateCenter/installer.js:179 | `assertInstallSettingsComplete` | | | | | unread |
| PL-287 | core/updateCenter/installer.js:193 | `resolveHealthUrl` | | | | | unread |
| PL-288 | core/updateCenter/installer.js:201 | `resolveScriptPath` | | | | | unread |
| PL-289 | core/updateCenter/installer.js:260 | `spawnUpdaterAndConfirmStart` | | | | | unread |
| PL-290 | core/updateCenter/installer.js:272 | `finish` | | | | | unread |
| PL-291 | core/updateCenter/installer.js:280 | `onError` | | | | | unread |
| PL-292 | core/updateCenter/installer.js:284 | `onExit` | | | | | unread |
| PL-293 | core/updateCenter/installer.js:321 | `waitForLogFile` | | | | | unread |
| PL-294 | core/updateCenter/installer.js:358 | `launchUpdaterAndConfirmStart` | | | | | unread |
| PL-295 | core/updateCenter/installer.js:417 | `installUpdate` | | | | | unread |
| PL-296 | core/updateCenter/installer.js:501 | `rollbackLastUpdate` | | | | | unread |
| PL-297 | core/updateCenter/manifestClient.js:21 | `isGithubReleaseAssetApiUrl` | | | | | unread |
| PL-298 | core/updateCenter/manifestClient.js:25 | `assertAllowedHost` | | | | | unread |
| PL-299 | core/updateCenter/manifestClient.js:41 | `httpsGetBuffer` | | | | | unread |
| PL-300 | core/updateCenter/manifestClient.js:79 | `fetchUrlAllowlisted` | | | | | unread |
| PL-301 | core/updateCenter/manifestClient.js:92 | `validateManifestShape` | | | | | unread |
| PL-302 | core/updateCenter/manifestClient.js:105 | `fetchManifest` | | | | | unread |
| PL-303 | core/updateCenter/safety.js:50 | `normalizePackagePath` | | | | | unread |
| PL-304 | core/updateCenter/safety.js:58 | `isBlockedDatabaseFile` | | | | | unread |
| PL-305 | core/updateCenter/safety.js:68 | `isOperationalDataPath` | | | | | unread |
| PL-306 | core/updateCenter/safety.js:85 | `findOperationalDataEntries` | | | | | unread |
| PL-307 | core/updateCenter/safety.js:93 | `assertNoOperationalDataEntries` | | | | | unread |
| PL-308 | core/updateCenter/scheduledTaskLauncher.js:57 | `quoteWindowsArg` | | | | | unread |
| PL-309 | core/updateCenter/scheduledTaskLauncher.js:85 | `buildCommandLine` | | | | | unread |
| PL-310 | core/updateCenter/scheduledTaskLauncher.js:91 | `taskNameForHistoryId` | | | | | unread |
| PL-311 | core/updateCenter/scheduledTaskLauncher.js:105 | `assertSafeForCmd` | | | | | unread |
| PL-312 | core/updateCenter/scheduledTaskLauncher.js:115 | `writeTaskWrapperScript` | | | | | unread |
| PL-313 | core/updateCenter/scheduledTaskLauncher.js:130 | `deleteTaskWrapperScript` | | | | | unread |
| PL-314 | core/updateCenter/scheduledTaskLauncher.js:146 | `nearFutureStartTime` | | | | | unread |
| PL-315 | core/updateCenter/scheduledTaskLauncher.js:153 | `execFilePromise` | | | | | unread |
| PL-316 | core/updateCenter/scheduledTaskLauncher.js:161 | `describeFailure` | | | | | unread |
| PL-317 | core/updateCenter/scheduledTaskLauncher.js:166 | `createScheduledTask` | | | | | unread |
| PL-318 | core/updateCenter/scheduledTaskLauncher.js:209 | `runScheduledTask` | | | | | unread |
| PL-319 | core/updateCenter/scheduledTaskLauncher.js:222 | `deleteScheduledTask` | | | | | unread |
| PL-320 | core/updateCenter/scheduledTaskLauncher.js:235 | `describeTaskDiagnostics` | | | | | unread |
| PL-321 | core/updateCenter/scheduledTaskLauncher.js:306 | `launchViaScheduledTask` | | | | | unread |
| PL-322 | core/updateCenter/signature.js:9 | `signedPayload` | | | | | unread |
| PL-323 | core/updateCenter/signature.js:14 | `signManifest` | | | | | unread |
| PL-324 | core/updateCenter/signature.js:20 | `configuredPublicKey` | | | | | unread |
| PL-325 | core/updateCenter/signature.js:32 | `verifyManifest` | | | | | unread |
| PL-326 | core/updateCenter/store.js:47 | `ensureDirs` | | | | | unread |
| PL-327 | core/updateCenter/store.js:59 | `stripBom` | | | | | unread |
| PL-328 | core/updateCenter/store.js:65 | `readJsonFile` | | | | | unread |
| PL-329 | core/updateCenter/store.js:74 | `sleepSync` | | | | | unread |
| PL-330 | core/updateCenter/store.js:78 | `replaceFileWithRetry` | | | | | unread |
| PL-331 | core/updateCenter/store.js:95 | `writeJsonFile` | | | | | unread |
| PL-332 | core/updateCenter/store.js:106 | `envDefaults` | | | | | unread |
| PL-333 | core/updateCenter/store.js:119 | `envOrigin` | | | | | unread |
| PL-334 | core/updateCenter/store.js:127 | `writeSettings` | | | | | unread |
| PL-335 | core/updateCenter/store.js:134 | `loadSettings` | | | | | unread |
| PL-336 | core/updateCenter/store.js:139 | `originSource` | | | | | unread |
| PL-337 | core/updateCenter/store.js:144 | `signatureState` | | | | | unread |
| PL-338 | core/updateCenter/store.js:151 | `publicSettings` | | | | | unread |
| PL-339 | core/updateCenter/store.js:157 | `saveSettings` | | | | | unread |
| PL-340 | core/updateCenter/store.js:179 | `normalizeHosts` | | | | | unread |
| PL-341 | core/updateCenter/store.js:186 | `invalidSetting` | | | | | unread |
| PL-342 | core/updateCenter/store.js:192 | `assertSafeServiceSettings` | | | | | unread |
| PL-343 | core/updateCenter/store.js:207 | `normalizeLayout` | | | | | unread |
| PL-344 | core/updateCenter/store.js:214 | `saveToken` | | | | | unread |
| PL-345 | core/updateCenter/store.js:222 | `clearToken` | | | | | unread |
| PL-346 | core/updateCenter/store.js:228 | `loadToken` | | | | | unread |
| PL-347 | core/updateCenter/store.js:237 | `stagedManifest` | | | | | unread |
| PL-348 | core/updateCenter/store.js:239 | `saveStagedManifest` | | | | | unread |
| PL-349 | core/updateCenter/store.js:256 | `normalizeHistoryList` | | | | | unread |
| PL-350 | core/updateCenter/store.js:262 | `listHistory` | | | | | unread |
| PL-351 | core/updateCenter/store.js:266 | `historyEntryTime` | | | | | unread |
| PL-352 | core/updateCenter/store.js:271 | `getHistoryEntry` | | | | | unread |
| PL-353 | core/updateCenter/store.js:275 | `appendHistoryEntry` | | | | | unread |
| PL-354 | core/updateCenter/store.js:283 | `updateHistoryEntry` | | | | | unread |
| PL-355 | core/updateCenter/store.js:292 | `logFilePath` | | | | | unread |
| PL-356 | core/updateCenter/store.js:304 | `taskWrapperPath` | | | | | unread |
| PL-357 | core/updateCenter/store.js:318 | `sweepStaleTaskWrappers` | | | | | unread |
| PL-358 | core/updateCenter/store.js:348 | `appendLogLine` | | | | | unread |
| PL-359 | core/updateCenter/store.js:360 | `isProcessAlive` | | | | | unread |
| PL-360 | core/updateCenter/store.js:377 | `findStaleInstallCandidates` | | | | | unread |
| PL-361 | core/updateCenter/store.js:395 | `reconcileStaleInstalls` | | | | | unread |
| PL-362 | core/updateCenter/store.js:410 | `readLogFile` | | | | | unread |
| PL-363 | core/updateCenter/store.js:416 | `cleanupHistory` | | | | | unread |
| PL-364 | core/updateCenter/version.js:10 | `readJson` | | | | | unread |
| PL-365 | core/updateCenter/version.js:18 | `parseSemanticVersion` | | | | | unread |
| PL-366 | core/updateCenter/version.js:31 | `isSemanticVersion` | | | | | unread |
| PL-367 | core/updateCenter/version.js:35 | `comparePrerelease` | | | | | unread |
| PL-368 | core/updateCenter/version.js:56 | `compareSemanticVersions` | | | | | unread |
| PL-369 | core/updateCenter/version.js:66 | `evaluateVersionComparison` | | | | | unread |
| PL-370 | core/updateCenter/version.js:79 | `readCurrentVersion` | | | | | unread |
| PL-371 | core/updateCenter/version.js:102 | `currentVersionContract` | | | | | unread |
| PL-372 | core/updateCenter/version.js:114 | `isNewerVersion` | | | | | unread |
| PL-373 | routes/auth.js:21 | `friendlyAdError` | | | | | unread |
| PL-374 | routes/auth.js:38 | `loadAdConfig` | | | | | unread |
| PL-375 | routes/auth.js:42 | `escapeFilter` | | | | | unread |
| PL-376 | routes/auth.js:48 | `validateWithAD` | | | | | unread |
| PL-377 | routes/auth.js:101 | `ensureDataDir` | | | | | unread |
| PL-378 | routes/auth.js:102 | `getUsers` | | | | | unread |
| PL-379 | routes/auth.js:107 | `saveUsers` | | | | | unread |
| PL-380 | routes/auth.js:109 | `validationError` | | | | | unread |
| PL-381 | routes/auth.js:110 | `userHas2FA` | | | | | unread |
| PL-382 | routes/auth.js:113 | `checkAuthLimit` | | | | | unread |
| PL-383 | routes/auth.js:114 | `registerAuthFailure` | | | | | unread |
| PL-384 | routes/auth.js:115 | `clearAuthFailures` | | | | | unread |
| PL-385 | routes/auth.js:117 | `authError` | | | | | unread |
| PL-386 | routes/auth.js:121 | `logSecurityEvent` | | | | | unread |
| PL-387 | routes/auth.js:140 | `saveSession` | | | | | unread |
| PL-388 | routes/auth.js:147 | `requireLocalAdmin` | | | | | unread |
| PL-389 | routes/auth.js:154 | `GET /mode` | | | | | unread |
| PL-390 | routes/auth.js:166 | `GET /me` | | | | | unread |
| PL-391 | routes/auth.js:167 | `POST /logout` | | | | | unread |
| PL-392 | routes/auth.js:168 | `POST /local/logout` | | | | | unread |
| PL-393 | routes/auth.js:287 | `GET /onboarding/state` | | | | | unread |
| PL-394 | routes/auth.js:325 | `POST /onboarding/finalize` | | | | | unread |
| PL-395 | routes/auth.js:348 | `accountFor` | | | | | unread |
| PL-396 | routes/auth.js:359 | `saveTwoFA` | | | | | unread |
| PL-397 | routes/auth.js:368 | `saveTwoFA` | | | | | unread |
| PL-398 | routes/auth.js:375 | `currentAccount` | | | | | unread |
| PL-399 | routes/auth.js:383 | `getAuthUserFor2FA` | | | | | unread |
| PL-400 | routes/auth.js:391 | `build2faSetupResponse` | | | | | unread |
| PL-401 | routes/auth.js:405 | `passwordMatches` | | | | | unread |
| PL-402 | routes/auth.js:412 | `reauthenticated` | | | | | unread |
| PL-403 | routes/auth.js:428 | `POST /2fa/setup` | | | | | unread |
| PL-404 | routes/auth.js:444 | `POST /2fa/enable` | | | | | unread |
| PL-405 | routes/auth.js:484 | `POST /2fa/disable` | | | | | unread |
| PL-406 | routes/auth.js:505 | `GET /local/users` | | | | | unread |
| PL-407 | routes/admin.js:35 | `ensureArray` | | | | | unread |
| PL-408 | routes/admin.js:36 | `toBool` | | | | | unread |
| PL-409 | routes/admin.js:37 | `pick` | | | | | unread |
| PL-410 | routes/admin.js:38 | `normalizeLibreNmsUrl` | | | | | unread |
| PL-411 | routes/admin.js:44 | `clearLibreNmsCache` | | | | | unread |
| PL-412 | routes/admin.js:53 | `getConfig` | | | | | unread |
| PL-413 | routes/admin.js:78 | `saveConfig` | | | | | unread |
| PL-414 | routes/admin.js:81 | `libreNms` | | | | | unread |
| PL-415 | routes/admin.js:129 | `audit` | | | | | unread |
| PL-416 | routes/admin.js:134 | `readUsersRaw` | | | | | unread |
| PL-417 | routes/admin.js:138 | `writeUsersRaw` | | | | | unread |
| PL-418 | routes/admin.js:141 | `usersView` | | | | | unread |
| PL-419 | routes/admin.js:158 | `maskCfg` | | | | | unread |
| PL-420 | routes/admin.js:169 | `getAdAuthConfig` | | | | | unread |
| PL-421 | routes/admin.js:186 | `certificateError` | | | | | unread |
| PL-422 | routes/admin.js:193 | `adSettingsError` | | | | | unread |
| PL-423 | routes/admin.js:198 | `saveAdAuthConfig` | | | | | unread |
| PL-424 | routes/admin.js:224 | `GET /` | | | | | unread |
| PL-425 | routes/admin.js:229 | `POST /` | | | | | unread |
| PL-426 | routes/admin.js:253 | `POST /smtp-test` | | | | | unread |
| PL-427 | routes/admin.js:275 | `POST /smtp-send` | | | | | unread |
| PL-428 | routes/admin.js:305 | `GET /ad-auth` | | | | | unread |
| PL-429 | routes/admin.js:310 | `POST /ad-auth` | | | | | unread |
| PL-430 | routes/admin.js:326 | `POST /ad-auth/test` | | | | | unread |
| PL-431 | routes/admin.js:340 | `field` | | | | | unread |
| PL-432 | routes/admin.js:343 | `target` | | | | | unread |
| PL-433 | routes/admin.js:364 | `GET /ad-2fa` | | | | | unread |
| PL-434 | routes/admin.js:369 | `POST /ad-2fa/:username/reset` | | | | | unread |
| PL-435 | routes/admin.js:381 | `isAdminRecord` | | | | | unread |
| PL-436 | routes/admin.js:385 | `lockoutReason` | | | | | unread |
| PL-437 | routes/admin.js:389 | `isBuiltIn` | | | | | unread |
| PL-438 | routes/admin.js:395 | `GET /local-users` | | | | | unread |
| PL-439 | routes/admin.js:401 | `POST /local-users` | | | | | unread |
| PL-440 | routes/admin.js:457 | `DELETE /local-users/:username` | | | | | unread |
| PL-441 | routes/admin.js:473 | `POST /local-users/:username/reset-2fa` | | | | | unread |
| PL-442 | routes/admin.js:500 | `GET /system-info` | | | | | unread |
| PL-443 | routes/admin.js:527 | `POST /restart` | | | | | unread |
| PL-444 | routes/admin.js:537 | `GET /operations` | | | | | unread |
| PL-445 | routes/admin.js:542 | `POST /operations` | | | | | unread |
| PL-446 | routes/admin.js:553 | `GET /backups` | | | | | unread |
| PL-447 | routes/admin.js:565 | `createdAt` | | | | | unread |
| PL-448 | routes/admin.js:575 | `POST /backup` | | | | | unread |
| PL-449 | routes/admin.js:594 | `POST /restore/:name` | | | | | unread |
| PL-450 | routes/admin.js:631 | `DELETE /backup/:name` | | | | | unread |
| PL-451 | routes/admin.js:652 | `GET /modules` | | | | | unread |
| PL-452 | routes/admin.js:656 | `PUT /modules/:id` | | | | | unread |
| PL-453 | routes/admin.js:675 | `DELETE /modules/:id/override` | | | | | unread |
| PL-454 | routes/adminUpdates.js:21 | `actorName` | | | | | unread |
| PL-455 | routes/adminUpdates.js:50 | `errorResponse` | | | | | unread |
| PL-456 | routes/adminUpdates.js:59 | `rollbackVersion` | | | | | unread |
| PL-457 | routes/adminUpdates.js:65 | `GET /updates/status` | | | | | unread |
| PL-458 | routes/adminUpdates.js:93 | `POST /updates/settings` | | | | | unread |
| PL-459 | routes/adminUpdates.js:103 | `POST /updates/token` | | | | | unread |
| PL-460 | routes/adminUpdates.js:113 | `POST /updates/token/clear` | | | | | unread |
| PL-461 | routes/adminUpdates.js:123 | `POST /updates/check` | | | | | unread |
| PL-462 | routes/adminUpdates.js:140 | `POST /updates/download` | | | | | unread |
| PL-463 | routes/adminUpdates.js:154 | `POST /updates/install` | | | | | unread |
| PL-464 | routes/adminUpdates.js:176 | `POST /updates/rollback` | | | | | unread |
| PL-465 | routes/adminUpdates.js:193 | `POST /updates/reconcile` | | | | | unread |
| PL-466 | routes/adminUpdates.js:207 | `GET /updates/history` | | | | | unread |
| PL-467 | routes/adminUpdates.js:215 | `POST /updates/history/cleanup` | | | | | unread |
| PL-468 | routes/adminUpdates.js:244 | `GET /updates/logs/:id` | | | | | unread |
| PL-469 | routes/config.js:17 | `GET /public` | | | | | unread |
| PL-470 | utils/logger.js:20 | `ensure` | | | | | unread |
| PL-471 | utils/logger.js:24 | `rotateSyncIfNeeded` | | | | | unread |
| PL-472 | utils/logger.js:37 | `logError` | | | | | unread |
| PL-473 | utils/logger.js:45 | `normalizeError` | | | | | unread |
| PL-474 | utils/logger.js:54 | `sanitizeLogData` | | | | | unread |
| PL-475 | utils/logger.js:73 | `sanitizeUrlForLog` | | | | | unread |
| PL-476 | utils/logger.js:94 | `sanitizeRouteForLog` | | | | | unread |
| PL-477 | utils/logger.js:98 | `appendJsonLine` | | | | | unread |
| PL-478 | utils/logger.js:104 | `logEvent` | | | | | unread |
| PL-479 | utils/logger.js:117 | `createModuleLogger` | | | | | unread |
| PL-480 | utils/logger.js:118 | `write` | | | | | unread |
| PL-481 | utils/logger.js:129 | `getRequestAuthContext` | | | | | unread |
| PL-482 | utils/logger.js:154 | `logRequest` | | | | | unread |
| PL-483 | utils/logger.js:169 | `logAuthEvent` | | | | | unread |
| PL-484 | utils/crypto.js:9 | `derive` | | | | | unread |
| PL-485 | utils/crypto.js:11 | `getKeys` | | | | | unread |
| PL-486 | utils/crypto.js:19 | `encrypt` | | | | | unread |
| PL-487 | utils/crypto.js:29 | `decrypt` | | | | | unread |
| PL-488 | utils/password.js:8 | `isStrongPassword` | | | | | unread |
| PL-489 | utils/totpSecret.js:12 | `sealStoredSecrets` | | | | | unread |
| PL-490 | utils/sealedValue.js:10 | `isSealed` | | | | | unread |
| PL-491 | utils/sealedValue.js:11 | `seal` | | | | | unread |
| PL-492 | utils/sealedValue.js:13 | `open` | | | | | unread |
| PL-493 | utils/db.js:56 | `nowMs` | | | | | unread |
| PL-494 | utils/db.js:58 | `kvGet` | | | | | unread |
| PL-495 | utils/db.js:64 | `kvSet` | | | | | unread |
| PL-496 | utils/dataUtil.js:22 | `ensureDirFor` | | | | | unread |
| PL-497 | utils/dataUtil.js:27 | `isDataJson` | | | | | unread |
| PL-498 | utils/dataUtil.js:34 | `keyFor` | | | | | unread |
| PL-499 | utils/dataUtil.js:39 | `readPhysicalJson` | | | | | unread |
| PL-500 | utils/dataUtil.js:53 | `bootstrapKvFromPhysical` | | | | | unread |
| PL-501 | utils/dataUtil.js:63 | `shouldThrowOnCorrupt` | | | | | unread |
| PL-502 | utils/dataUtil.js:68 | `readJsonSafe` | | | | | unread |
| PL-503 | utils/dataUtil.js:96 | `writeJson` | | | | | unread |
| PL-504 | utils/dataUtil.js:113 | `updateDataJson` | | | | | unread |
| PL-505 | utils/validators.js:9 | `sanitizeString` | | | | | unread |
| PL-506 | utils/validators.js:14 | `plainText` | | | | | unread |
| PL-507 | utils/validators.js:21 | `handleValidation` | | | | | unread |
| PL-508 | utils/clientIp.js:7 | `normalizeClientIp` | | | | | unread |
| PL-509 | utils/clientIp.js:24 | `getClientIp` | | | | | unread |
| PL-510 | utils/idleMinutes.js:6 | `isIdleMinutes` | | | | | unread |
| PL-511 | utils/idleMinutes.js:9 | `resolveIdleMinutes` | | | | | unread |
| PL-512 | utils/auth.js:4 | `normalizeGroup` | | | | | unread |
| PL-513 | utils/auth.js:10 | `normalizeGroups` | | | | | unread |
| PL-514 | utils/auth.js:15 | `publicUser` | | | | | unread |
| PL-515 | utils/auth.js:33 | `sessionUser` | | | | | unread |
| PL-516 | utils/auth.js:42 | `setSessionUser` | | | | | unread |
| PL-517 | utils/auth.js:51 | `regenerateSessionUser` | | | | | unread |
| PL-518 | utils/auth.js:71 | `getAuthenticatedUser` | | | | | unread |
| PL-519 | utils/auth.js:75 | `hasOnboardingSession` | | | | | unread |
| PL-520 | utils/auth.js:79 | `hasAnyGroup` | | | | | unread |
| PL-521 | utils/auth.js:86 | `requireLocalAuth` | | | | | unread |
| PL-522 | utils/mailUtil.js:10 | `normalizeSmtpConfig` | | | | | unread |
| PL-523 | utils/mailUtil.js:35 | `buildTransportOptions` | | | | | unread |
| PL-524 | utils/mailUtil.js:64 | `createTransporter` | | | | | unread |
| PL-525 | utils/mailUtil.js:68 | `verifySmtp` | | | | | unread |
| PL-526 | utils/mailUtil.js:92 | `normalizeFrom` | | | | | unread |
| PL-527 | utils/mailUtil.js:109 | `sendMail` | | | | | unread |
| PL-528 | utils/emailAttachmentPolicy.js:5 | `bytesHuman` | | | | | unread |
| PL-529 | utils/emailAttachmentPolicy.js:13 | `makeHttpError` | | | | | unread |
| PL-530 | utils/emailAttachmentPolicy.js:21 | `isControlledHttpError` | | | | | unread |
| PL-531 | utils/emailAttachmentPolicy.js:25 | `toErrorPayload` | | | | | unread |
| PL-532 | utils/emailAttachmentPolicy.js:44 | `buildAttachmentPolicyDecision` | | | | | unread |
| PL-533 | utils/emailAttachmentPolicy.js:84 | `makeAttachmentLimitExceededError` | | | | | unread |
| PL-534 | utils/emailAttachmentPolicy.js:88 | `makeSmtpAttachmentRejectedError` | | | | | unread |
| PL-535 | utils/emailAttachmentPolicy.js:92 | `isPolicyError` | | | | | unread |
| PL-536 | utils/emailAttachmentPolicy.js:97 | `logBusinessWarn` | | | | | unread |
| PL-537 | utils/attachmentPolicy.js:10 | `bytesHuman` | | | | | unread |
| PL-538 | utils/attachmentPolicy.js:18 | `inspectFile` | | | | | unread |
| PL-539 | utils/attachmentPolicy.js:42 | `estimateMimeMessageBytes` | | | | | unread |
| PL-540 | utils/attachmentPolicy.js:47 | `evaluateAttachments` | | | | | unread |
| PL-541 | server/secure-uploads.js:19 | `sanitizeFile` | | | | | unread |
| PL-542 | server/secure-uploads.js:28 | `sendFile` | | | | | unread |
| PL-543 | server/secure-uploads.js:44 | `handler` | | | | | unread |
| PL-544 | server/secure-uploads.js:63 | `GET /:dir/:file` | | | | | unread |
| PL-545 | server/secure-uploads.js:64 | `GET /:dir/:dir2/:file` | | | | | unread |
| PL-546 | scripts/build-release-zip.js:49 | `sha256Hex` | | | | | unread |
| PL-547 | scripts/build-release-zip.js:53 | `listTrackedFiles` | | | | | unread |
| PL-548 | scripts/build-release-zip.js:63 | `isExcludedPath` | | | | | unread |
| PL-549 | scripts/build-release-zip.js:73 | `selectReleaseFiles` | | | | | unread |
| PL-550 | scripts/build-release-zip.js:85 | `buildReleaseZipBuffer` | | | | | unread |
| PL-551 | scripts/build-release-zip.js:109 | `main` | | | | | unread |
| PL-552 | scripts/generate-release-key.js:11 | `generate` | | | | | unread |
| PL-553 | scripts/generate-version.js:16 | `safeExec` | | | | | unread |
| PL-554 | scripts/generate-version.js:20 | `main` | | | | | unread |
| PL-555 | scripts/recover-admin.js:13 | `recoverAdmin` | | | | | unread |
| PL-556 | scripts/run-node-tests.js:12 | `walk` | | | | | unread |
| PL-557 | scripts/smoke_system.js:13 | `delay` | | | | | unread |
| PL-558 | scripts/smoke_system.js:17 | `request` | | | | | unread |
| PL-559 | scripts/smoke_system.js:39 | `withBaseUrl` | | | | | unread |
| PL-560 | scripts/smoke_system.js:63 | `assertStatus` | | | | | unread |
| PL-561 | scripts/smoke_system.js:68 | `main` | | | | | unread |
| PL-562 | scripts/smoke_system.js:71 | `check` | | | | | unread |
| PL-563 | scripts/test-sandbox.js:19 | `isPrivatePath` | | | | | unread |
| PL-564 | scripts/test-sandbox.js:28 | `sandboxEnv` | | | | | unread |
| PL-565 | scripts/test-sandbox.js:41 | `gitList` | | | | | unread |
| PL-566 | scripts/test-sandbox.js:47 | `copyFile` | | | | | unread |
| PL-567 | scripts/test-sandbox.js:54 | `copyCheckout` | | | | | unread |
| PL-568 | scripts/test-sandbox.js:69 | `copyInstallation` | | | | | unread |
| PL-569 | scripts/test-sandbox.js:81 | `createSandbox` | | | | | unread |
| PL-570 | scripts/test-sandbox.js:89 | `removeSandbox` | | | | | unread |
| PL-571 | scripts/test-sandbox.js:98 | `runInSandbox` | | | | | unread |
| PL-572 | scripts/test-sandbox.js:115 | `isSandboxed` | | | | | unread |
| PL-573 | scripts/update-release-manifests.js:11 | `required` | | | | | unread |
| PL-574 | scripts/update-release-manifests.js:17 | `safeManifestFileName` | | | | | unread |
| PL-575 | scripts/update-release-manifests.js:21 | `githubAssetApiUrl` | | | | | unread |
| PL-576 | scripts/update-release-manifests.js:25 | `buildManifest` | | | | | unread |
| PL-577 | scripts/update-release-manifests.js:56 | `writeReleaseManifests` | | | | | unread |
| PL-578 | scripts/update-release-manifests.js:66 | `main` | | | | | unread |
| PL-579 | scripts/updater/backup-data.js:13 | `main` | | | | | unread |
| PL-580 | scripts/updater/backup-data.js:15 | `option` | | | | | unread |
| PL-581 | scripts/updater/run-update.ps1:130 | `foreach` | | | | | unread |
| PL-582 | scripts/updater/run-update.ps1:538 | `foreach` | | | | | unread |
| PL-583 | scripts/updater/run-update.ps1:551 | `foreach` | | | | | unread |
| PL-584 | scripts/updater/run-update.ps1:605 | `foreach` | | | | | unread |
| PL-585 | scripts/updater/run-update.ps1:676 | `foreach` | | | | | unread |
| PL-586 | scripts/updater/run-update.ps1:679 | `foreach` | | | | | unread |
| PL-587 | scripts/updater/run-update.ps1:726 | `foreach` | | | | | unread |
| PL-588 | scripts/updater/run-update.ps1:737 | `foreach` | | | | | unread |
| PL-589 | scripts/updater/run-update.ps1:766 | `foreach` | | | | | unread |
| PL-590 | tools/create-local-admin.mjs:14 | `readUsers` | | | | | unread |
| PL-591 | tools/create-local-admin.mjs:24 | `writeUsers` | | | | | unread |
| PL-592 | tools/create-local-admin.mjs:29 | `main` | | | | | unread |
| PL-593 | tools/migrate-to-sqlite.mjs:30 | `exists` | | | | | unread |
| PL-594 | tools/prune.mjs:26 | `hasArg` | | | | | unread |
| PL-595 | tools/prune.mjs:30 | `getArgValue` | | | | | unread |
| PL-596 | tools/prune.mjs:60 | `ts` | | | | | unread |
| PL-597 | tools/prune.mjs:62 | `pad` | | | | | unread |
| PL-598 | tools/prune.mjs:66 | `norm` | | | | | unread |
| PL-599 | tools/prune.mjs:71 | `exists` | | | | | unread |
| PL-600 | tools/prune.mjs:77 | `matchSimpleGlob` | | | | | unread |
| PL-601 | tools/prune.mjs:79 | `esc` | | | | | unread |
| PL-602 | tools/prune.mjs:97 | `isExcluded` | | | | | unread |
| PL-603 | tools/prune.mjs:105 | `mkdirp` | | | | | unread |
| PL-604 | tools/prune.mjs:109 | `hardRemove` | | | | | unread |
| PL-605 | tools/prune.mjs:122 | `copyFile` | | | | | unread |
| PL-606 | tools/prune.mjs:127 | `copyDir` | | | | | unread |
| PL-607 | tools/prune.mjs:144 | `moveOrCopy` | | | | | unread |
| PL-608 | tools/prune.mjs:165 | `walk` | | | | | unread |
| PL-609 | tools/prune.mjs:182 | `loadConfig` | | | | | unread |
| PL-610 | tools/prune.mjs:212 | `main` | | | | | unread |
| PL-611 | tools/prune.mjs:246 | `human` | | | | | unread |
| PL-612 | public/app.js:7 | `closeSession` | | | | | unread |
| PL-613 | public/app.js:16 | `startIdleLogout` | | | | | unread |
| PL-614 | public/app.js:20 | `hide` | | | | | unread |
| PL-615 | public/app.js:21 | `dialog` | | | | | unread |
| PL-616 | public/app.js:37 | `expire` | | | | | unread |
| PL-617 | public/app.js:64 | `$` | | | | | unread |
| PL-618 | public/app.js:65 | `$$` | | | | | unread |
| PL-619 | public/app.js:66 | `escapeHtml` | | | | | unread |
| PL-620 | public/app.js:74 | `rawHtml` | | | | | unread |
| PL-621 | public/app.js:75 | `html` | | | | | unread |
| PL-622 | public/app.js:83 | `spinner` | | | | | unread |
| PL-623 | public/app.js:90 | `toast` | | | | | unread |
| PL-624 | public/app.js:102 | `getFileUrl` | | | | | unread |
| PL-625 | public/app.js:112 | `fallbackCsrfError` | | | | | unread |
| PL-626 | public/app.js:120 | `safeFetch` | | | | | unread |
| PL-627 | public/app.js:130 | `jsonOrThrow` | | | | | unread |
| PL-628 | public/app.js:152 | `api` | | | | | unread |
| PL-629 | public/app.js:177 | `mount` | | | | | unread |
| PL-630 | public/app.js:184 | `renderIntegratedSection` | | | | | unread |
| PL-631 | public/app.js:203 | `clearPoll` | | | | | unread |
| PL-632 | public/app.js:213 | `setBrandAndTitle` | | | | | unread |
| PL-633 | public/app.js:219 | `valOr` | | | | | unread |
| PL-634 | public/app.js:223 | `getStoredTheme` | | | | | unread |
| PL-635 | public/app.js:224 | `getSystemTheme` | | | | | unread |
| PL-636 | public/app.js:225 | `applyTheme` | | | | | unread |
| PL-637 | public/app.js:237 | `initThemeSwitch` | | | | | unread |
| PL-638 | public/app.js:286 | `isModuleTabEnabled` | | | | | unread |
| PL-639 | public/app.js:292 | `fetchPublicConfig` | | | | | unread |
| PL-640 | public/app.js:314 | `fetchAuthMode` | | | | | unread |
| PL-641 | public/app.js:321 | `fetchWhoami` | | | | | unread |
| PL-642 | public/app.js:328 | `userGroups` | | | | | unread |
| PL-643 | public/app.js:332 | `hasRole` | | | | | unread |
| PL-644 | public/app.js:334 | `initSessionUi` | | | | | unread |
| PL-645 | public/app.js:351 | `applyRoleTabsVisibility` | | | | | unread |
| PL-646 | public/app.js:379 | `refreshWhoami` | | | | | unread |
| PL-647 | public/app.js:408 | `setActiveTab` | | | | | unread |
| PL-648 | public/app.js:415 | `showTab` | | | | | unread |
| PL-649 | public/app.js:430 | `renderModuleShell` | | | | | unread |
| PL-650 | public/app.js:515 | `getConfig` | | | | | unread |
| PL-651 | public/app.js:516 | `saveConfig` | | | | | unread |
| PL-652 | public/app.js:517 | `smtpHandshake` | | | | | unread |
| PL-653 | public/app.js:518 | `smtpSendTest` | | | | | unread |
| PL-654 | public/app.js:522 | `renderAdmin` | | | | | unread |
| PL-655 | public/app.js:628 | `showLibreNms` | | | | | unread |
| PL-656 | public/app.js:728 | `showSaved` | | | | | unread |
| PL-657 | public/app.js:745 | `loadEnrollments` | | | | | unread |
| PL-658 | public/app.js:778 | `makeGroupRow` | | | | | unread |
| PL-659 | public/app.js:807 | `renderGroups` | | | | | unread |
| PL-660 | public/app.js:835 | `readAdForm` | | | | | unread |
| PL-661 | public/app.js:1024 | `ops` | | | | | unread |
| PL-662 | public/app.js:1025 | `showOperations` | | | | | unread |
| PL-663 | public/app.js:1062 | `renderModuleList` | | | | | unread |
| PL-664 | public/app.js:1135 | `showInstallConfirmModal` | | | | | unread |
| PL-665 | public/app.js:1167 | `onKeydown` | | | | | unread |
| PL-666 | public/app.js:1168 | `close` | | | | | unread |
| PL-667 | public/app.js:1191 | `requestAnimationFrame` | | | | | unread |
| PL-668 | public/app.js:1208 | `fmtDate` | | | | | unread |
| PL-669 | public/app.js:1210 | `renderUpdateCenter` | | | | | unread |
| PL-670 | public/app.js:1275 | `setActionStatus` | | | | | unread |
| PL-671 | public/app.js:1281 | `renderHistory` | | | | | unread |
| PL-672 | public/app.js:1286 | `historyCard` | | | | | unread |
| PL-673 | public/app.js:1328 | `renderFullHistory` | | | | | unread |
| PL-674 | public/app.js:1520 | `setAdminSection` | | | | | unread |
| PL-675 | public/app.js:1542 | `loadSysInfo` | | | | | unread |
| PL-676 | public/app.js:1585 | `fmtBak` | | | | | unread |
| PL-677 | public/app.js:1592 | `renderBackupList` | | | | | unread |
| PL-678 | public/app.js:1639 | `loadBackups` | | | | | unread |
| PL-679 | public/app.js:1730 | `loadUsers` | | | | | unread |
| PL-680 | public/app.js:1762 | `readForm` | | | | | unread |
| PL-681 | public/app.js:1775 | `fillForm` | | | | | unread |
| PL-682 | public/app.js:1787 | `setLocalUserMode` | | | | | unread |
| PL-683 | public/app.js:1814 | `clearForm` | | | | | unread |
| PL-684 | public/app.js:1911 | `renderNetworkWatch` | | | | | unread |
| PL-685 | public/app.js:1925 | `nwApi` | | | | | unread |
| PL-686 | public/app.js:1926 | `statusLabel` | | | | | unread |
| PL-687 | public/app.js:1927 | `fmtDate` | | | | | unread |
| PL-688 | public/app.js:1928 | `esc` | | | | | unread |
| PL-689 | public/app.js:1930 | `setActive` | | | | | unread |
| PL-690 | public/app.js:1939 | `renderFindingCards` | | | | | unread |
| PL-691 | public/app.js:1967 | `renderScopeTable` | | | | | unread |
| PL-692 | public/app.js:1985 | `loadScopeInto` | | | | | unread |
| PL-693 | public/app.js:1995 | `renderOverview` | | | | | unread |
| PL-694 | public/app.js:2034 | `renderSettingsBundle` | | | | | unread |
| PL-695 | public/app.js:2062 | `listFromField` | | | | | unread |
| PL-696 | public/app.js:2068 | `render` | | | | | unread |
| PL-697 | public/app.js:2096 | `wireSettings` | | | | | unread |
| PL-698 | public/app.js:2117 | `loadScopePreview` | | | | | unread |
| PL-699 | public/app.js:2137 | `checklistTabIcon` | | | | | unread |
| PL-700 | public/app.js:2140 | `renderChecklist` | | | | | unread |
| PL-701 | public/app.js:2175 | `setView` | | | | | unread |
| PL-702 | public/app.js:2202 | `formRowTemplate` | | | | | unread |
| PL-703 | public/app.js:2232 | `renderFormEditor` | | | | | unread |
| PL-704 | public/app.js:2283 | `updateTotals` | | | | | unread |
| PL-705 | public/app.js:2295 | `wireInputsForRow` | | | | | unread |
| PL-706 | public/app.js:2307 | `renderRows` | | | | | unread |
| PL-707 | public/app.js:2328 | `loadForm` | | | | | unread |
| PL-708 | public/app.js:2365 | `renderFillForm` | | | | | unread |
| PL-709 | public/app.js:2370 | `__escHtml` | | | | | unread |
| PL-710 | public/app.js:2378 | `__escAttr` | | | | | unread |
| PL-711 | public/app.js:2379 | `__normUrl` | | | | | unread |
| PL-712 | public/app.js:2472 | `rowLabel` | | | | | unread |
| PL-713 | public/app.js:2474 | `rowKey` | | | | | unread |
| PL-714 | public/app.js:2480 | `readDraft` | | | | | unread |
| PL-715 | public/app.js:2486 | `clearDraft` | | | | | unread |
| PL-716 | public/app.js:2487 | `rowNote` | | | | | unread |
| PL-717 | public/app.js:2493 | `saveDraft` | | | | | unread |
| PL-718 | public/app.js:2511 | `restoredNotes` | | | | | unread |
| PL-719 | public/app.js:2538 | `pduFmtDate` | | | | | unread |
| PL-720 | public/app.js:2543 | `pduStatusClass` | | | | | unread |
| PL-721 | public/app.js:2548 | `pduRowClass` | | | | | unread |
| PL-722 | public/app.js:2556 | `_pduRow` | | | | | unread |
| PL-723 | public/app.js:2590 | `_upsRow` | | | | | unread |
| PL-724 | public/app.js:2621 | `_pduTable` | | | | | unread |
| PL-725 | public/app.js:2637 | `_upsTable` | | | | | unread |
| PL-726 | public/app.js:2652 | `_pill` | | | | | unread |
| PL-727 | public/app.js:2657 | `operatorNoteLabel` | | | | | unread |
| PL-728 | public/app.js:2663 | `pduRenderData` | | | | | unread |
| PL-729 | public/app.js:2787 | `initPduWidget` | | | | | unread |
| PL-730 | public/app.js:2792 | `loadPduData` | | | | | unread |
| PL-731 | public/app.js:2811 | `wireControls` | | | | | unread |
| PL-732 | public/app.js:2856 | `nwStatusText` | | | | | unread |
| PL-733 | public/app.js:2864 | `renderNetworkWatchData` | | | | | unread |
| PL-734 | public/app.js:2889 | `initNetworkWatchWidget` | | | | | unread |
| PL-735 | public/app.js:2893 | `saveCurrentNote` | | | | | unread |
| PL-736 | public/app.js:2898 | `loadNetworkWatchData` | | | | | unread |
| PL-737 | public/app.js:2961 | `createSubmissionId` | | | | | unread |
| PL-738 | public/app.js:2969 | `readPendingSubmission` | | | | | unread |
| PL-739 | public/app.js:2976 | `savePendingSubmission` | | | | | unread |
| PL-740 | public/app.js:2980 | `clearPendingSubmission` | | | | | unread |
| PL-741 | public/app.js:2987 | `mayHaveBeenEmailed` | | | | | unread |
| PL-742 | public/app.js:2992 | `lookUpSubmission` | | | | | unread |
| PL-743 | public/app.js:3007 | `showRecovery` | | | | | unread |
| PL-744 | public/app.js:3011 | `recoveredText` | | | | | unread |
| PL-745 | public/app.js:3016 | `recoverPendingSubmission` | | | | | unread |
| PL-746 | public/app.js:3043 | `resumeSubmission` | | | | | unread |
| PL-747 | public/app.js:3068 | `bytesHuman` | | | | | unread |
| PL-748 | public/app.js:3076 | `escapeHtml` | | | | | unread |
| PL-749 | public/app.js:3085 | `fileKey` | | | | | unread |
| PL-750 | public/app.js:3087 | `renderEvidenceList` | | | | | unread |
| PL-751 | public/app.js:3117 | `addFiles` | | | | | unread |
| PL-752 | public/app.js:3138 | `uploadEvidenceChunked` | | | | | unread |
| PL-753 | public/app.js:3191 | `uploadAllEvidence` | | | | | unread |
| PL-754 | public/app.js:3387 | `renderHistory` | | | | | unread |
| PL-755 | public/app.js:3435 | `hasActiveFilters` | | | | | unread |
| PL-756 | public/app.js:3439 | `historyTypeKey` | | | | | unread |
| PL-757 | public/app.js:3455 | `historyTypeLabel` | | | | | unread |
| PL-758 | public/app.js:3462 | `historyFilterQuery` | | | | | unread |
| PL-759 | public/app.js:3473 | `renderItems` | | | | | unread |
| PL-760 | public/app.js:3500 | `updateInfo` | | | | | unread |
| PL-761 | public/app.js:3506 | `slicePage` | | | | | unread |
| PL-762 | public/app.js:3511 | `tryServerPage` | | | | | unread |
| PL-763 | public/app.js:3523 | `load` | | | | | unread |
| PL-764 | public/app.js:3557 | `showPage` | | | | | unread |
| PL-765 | public/app.js:3605 | `ensureTableWrap` | | | | | unread |
| PL-766 | public/app.js:3619 | `initialize` | | | | | unread |
| PL-767 | public/csrf.js:13 | `isPublicAuthMutator` | | | | | unread |
| PL-768 | public/csrf.js:23 | `init` | | | | | unread |
| PL-769 | public/csrf.js:29 | `getToken` | | | | | unread |
| PL-770 | public/csrf.js:49 | `safeFetch` | | | | | unread |
| PL-771 | public/csrf.js:75 | `getJSON` | | | | | unread |
| PL-772 | public/csrf.js:82 | `postJSON` | | | | | unread |
| PL-773 | public/csrf.js:90 | `postForm` | | | | | unread |
| PL-774 | public/csrf.js:95 | `jsonOrThrow` | | | | | unread |
| PL-775 | public/login.js:1 | `$` | | | | | unread |
| PL-776 | public/login.js:2 | `msg` | | | | | unread |
| PL-777 | public/login.js:14 | `loadBrandAndMode` | | | | | unread |
| PL-778 | public/login.js:34 | `doLogin` | | | | | unread |
| PL-779 | public/login.js:40 | `submit` | | | | | unread |
| PL-780 | public/2fa.js:1 | `$` | | | | | unread |
| PL-781 | public/2fa.js:2 | `msg` | | | | | unread |
| PL-782 | public/2fa.js:8 | `fetchSetup` | | | | | unread |
| PL-783 | public/2fa.js:18 | `enable2FA` | | | | | unread |
| PL-784 | public/2fa.js:26 | `disable2FA` | | | | | unread |
| PL-785 | public/2fa.js:38 | `run` | | | | | unread |
| PL-786 | public/2fa.js:39 | `task` | | | | | unread |
| PL-787 | public/setup.js:1 | `$` | | | | | unread |
| PL-788 | public/setup.js:2 | `show` | | | | | unread |
| PL-789 | public/setup.js:3 | `setStep` | | | | | unread |
| PL-790 | public/setup.js:13 | `msg` | | | | | unread |
| PL-791 | public/setup.js:19 | `render` | | | | | unread |
| PL-792 | public/setup.js:27 | `state` | | | | | unread |
| PL-793 | public/setup.js:44 | `fetchQR` | | | | | unread |
| PL-794 | public/setup.js:52 | `enable2FA` | | | | | unread |
| PL-795 | public/setup.js:61 | `changePwd` | | | | | unread |
| PL-796 | public/setup.js:71 | `finish` | | | | | unread |
| PL-797 | public/setup.js:93 | `handle` | | | | | unread |
| PL-798 | public/setup.js:96 | `run` | | | | | unread |
| PL-799 | public/mobile.js:3 | `throttle` | | | | | unread |
| PL-800 | public/mobile.js:5 | `enhanceTables` | | | | | unread |
| PL-801 | public/mobile.js:23 | `tabsScrollHint` | | | | | unread |
| PL-802 | public/mobile.js:26 | `update` | | | | | unread |
| PL-803 | public/mobile.js:37 | `watchNewTables` | | | | | unread |
| PL-804 | public/ux-icons.js:108 | `injectSprite` | | | | | unread |
| PL-805 | public/ux-icons.js:117 | `createIcon` | | | | | unread |
| PL-806 | public/ux-icons.js:128 | `getOverride` | | | | | unread |
| PL-807 | public/ux-icons.js:133 | `applyRule` | | | | | unread |
| PL-808 | public/ux-icons.js:142 | `isKB` | | | | | unread |
| PL-809 | public/ux-icons.js:176 | `decorateTabs` | | | | | unread |
| PL-810 | public/ux-icons.js:191 | `decorateButtons` | | | | | unread |
| PL-811 | public/ux-icons.js:205 | `decorateSearch` | | | | | unread |
| PL-812 | public/shared/js/api-client.js:4 | `readableError` | | | | | unread |
| PL-813 | public/shared/js/api-client.js:10 | `parseResponse` | | | | | unread |
| PL-814 | public/shared/js/api-client.js:25 | `request` | | | | | unread |
| PL-815 | public/shared/js/api-client.js:35 | `getJSON` | | | | | unread |
| PL-816 | public/shared/js/api-client.js:39 | `postJSON` | | | | | unread |
| PL-817 | public/shared/js/busy-manager.js:5 | `setBusy` | | | | | unread |
| PL-818 | public/shared/js/busy-manager.js:25 | `withButton` | | | | | unread |
| PL-819 | public/shared/js/error-manager.js:4 | `message` | | | | | unread |
| PL-820 | public/shared/js/error-manager.js:10 | `report` | | | | | unread |
| PL-821 | public/shared/js/session-idle.js:8 | `read` | | | | | unread |
| PL-822 | public/shared/js/session-idle.js:11 | `write` | | | | | unread |
| PL-823 | public/shared/js/session-idle.js:17 | `restart` | | | | | unread |
| PL-824 | public/shared/js/session-idle.js:19 | `clear` | | | | | unread |
| PL-825 | public/shared/js/session-idle.js:24 | `mark` | | | | | unread |
| PL-826 | public/shared/js/session-idle.js:33 | `createMonitor` | | | | | unread |
| PL-827 | public/shared/js/session-idle.js:39 | `check` | | | | | unread |
| PL-828 | public/shared/js/session-idle.js:52 | `signOut` | | | | | unread |
| PL-829 | public/shared/js/shell.js:33 | `moduleEnabled` | | | | | unread |
| PL-830 | public/shared/js/shell.js:38 | `createLink` | | | | | unread |
| PL-831 | public/shared/js/shell.js:47 | `moduleTabIcon` | | | | | unread |
| PL-832 | public/shared/js/shell.js:51 | `ensureGlobalShell` | | | | | unread |
| PL-833 | public/shared/js/shell.js:84 | `ensureMainContainer` | | | | | unread |
| PL-834 | public/shared/js/shell.js:91 | `normalizeLegacyModuleTabs` | | | | | unread |
| PL-835 | public/shared/js/shell.js:108 | `ensureSubtitle` | | | | | unread |
| PL-836 | public/shared/js/shell.js:119 | `ensureInspectIdfTabs` | | | | | unread |
| PL-837 | public/shared/js/shell.js:152 | `bootShell` | | | | | unread |
| PL-838 | public/shared/js/toast-manager.js:4 | `container` | | | | | unread |
| PL-839 | public/shared/js/toast-manager.js:20 | `show` | | | | | unread |
| PL-840 | public/system-dashboard/dashboard.js:27 | `text` | | | | | unread |
| PL-841 | public/system-dashboard/dashboard.js:31 | `formatBytes` | | | | | unread |
| PL-842 | public/system-dashboard/dashboard.js:36 | `formatUptime` | | | | | unread |
| PL-843 | public/system-dashboard/dashboard.js:43 | `setList` | | | | | unread |
| PL-844 | public/system-dashboard/dashboard.js:60 | `block` | | | | | unread |
| PL-845 | public/system-dashboard/dashboard.js:73 | `ackAlert` | | | | | unread |
| PL-846 | public/system-dashboard/dashboard.js:78 | `resolveAlert` | | | | | unread |
| PL-847 | public/system-dashboard/dashboard.js:83 | `renderAlert` | | | | | unread |
| PL-848 | public/system-dashboard/dashboard.js:102 | `showError` | | | | | unread |
| PL-849 | public/system-dashboard/dashboard.js:109 | `load` | | | | | unread |
| PL-850 | public/system-dashboard/dashboard.js:110 | `run` | | | | | unread |
| PL-851 | public/system-dashboard/dashboard.js:124 | `renderOverview` | | | | | unread |
| PL-852 | server.js:18 | `SESSION_IDLE_MINUTES`: inactividad de sesión configurable por entorno, 480 min por defecto; define la vida de la cookie y del almacén | improve | | | | read |
| PL-853 | server.js:84 | `suscripciones al bus de eventos`: auth.failed se audita como permission.denied, rate_limit.hit como bloqueo y todo module.* como éxito, con requestId y correlationId | improve | | | | read |
| PL-854 | server.js:121 | `carpetas data y uploads`: se crean al arrancar si faltan | drop | | | | read |
| PL-855 | server.js:296 | `registro del módulo core`: id, rutas, dependencia filesystem, almacenes de datos y función de salud | drop | | | | read |
| PL-856 | server.js:323 | `registro de los seis módulos`: cada uno con nombre, rutas, almacenes, límite de peticiones por minuto (4000 o 1200 en algunos), política de acceso (solo admin, roles propios, sesión Microsoft, solo admin para mutaciones) y salud, inicio y parada | improve | | | | read |
| PL-857 | server.js:443 | `proxy de confianza`: solo direcciones permitidas (por defecto el equipo mismo); se rechazan números de saltos; sin cabecera x-powered-by | keep | | | | read |
| PL-858 | server.js:446 | `identificadores de petición`: asigna requestId, correlationId y hora de inicio y los devuelve en cabeceras X-Request-Id y X-Correlation-Id | keep | | | | read |
| PL-859 | server.js:455 | `registro por petición`: al terminar guarda ruta, método, estado y duración en métricas y escribe request.completed | keep | | | | read |
| PL-860 | server.js:476 | `cabeceras de seguridad (helmet)`: marcos solo del mismo origen; CSP con default self, scripts por hash, estilos con unsafe-inline, imágenes self data blob, sin objetos, base-uri y form-action self, frame-ancestors self, sin atributos de script inline | improve | | | | read |
| PL-861 | server.js:503 | `compresión` de respuestas | keep | | | | read |
| PL-862 | server.js:506 | `límites de peticiones`: uno global, uno para el login (authLogin) y otros para descargas, API de admin y estado público | improve | | | | read |
| PL-863 | server.js:520 | `lectores de cuerpo`: JSON y formulario hasta 15 MB, salvo en rutas de módulos que traen el suyo | improve | | | | read |
| PL-864 | server.js:526 | `sesión`: cookie sid httpOnly, sameSite lax, secure automático, renovada en cada petición, guardada en un almacén SQLite propio con la caducidad por inactividad | improve | | | | read |
| PL-865 | server.js:549 | `guarda de usuario de sesión`: en cada petición relee los usuarios y si AD está activo para invalidar la sesión de un usuario borrado o cambiado | improve | | | | read |
| PL-866 | server.js:602 | `GET / y /index.html`: sin usuario van a login (o a setup si es alta inicial); con usuario sirven la SPA | keep | | | | read |
| PL-867 | server.js:618 | `/system-dashboard`: página del panel de estado solo para admin | improve | | | | read |
| PL-868 | server.js:623 | `rutas de módulos apagados por entorno`: responden 403 de módulo deshabilitado | drop | | | | read |
| PL-869 | server.js:628 | `páginas .html protegidas`: salvo login, setup, index y raíz, cualquier .html exige sesión o redirige a login | drop | | | | read |
| PL-870 | server.js:665 | `página de Printer PIN`: sus .html solo para admin aunque el servidor de estáticos las serviría a cualquier sesión (decodifica la ruta antes de comprobarla) | moved | | | | read |
| PL-871 | server.js:677 | `archivos estáticos`: caché de 7 días inmutable con etag, sin índice automático; los .html con no-cache para no servir copias viejas | improve | | | | read |
| PL-872 | server.js:705 | `/uploads públicos`: solo si EXPOSE_UPLOADS=true; sin índice ni archivos ocultos, nosniff, descarga forzada, sin caché | drop | | | | read |
| PL-873 | server.js:731 | `login.html con parámetros`: redirige a /login.html sin parámetros | drop | | | | read |
| PL-874 | server.js:739 | `rutas públicas`: /api/config y /api/auth antes de las compuertas; limitador del estado público | keep | | | | read |
| PL-875 | server.js:744 | `compuerta de acceso`: pasan sin sesión salud, auth, config, whoami, status, uploads, public, archivos js/css/svg/png/ico y login/setup; lo demás da 401 JSON en API o redirige a login y cuenta un fallo de acceso en métricas | improve | | | | read |
| PL-876 | server.js:788 | `/api/uploads`: descarga con limitador y roles fill o admin (y viewer solo para la Base de Conocimiento) mediante el entregador seguro | improve | | | | read |
| PL-877 | server.js:799 | `/api/admin y /api/history`: solo admin, con limitador; el router de actualizaciones además exige superadmin | improve | | | | read |
| PL-878 | server.js:818 | `desactivación en vivo`: si un administrador apaga un módulo en Module Management, sus rutas responden 403; no se puede montar en vivo uno que no se cargó al arrancar | improve | | | | read |
| PL-879 | server.js:835 | `roles por montaje`: formularios GET fill o admin y mutaciones admin; evidencia y envíos fill o admin; Network Watch GET y captura fill o admin, el resto admin; LibreNMS fill o admin; Base de Conocimiento GET fill, admin o viewer y mutaciones admin | moved | | | | read |
| PL-880 | server.js:881 | `montaje de módulos registrados`: monta las rutas de cada módulo registrado sin cambiar las rutas públicas existentes | drop | | | | read |
| PL-881 | server.js:1096 | `404`: JSON con requestId | keep | | | | read |
| PL-882 | server.js:1097 | `manejador de errores`: registra métrica y log; responde el estado del error y su mensaje tal cual con requestId (también en 500) | improve | | | | read |
| PL-883 | server.js:1113 | `puerto y host`: PORT (3000) y HOST (localhost) por entorno | keep | | | | read |
| PL-884 | server.js:1129 | `arranque de servicios`: carga alertas, registra la estrategia CSRF, emite system.start, inicia los módulos, el historial de métricas, la retención, la evaluación periódica de alertas y el sellado de TOTP | improve | | | | read |
| PL-885 | server.js:1153 | `parada de servicios`: detiene temporizadores, retención, evaluación, historial y módulos; emite system.stop | keep | | | | read |
| PL-886 | server.js:1163 | `arranque directo`: escucha en el puerto solo si el archivo es el principal | drop | | | | read |
| PL-887 | server.js:1172 | `errores no capturados`: registra y sigue funcionando tras unhandledRejection y uncaughtException | improve | | | | read |
| PL-888 | server.js:1181 | `exportación para pruebas`: app y utilidades internas (bases de módulos, hashes CSP) | drop | | | | read |
