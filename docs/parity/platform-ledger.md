# Function ledger: PL

Process: docs/process/PORTING.md. Verify with `node tools/ledger.mjs check <this file>`.

## Files

| File | Lines | Read ranges | State |
|---|---|---|---|
| server.js | 1182 | 1-400,401-800,801-1182 | read |
| core/adDirectoryProvider.js | 108 | 1-108 | read |
| core/adSecondFactor.js | 32 | 1-32 | read |
| core/alertEngine.js | 224 | 1-224 | read |
| core/alertStore.js | 146 | 1-146 | read |
| core/appBackup.js | 201 | 1-201 | read |
| core/auditLog.js | 138 | 1-138 | read |
| core/auth.js | 125 | 1-125 | read |
| core/authThrottle.js | 53 | 1-53 | read |
| core/csrfAdapter.js | 104 | 1-104 | read |
| core/csrfStrategy.js | 54 | 1-54 | read |
| core/dbStrategy.js | 117 | 1-117 | read |
| core/dependencyGraph.js | 51 | 1-51 | read |
| core/eventBus.js | 110 | 1-110 | read |
| core/healthChecks.js | 82 | 1-82 | read |
| core/mailProvider.js | 107 | 1-107 | read |
| core/metrics.js | 187 | 1-187 | read |
| core/metricsHistory.js | 95 | 1-95 | read |
| core/moduleFlags.js | 264 | 1-264 | read |
| core/moduleRegistry.js | 244 | 1-244 | read |
| core/moduleSettings.js | 49 | 1-49 | read |
| core/operationsSchedule.js | 188 | 1-188 | read |
| core/rateLimits.js | 61 | 1-61 | read |
| core/retentionManager.js | 150 | 1-150 | read |
| core/serviceControl.js | 12 | 1-12 | read |
| core/sessionStore.js | 217 | 1-217 | read |
| core/sessionUserGuard.js | 43 | 1-43 | read |
| core/smtp.js | 71 | 1-71 | read |
| core/sqliteAdapter.js | 90 | 1-90 | read |
| core/trustProxy.js | 41 | 1-41 | read |
| core/updateCenter/downloader.js | 58 | 1-58 | read |
| core/updateCenter/installer.js | 588 | 1-400,401-588 | read |
| core/updateCenter/manifestClient.js | 127 | 1-127 | read |
| core/updateCenter/safety.js | 111 | 1-111 | read |
| core/updateCenter/scheduledTaskLauncher.js | 353 | 1-353 | read |
| core/updateCenter/signature.js | 43 | 1-43 | read |
| core/updateCenter/store.js | 484 | 1-400,401-484 | read |
| core/updateCenter/version.js | 128 | 1-128 | read |
| routes/auth.js | 542 | 1-400,401-542 | read |
| routes/admin.js | 689 | 1-400,401-689 | read |
| routes/adminUpdates.js | 251 | 1-251 | read |
| routes/config.js | 31 | 1-31 | read |
| utils/logger.js | 184 | 1-184 | read |
| utils/crypto.js | 42 | 1-42 | read |
| utils/password.js | 35 | 1-35 | read |
| utils/totpSecret.js | 21 | 1-21 | read |
| utils/sealedValue.js | 15 | 1-15 | read |
| utils/db.js | 78 | 1-78 | read |
| utils/dataUtil.js | 123 | 1-123 | read |
| utils/validators.js | 76 | 1-76 | read |
| utils/clientIp.js | 32 | 1-32 | read |
| utils/idleMinutes.js | 15 | 1-15 | read |
| utils/auth.js | 102 | 1-102 | read |
| utils/mailUtil.js | 153 | 1-153 | read |
| utils/emailAttachmentPolicy.js | 115 | 1-115 | read |
| utils/attachmentPolicy.js | 101 | 1-101 | read |
| server/secure-uploads.js | 67 | 1-67 | read |
| scripts/build-release-zip.js | 133 | 1-133 | read |
| scripts/generate-release-key.js | 29 | 1-29 | read |
| scripts/generate-version.js | 39 | 1-39 | read |
| scripts/recover-admin.js | 32 | 1-32 | read |
| scripts/run-node-tests.js | 50 | 1-50 | read |
| scripts/smoke_system.js | 104 | 1-104 | read |
| scripts/test-sandbox.js | 120 | 1-120 | read |
| scripts/update-release-manifests.js | 98 | 1-98 | read |
| scripts/updater/backup-data.js | 41 | 1-41 | read |
| scripts/updater/run-update.ps1 | 980 | 1-400,401-800,801-980 | read |
| tools/create-local-admin.mjs | 70 | 1-70 | read |
| tools/migrate-to-sqlite.mjs | 57 | 1-57 | read |
| tools/normalize-from-kv.mjs | 5 | 1-5 | read |
| tools/prune.mjs | 317 | 1-317 | read |
| public/app.js | 3748 | 1-400,401-800,801-1200,1201-1600,1601-2000,2001-2400,2401-2800,2801-3200,3201-3600,3601-3748 | read |
| public/csrf.js | 116 | 1-116 | read |
| public/login.js | 97 | 1-97 | read |
| public/2fa.js | 47 | 1-47 | read |
| public/setup.js | 106 | 1-106 | read |
| public/mobile.js | 53 | 1-53 | read |
| public/ux-icons.js | 221 | 1-221 | read |
| public/shared/js/api-client.js | 53 | 1-53 | read |
| public/shared/js/busy-manager.js | 41 | 1-41 | read |
| public/shared/js/error-manager.js | 25 | 1-25 | read |
| public/shared/js/session-idle.js | 67 | 1-67 | read |
| public/shared/js/shell.js | 169 | 1-169 | read |
| public/shared/js/toast-manager.js | 42 | 1-42 | read |
| public/system-dashboard/dashboard.js | 163 | 1-163 | read |
| public/index.html | 63 | 1-63 | read |
| public/login.html | 49 | 1-49 | read |
| public/2fa.html | 71 | 1-71 | read |
| public/setup.html | 83 | 1-83 | read |
| public/system-dashboard/index.html | 81 | 1-81 | read |

## Functions

| ID | V7 (file:line) | What it does | Decision | Approved | V8 | Test | Status |
|---|---|---|---|---|---|---|---|
| PL-001 | server.js:112 | `retentionFiles`: lista los archivos que poda la retención: auditoría, historial de métricas y alertas (estas se compactan), cada uno con sus días por defecto — retención de auditoría y trabajos terminados como trabajo diario del worker, con días por organización | improve | eng |  |  | decided |
| PL-002 | server.js:125 | `mustStrongSecret`: termina el proceso si SESSION_SECRET falta, tiene menos de 64 caracteres o contiene chang, secret, default o test; la misma clave cifra los secretos guardados — V8 exige clave maestra de 32 bytes, separada de la sesión y rotable (APP_MASTER_KEY_PREVIOUS) | keep | eng | packages/core/src/config.ts:3 |  | implemented |
| PL-003 | server.js:137 | `getConfig`: nombre del proyecto desde data/config.json (por defecto "Checklist Pro") y estrategia de acceso fija en local — nombre y datos de la empresa por organización | keep | eng | apps/api/src/controllers/settings.ts:23 |  | implemented |
| PL-004 | server.js:145 | `getAuthUser`: usuario de la sesión o de req.user — sesión en base de datos | keep | eng | apps/api/src/sessions.ts:19 |  | implemented |
| PL-005 | server.js:149 | `getRequestId`: toma x-request-id si viene, si no genera un UUID (sin validar su forma) — V8 siempre genera el id, nunca confía en el del cliente | keep | eng | apps/api/src/app.ts:67 |  | implemented |
| PL-006 | server.js:154 | `getCorrelationId`: toma x-correlation-id, o x-request-id, o el id de la petición — el id de petición ya recorre todo; no hay segundo id | drop | eng |  |  | dropped |
| PL-007 | server.js:159 | `getInlineScriptHashes`: recorre public/ y calcula el hash sha256 de cada script inline de los .html para la política CSP, normalizando CRLF — V8 no tiene scripts inline; no hay hashes CSP que calcular | drop | eng |  |  | dropped |
| PL-008 | server.js:163 | `visit`: recorrido recursivo de carpetas dentro del cálculo de hashes de scripts inline — solo servía al cálculo de hashes | drop | eng |  |  | dropped |
| PL-009 | server.js:200 | `createInlineScriptHashProvider`: caché de hashes CSP con firma por mtime y tamaño de los .html; recalcula si cambia; ante error devuelve el último conjunto bueno — solo servía al cálculo de hashes | drop | eng |  |  | dropped |
| PL-010 | server.js:204 | `computeSignature`: firma de los .html (ruta, mtime, tamaño) para saber si hay que recalcular hashes — solo servía al cálculo de hashes | drop | eng |  |  | dropped |
| PL-011 | server.js:206 | `visit`: recorrido recursivo auxiliar de la firma — solo servía al cálculo de hashes | drop | eng |  |  | dropped |
| PL-012 | server.js:245 | `coreHealth`: estado healthy o degraded según: servidor, carpeta data y uploads con lectura y escritura, base de datos (SELECT 1) y si existe PUBLIC_BASE_URL o ALLOWED_HOSTS — hoy solo hace select 1; añadir carpeta de datos, disco libre, latido del worker y último respaldo; el público solo ve ok o degraded | improve | eng | apps/api/src/controllers/health.ts:11 |  | decided |
| PL-013 | server.js:269 | `getModuleApiBases`: bases de API de los módulos registrados distintas de /api — NestJS monta las rutas de cada módulo | drop | eng |  |  | dropped |
| PL-014 | server.js:278 | `getModuleCsrfBases`: bases (ruta o API) de cada módulo para aplicarles CSRF — el guardián único exige CSRF en toda mutación | drop | eng |  |  | dropped |
| PL-015 | server.js:285 | `isModuleApiRequest`: decide si una petición es de API de módulo para saltarse el parser JSON global (los módulos traen el suyo) — sin parser global distinto por módulo | drop | eng |  |  | dropped |
| PL-016 | server.js:307 | `logModuleFlag`: registra en el log si cada módulo está activo o no, con su variable de entorno — estado de módulos por organización en ajustes | keep | eng | packages/core/src/modules.ts:6 |  | implemented |
| PL-017 | server.js:315 | `registerEnabledModule`: monta un módulo solo si su variable de entorno lo activa; un módulo desconocido lanza error; activar uno nuevo exige reiniciar — activar o apagar un módulo sin reiniciar | keep | eng | apps/api/src/controllers/settings.ts:105 |  | implemented |
| PL-018 | server.js:558 | `csrfJsonHandler`: responde el token CSRF como csrfToken y token, sin caché — V8 entrega el token CSRF en login y en me | keep | eng | apps/api/src/guard.ts:39 |  | implemented |
| PL-019 | server.js:564 | `requireAuthenticatedForCsrf`: 401 si no hay usuario ni sesión de alta inicial (onboarding) — 401 sin sesión | keep | eng | apps/api/src/guard.ts:35 |  | implemented |
| PL-020 | server.js:571 | `GET /api/csrf`: GET /api/csrf y GET <base>/csrf de cada módulo: entregan el token a quien tenga sesión — el token llega con la sesión (me) | keep | eng | apps/api/src/controllers/auth.ts:83 |  | implemented |
| PL-021 | server.js:574 | `applyCsrfForMutations`: GET, HEAD y OPTIONS pasan; el login queda exento; toda otra mutación bajo /api y bajo las rutas de módulos valida CSRF — toda mutación exige token; lo público exige la cabecera de cliente | keep | eng | apps/api/src/guard.ts:29 |  | implemented |
| PL-022 | server.js:613 | `GET /setup.html`: sirve setup.html solo con sesión de alta inicial; si no, redirige a / — el cambio obligatorio de contraseña existe; falta el paso de 2FA, que llega con TOTP | improve | eng | apps/api/src/guard.ts:43 |  | decided |
| PL-023 | server.js:645 | `disabledModuleHandler`: 403 con JSON {code MODULE_DISABLED} para API, o una página HTML "Module disabled" para el navegador — V8 responde 404 module_disabled | keep | eng | apps/api/src/guard.ts:49 |  | implemented |
| PL-024 | server.js:672 | `safeDecodePath`: decodifica la ruta con tolerancia a errores (solo la usa la compuerta de la página de Printer PIN) — solo servía a la página de Printer PIN de V7 | drop | eng |  |  | dropped |
| PL-025 | server.js:720 | `GET /favicon.ico`: favicon desde logoWeb de data/config.json (ruta absoluta o archivo de public) o el logo de la empresa por defecto — logo y favicon por organización; hoy la organización no tiene logo | improve | eng |  |  | decided |
| PL-026 | server.js:884 | `GET /api/whoami`: modo local, nombre del proyecto, usuario de la sesión y sus grupos — me devuelve usuario, permisos, módulos y organización | keep | eng | apps/api/src/controllers/auth.ts:66 |  | implemented |
| PL-027 | server.js:893 | `GET /api/system/modules`: solo admin: lista de módulos con su salud; registra métricas de salud — la salud por módulo entra en el panel de sistema | improve | eng | apps/api/src/controllers/system.ts:17 |  | decided |
| PL-028 | server.js:908 | `GET /api/system/metrics`: solo admin: instantánea de métricas, sin caché — propongo quitar métricas propias; la salud y los registros bastan por ahora | drop | yes |  |  | dropped |
| PL-029 | server.js:916 | `GET /api/system/db-inventory`: solo admin: inventario de bases SQLite y de archivos JSON que persisten datos — V8 no tiene bases SQLite ni JSON | drop | eng |  |  | dropped |
| PL-030 | server.js:925 | `GET /api/system/csrf-strategy`: solo admin: estrategia CSRF activa y su adaptador — V8 tiene una sola estrategia CSRF | drop | eng |  |  | dropped |
| PL-031 | server.js:930 | `GET /api/system/audit-log`: solo admin: consulta la auditoría con límite, acción, módulo, resultado y desde; audita su propio acceso — ya pagina por cursor; faltan filtros de acción, módulo, resultado y fecha | improve | eng | apps/api/src/controllers/audit.ts:14 |  | decided |
| PL-032 | server.js:951 | `GET /api/system/alerts`: solo admin: lista alertas y resumen — alertas guardadas en base de datos; hoy V8 no tiene | improve | eng |  |  | decided |
| PL-033 | server.js:956 | `POST /api/system/alerts/:id/ack`: solo admin: reconoce una alerta (actor de la sesión), 404 si no existe, audita — reconocer una alerta con auditoría; V8 no tiene alertas aún | keep | eng |  |  | decided |
| PL-034 | server.js:964 | `POST /api/system/alerts/:id/resolve`: solo admin: resuelve una alerta, 404 si no existe, audita — resolver una alerta con auditoría; V8 no tiene alertas aún | keep | eng |  |  | decided |
| PL-035 | server.js:972 | `GET /api/system/metrics/history`: solo admin: historial de métricas con límite, desde y modo compacto — propongo quitar el historial de métricas propio | drop | yes |  |  | dropped |
| PL-036 | server.js:985 | `GET /api/system/retention/status`: solo admin: estado de la retención de los archivos — estado de la retención en el panel de sistema | improve | eng |  |  | decided |
| PL-037 | server.js:990 | `POST /api/system/retention/run`: solo admin: ejecuta la retención; por defecto en simulación (dryRun salvo false explícito); audita los bytes liberados — ejecutar la retención a mano, primero en simulación | improve | eng |  |  | decided |
| PL-038 | server.js:997 | `GET /api/system/dependency-graph`: solo admin: grafo de dependencias entre módulos y banderas de riesgo (módulos sin cobertura de salud) — propongo quitar el grafo de dependencias; la salud por módulo cubre su uso | drop | yes |  |  | dropped |
| PL-039 | server.js:1002 | `GET /api/system/overview`: solo admin: panel de estado con app, módulos, alertas, métricas, errores recientes, auditoría reciente, bases, riesgo de dependencias, operaciones (retención, CSRF, plan de nodemailer 8, plan de migración SQLite) y versiones — panel único: estado, alertas, auditoría reciente y salud por módulo | improve | eng | apps/api/src/controllers/system.ts:17 |  | decided |
| PL-040 | server.js:1073 | `GET /health`: 200 ok o 503 degraded con el detalle de comprobaciones; público — misma ampliación que PL-012 | improve | eng | apps/api/src/controllers/health.ts:11 |  | decided |
| PL-041 | server.js:1079 | `GET /healthz`: ok y estado del heartbeat del antiguo Ping Manager; público — el Ping Manager ya no existe; la salud la cubre PL-012 | drop | eng |  |  | dropped |
| PL-042 | server.js:1083 | `GET /readyz`: salud de cada módulo (503 si alguno está unhealthy); evalúa alertas; público — una ruta de preparación que da 503 si la base o el worker fallan | improve | eng | apps/api/src/controllers/health.ts:11 |  | decided |
| PL-043 | server.js:1120 | `sealTwoFactorSecrets`: a la hora de arrancar cifra los secretos TOTP guardados en claro (espera 1 h para que un rollback automático aún los lea); registra la cantidad — V8 cifra el secreto TOTP desde el primer día, no hay secretos en claro que migrar | drop | eng |  |  | dropped |
| PL-044 | core/adDirectoryProvider.js:15 | `resolveAdSecurity`: elige la seguridad LDAP: ldaps, starttls o none; si no hay valor válido usa none cuando ya había controlador configurado (conexiones anteriores) y ldaps si no — el inicio de sesión con Active Directory no existe en V8; se construye con LDAPS o StartTLS por organización; por defecto cifrado, nunca sin cifrar | improve | eng |  |  | decided |
| PL-045 | core/adDirectoryProvider.js:20 | `connectionFor`: arma la conexión: controlador, puerto (636 o 389), esquema ldap o ldaps, nombre de servidor TLS para StartTLS (el controlador si no es IP) y CA propia opcional — el inicio de sesión con Active Directory no existe en V8; se construye con LDAPS o StartTLS por organización | keep | eng |  |  | decided |
| PL-046 | core/adDirectoryProvider.js:40 | `openAdClient`: abre el cliente LDAP con timeouts de 20 y 10 s; con starttls hace el upgrade y cierra el socket si falla — el inicio de sesión con Active Directory no existe en V8; se construye con LDAPS o StartTLS por organización | keep | eng |  |  | decided |
| PL-047 | core/adDirectoryProvider.js:52 | `loadGlobalAdConfig`: lee la configuración global de AD desde config.json: activo, 2FA obligatorio, conexión, Base DN, usuario de enlace, contraseña de enlace descifrada y grupos permitidos — el inicio de sesión con Active Directory no existe en V8; se construye con LDAPS o StartTLS por organización | improve | eng |  |  | decided |
| PL-048 | core/adDirectoryProvider.js:65 | `assertConfigured`: falla con AD_NOT_CONFIGURED si falta controlador, Base DN, usuario o contraseña de enlace — el inicio de sesión con Active Directory no existe en V8; se construye con LDAPS o StartTLS por organización | keep | eng |  |  | decided |
| PL-049 | core/adDirectoryProvider.js:73 | `withClient`: enlaza con la cuenta de servicio, ejecuta la función y siempre cierra la sesión; admite cliente o fábrica inyectados para pruebas — el inicio de sesión con Active Directory no existe en V8; se construye con LDAPS o StartTLS por organización | keep | eng |  |  | decided |
| PL-050 | core/adDirectoryProvider.js:87 | `testConnection`: prueba la conexión: enlaza y devuelve ok con el Base DN — el inicio de sesión con Active Directory no existe en V8; se construye con LDAPS o StartTLS por organización | keep | eng |  |  | decided |
| PL-051 | core/adDirectoryProvider.js:91 | `fetchEnabledComputers`: busca todas las computadoras habilitadas bajo un Base DN (filtro: categoría computer y sin el bit de deshabilitado) con paginación de 500 y sin límite de tamaño; devuelve 12 atributos — la lectura de AD del inventario ya la hace V8 con PowerShell | moved | eng | docs/parity/inventory-functions.md:86 |  | moved |
| PL-052 | core/adSecondFactor.js:11 | `key`: normaliza el usuario a minúsculas sin espacios — V8 aún no tiene TOTP; el de AD usa el mismo almacén sellado con SecretStore | keep | eng |  |  | decided |
| PL-053 | core/adSecondFactor.js:13 | `get`: devuelve si el usuario de AD tiene autenticador y su secreto — V8 aún no tiene TOTP; el de AD usa el mismo almacén sellado con SecretStore | improve | eng |  |  | decided |
| PL-054 | core/adSecondFactor.js:18 | `set`: guarda o reemplaza el secreto TOTP de un usuario de AD, sellado, con fecha de alta — V8 aún no tiene TOTP; el de AD usa el mismo almacén sellado con SecretStore | improve | eng |  |  | decided |
| PL-055 | core/adSecondFactor.js:24 | `remove`: borra el autenticador de un usuario de AD; devuelve si existía — V8 aún no tiene TOTP; el de AD usa el mismo almacén sellado con SecretStore | keep | eng |  |  | decided |
| PL-056 | core/adSecondFactor.js:28 | `list`: lista usuarios de AD con autenticador y su fecha — V8 aún no tiene TOTP; el de AD usa el mismo almacén sellado con SecretStore | keep | eng |  |  | decided |
| PL-057 | core/alertEngine.js:9 | `nowIso`: hora actual ISO — sobra con la hora de la base de datos | drop | eng |  |  | dropped |
| PL-058 | core/alertEngine.js:13 | `normalizeSeverity`: acepta info, warning o critical; cualquier otro valor pasa a warning — V8 aún no tiene alertas; se construyen en base de datos (PL-032) | keep | eng |  |  | decided |
| PL-059 | core/alertEngine.js:17 | `raiseAlert`: levanta o actualiza una alerta por clave (módulo y título por defecto): si ya existía y estaba cerrada la reabre sin reconocimiento ni aviso previo; cuenta repeticiones; guarda evidencia saneada y la acción sugerida; persiste solo si cambió — V8 aún no tiene alertas; se construyen en base de datos (PL-032) | improve | eng |  |  | decided |
| PL-060 | core/alertEngine.js:58 | `findById`: busca una alerta por id — V8 aún no tiene alertas; se construyen en base de datos (PL-032) | keep | eng |  |  | decided |
| PL-061 | core/alertEngine.js:62 | `ackAlert`: reconoce una alerta con actor y hora; la persiste — V8 aún no tiene alertas; se construyen en base de datos (PL-032) | keep | eng |  |  | decided |
| PL-062 | core/alertEngine.js:71 | `resolveAlert`: resuelve por id o clave con actor y hora; si ya estaba resuelta no cambia nada — V8 aún no tiene alertas; se construyen en base de datos (PL-032) | keep | eng |  |  | decided |
| PL-063 | core/alertEngine.js:82 | `markNotified`: marca que se avisó de la alerta y la persiste — V8 aún no tiene alertas; se construyen en base de datos (PL-032) | improve | eng |  |  | decided |
| PL-064 | core/alertEngine.js:90 | `listAlerts`: lista alertas por estado, la más reciente primero — V8 aún no tiene alertas; se construyen en base de datos (PL-032) | keep | eng |  |  | decided |
| PL-065 | core/alertEngine.js:96 | `getSummary`: resumen: total, activas, críticas y avisos activos — V8 aún no tiene alertas; se construyen en base de datos (PL-032) | keep | eng |  |  | decided |
| PL-066 | core/alertEngine.js:106 | `evaluate`: evalúa las condiciones: readiness no sana (crítica), cada módulo no sano (crítica), 10 o más fallos de acceso, 10 o más bloqueos por límite, 10 o más peticiones lentas y memoria RSS sobre MEMORY_ALERT_RSS_BYTES (1 GiB por defecto); resuelve las que ya no se cumplen solo si esa evaluación las miró — V8 aún no tiene alertas; se construyen en base de datos (PL-032) | improve | eng |  |  | decided |
| PL-067 | core/alertEngine.js:197 | `resetForTests`: vacía las alertas en memoria para pruebas — solo servía a pruebas del almacén en memoria | drop | eng |  |  | dropped |
| PL-068 | core/alertEngine.js:201 | `loadFromStore`: carga las alertas vigentes del almacén al arrancar — V8 aún no tiene alertas; se construyen en base de datos (PL-032) | improve | eng |  |  | decided |
| PL-069 | core/alertEngine.js:209 | `persistenceStatus`: estado del almacén de alertas — V8 aún no tiene alertas; se construyen en base de datos (PL-032) | keep | eng |  |  | decided |
| PL-070 | core/alertStore.js:12 | `ensureDir`: crea la carpeta logs si falta — ya no hay archivo alerts.jsonl | drop | eng |  |  | dropped |
| PL-071 | core/alertStore.js:16 | `safeAlert`: deja de cada alerta solo los campos permitidos y los sanea (sin secretos) — las alertas se guardan sin secretos | keep | eng |  |  | decided |
| PL-072 | core/alertStore.js:38 | `append`: agrega un registro (operación, hora, alerta) al archivo alerts.jsonl; si falla marca el almacén degradado y registra el error sin romper la petición — las alertas viven en una tabla; no hay archivo jsonl, ni compactación, ni estado degradado del archivo | drop | eng |  |  | dropped |
| PL-073 | core/alertStore.js:57 | `saveCreated`: registra la creación de una alerta — las alertas viven en una tabla; no hay archivo jsonl, ni compactación, ni estado degradado del archivo | drop | eng |  |  | dropped |
| PL-074 | core/alertStore.js:61 | `saveUpdated`: registra una actualización — las alertas viven en una tabla; no hay archivo jsonl, ni compactación, ni estado degradado del archivo | drop | eng |  |  | dropped |
| PL-075 | core/alertStore.js:65 | `saveAcknowledged`: registra un reconocimiento — las alertas viven en una tabla; no hay archivo jsonl, ni compactación, ni estado degradado del archivo | drop | eng |  |  | dropped |
| PL-076 | core/alertStore.js:69 | `saveResolved`: registra una resolución — las alertas viven en una tabla; no hay archivo jsonl, ni compactación, ni estado degradado del archivo | drop | eng |  |  | dropped |
| PL-077 | core/alertStore.js:73 | `loadCurrent`: lee el archivo y se queda con el último registro de cada clave; líneas rotas se ignoran; si falla marca degradado — las alertas viven en una tabla; no hay archivo jsonl, ni compactación, ni estado degradado del archivo | drop | eng |  |  | dropped |
| PL-078 | core/alertStore.js:95 | `compact`: reescribe el archivo solo con las alertas vigentes mediante archivo temporal y renombrado; devuelve cuántas — las alertas viven en una tabla; no hay archivo jsonl, ni compactación, ni estado degradado del archivo | drop | eng |  |  | dropped |
| PL-079 | core/alertStore.js:118 | `status`: ruta, si está degradado, último error y tamaño — las alertas viven en una tabla; no hay archivo jsonl, ni compactación, ni estado degradado del archivo | drop | eng |  |  | dropped |
| PL-080 | core/alertStore.js:131 | `setStorePathForTests`: cambia la ruta del almacén para pruebas — solo servía a pruebas | drop | eng |  |  | dropped |
| PL-081 | core/appBackup.js:17 | `getBackupSources`: define qué entra en la copia: 7 bases SQLite (la principal es obligatoria), 8 archivos de configuración y historial, y 6 carpetas (documentos de vulnerabilidades, trabajos de inventario, subidas de IDF, PDFs, ZIPs, KB); las rutas de varias bases se pueden mover por variables de entorno — V8 copia la base con pg_dump; la copia también debe incluir las carpetas de subidas | improve | eng | packages/ops/src/backup.ts:26 |  | decided |
| PL-082 | core/appBackup.js:18 | `at`: arma una ruta dentro de la raíz de la aplicación — V8 no necesita rutas SQLite configurables | drop | eng |  |  | dropped |
| PL-083 | core/appBackup.js:19 | `override`: usa la ruta indicada por entorno (relativa a la raíz) o la de siempre — V8 no necesita rutas SQLite configurables | drop | eng |  |  | dropped |
| PL-084 | core/appBackup.js:47 | `copyDatabase`: copia una base SQLite con la API de copia en línea de SQLite, sin dejar archivos -wal viejos — V8 no tiene SQLite | drop | eng |  |  | dropped |
| PL-085 | core/appBackup.js:56 | `assertDatabaseIntact`: comprueba la integridad de una base (quick_check) y falla si no es ok — comprobar que el volcado se lee con pg_restore --list antes de darlo por bueno | improve | eng | packages/ops/src/backup.ts:26 |  | decided |
| PL-086 | core/appBackup.js:66 | `zipDirectory`: comprime una carpeta en un zip (nivel 6) — las carpetas de subidas viajan comprimidas junto al volcado | keep | eng |  |  | decided |
| PL-087 | core/appBackup.js:82 | `createBackup`: crea el zip: copia cada base y verifica su integridad, copia archivos y carpetas a una carpeta temporal, escribe manifest.json (fecha, versión, resultados); si falta una fuente obligatoria o una existente no se puede copiar, falla todo con BACKUP_INCOMPLETE y borra el zip; siempre borra la carpeta temporal — una copia incompleta no se marca como buena | improve | eng | packages/ops/src/backup.ts:26 |  | decided |
| PL-088 | core/appBackup.js:87 | `collect`: registra el resultado de cada fuente: inexistente, copiada o con error — resultado por fuente en el informe de la copia | keep | eng |  |  | decided |
| PL-089 | core/appBackup.js:104 | `copyAndCheck`: copia una base y comprueba su integridad — sin SQLite | drop | eng |  |  | dropped |
| PL-090 | core/appBackup.js:136 | `replaceDirectory`: reemplaza una carpeta por completo con lo que trae la copia (sin mezclar archivos creados después): copia a .restoring, mueve la actual a .replaced, renombra y deshace si falla — reemplazar la carpeta entera al restaurar, sin mezclar archivos nuevos | keep | eng |  |  | decided |
| PL-091 | core/appBackup.js:158 | `restoreBackup`: restaura: descomprime en una carpeta temporal, comprueba la integridad de todas las bases ANTES de escribir nada (BACKUP_DAMAGED si alguna está dañada), y luego aplica bases, archivos y carpetas; devuelve restaurados, omitidos y fallidos — restaurar comprobando antes de escribir; hoy V8 restaura el volcado, falta la comprobación previa y las carpetas | improve | eng | packages/ops/src/backup.ts:72 |  | decided |
| PL-092 | core/appBackup.js:164 | `apply`: aplica una fuente de la copia a su destino; si no está en el zip la omite; los errores se acumulan — cada fuente se aplica y los errores se acumulan | keep | eng |  |  | decided |
| PL-093 | core/auditLog.js:15 | `ensureDir`: crea la carpeta de logs si falta — la auditoría vive en base de datos | drop | eng |  |  | dropped |
| PL-094 | core/auditLog.js:19 | `safeActor`: describe quién actuó: usuario con id, nombre; o anónimo — V8 guarda el actor como correo | keep | eng | packages/core/src/audit.ts:3 |  | implemented |
| PL-095 | core/auditLog.js:29 | `safeIp`: guarda de la IP solo un hash sha256 (24 caracteres) y el prefijo /24 para IPv4 — V8 no guarda la IP; guardar solo su hash | improve | eng |  |  | decided |
| PL-096 | core/auditLog.js:38 | `record`: agrega un evento de auditoría: hora, requestId, correlationId, actor, acción, módulo, destino (URL saneada), resultado, IP hasheada y metadatos saneados; falla si no hay acción; escribe en audit.jsonl — V8 ya audita acción, destino y requestId; faltan módulo, resultado e IP hasheada | improve | eng | packages/core/src/audit.ts:13 |  | decided |
| PL-097 | core/auditLog.js:58 | `parseLine`: interpreta una línea JSON; si está rota la ignora — sin archivo jsonl; la auditoría es una tabla | drop | eng |  |  | dropped |
| PL-098 | core/auditLog.js:67 | `logFiles`: lista el archivo actual y los rotados (.rotated) del más nuevo al más viejo — sin archivo jsonl; la auditoría es una tabla | drop | eng |  |  | dropped |
| PL-099 | core/auditLog.js:77 | `linesFromEnd`: lee un archivo de atrás hacia adelante por bloques de 64 KB sin cargarlo entero — sin archivo jsonl; la auditoría es una tabla | drop | eng |  |  | dropped |
| PL-100 | core/auditLog.js:102 | `query`: consulta eventos con límite (1 a 500, 100 por defecto), desde, acción, módulo y resultado; se detiene al pasar de la fecha — ver PL-031 | improve | eng | apps/api/src/controllers/audit.ts:14 |  | decided |
| PL-101 | core/auditLog.js:121 | `setLogPathForTests`: cambia la ruta del log para pruebas — sin archivo jsonl; la auditoría es una tabla | drop | eng |  |  | dropped |
| PL-102 | core/auditLog.js:125 | `status`: ruta y tamaño del archivo de auditoría — no hay archivo de auditoría | drop | eng |  |  | dropped |
| PL-103 | core/auth.js:7 | `wantsJson`: decide si responder JSON: ruta /api/ o el navegador acepta JSON antes que HTML — V8 solo responde JSON | drop | eng |  |  | dropped |
| PL-104 | core/auth.js:11 | `getNormalizedUser`: usuario normalizado: grupos normalizados e isAdmin si es admin por bandera, rol o grupo admin — la sesión trae los permisos efectivos | drop | eng |  |  | dropped |
| PL-105 | core/auth.js:21 | `requireAuth`: 401 si no hay usuario; cuenta el fallo en métricas y el log — 401 sin sesión | keep | eng | apps/api/src/guard.ts:35 |  | implemented |
| PL-106 | core/auth.js:31 | `requireRole`: exige que el usuario tenga alguno de los grupos pedidos (se lanza error si no se da ninguno); 401 sin sesión y 403 si no coincide; cuenta fallos en métricas y log y los accesos permitidos — V8 pide un permiso, no un rol | keep | eng | apps/api/src/guard.ts:45 |  | implemented |
| PL-107 | core/auth.js:53 | `allowRoles`: alias de requireRole — se pide un permiso, no un rol de admin | drop | eng |  |  | dropped |
| PL-108 | core/auth.js:57 | `requireAdmin`: exige admin (bandera, rol o grupo); responde en JSON o texto según el cliente — se pide un permiso, no un rol de admin | drop | eng |  |  | dropped |
| PL-109 | core/auth.js:80 | `isSuperAdminUser`: superadmin: admin cuyo usuario está en la lista SUPERADMIN_USERS del entorno; si la lista está vacía nadie lo es — V8 usa settings.manage para actualizar; separar un permiso system.update | improve | eng | apps/api/src/controllers/system.ts:47 |  | decided |
| PL-110 | core/auth.js:93 | `requireSuperAdmin`: exige superadmin (401 o 403 con requestId); protege el Update Center — V8 usa settings.manage para actualizar; separar un permiso system.update | improve | eng | apps/api/src/controllers/system.ts:47 |  | decided |
| PL-111 | core/auth.js:106 | `allowPublicRoute`: decide si una ruta es pública por texto, prefijo o expresión regular — lo público se marca con @Public | drop | eng |  |  | dropped |
| PL-112 | core/authThrottle.js:18 | `keys`: claves de conteo: por cliente y cuenta, por cuenta y por cliente — V8 cuenta fallos por correo e IP; faltan los tres contadores de V7 y que un acierto no reinicie el del cliente | improve | eng | apps/api/src/controllers/auth.ts:31 |  | decided |
| PL-113 | core/authThrottle.js:23 | `check`: bloquea si cualquiera de los tres contadores llegó al máximo; devuelve segundos de espera; borra los vencidos — V8 cuenta fallos por correo e IP; faltan los tres contadores de V7 y que un acierto no reinicie el del cliente | improve | eng | apps/api/src/controllers/auth.ts:31 |  | decided |
| PL-114 | core/authThrottle.js:34 | `fail`: suma un fallo a los tres contadores con su ventana — V8 cuenta fallos por correo e IP; faltan los tres contadores de V7 y que un acierto no reinicie el del cliente | improve | eng | apps/api/src/controllers/auth.ts:31 |  | decided |
| PL-115 | core/authThrottle.js:44 | `succeed`: un acceso correcto limpia cliente+cuenta y cuenta, pero NO el contador del cliente (para que una clave válida no reinicie los intentos contra otras cuentas) — V8 cuenta fallos por correo e IP; faltan los tres contadores de V7 y que un acierto no reinicie el del cliente | improve | eng | apps/api/src/controllers/auth.ts:31 |  | decided |
| PL-116 | core/authThrottle.js:49 | `reset`: borra todos los contadores (pruebas) — solo para pruebas | drop | eng |  |  | dropped |
| PL-117 | core/csrfAdapter.js:8 | `getMode`: modo de CSRF: siempre sesión — solo hay modo sesión | drop | eng |  |  | dropped |
| PL-118 | core/csrfAdapter.js:12 | `ensureSessionSecret`: crea el secreto CSRF de la sesión si no existe; error 500 si no hay sesión — token CSRF aleatorio por sesión comparado en tiempo constante | keep | eng | apps/api/src/guard.ts:40 |  | implemented |
| PL-119 | core/csrfAdapter.js:24 | `createSessionToken`: crea un token firmado con el secreto de la sesión — token CSRF aleatorio por sesión comparado en tiempo constante | keep | eng | apps/api/src/guard.ts:40 |  | implemented |
| PL-120 | core/csrfAdapter.js:28 | `verifySessionToken`: verifica un token contra el secreto de la sesión; falso si falta — token CSRF aleatorio por sesión comparado en tiempo constante | keep | eng | apps/api/src/guard.ts:40 |  | implemented |
| PL-121 | core/csrfAdapter.js:35 | `getSubmittedToken`: toma el token de la cabecera x-csrf-token, del cuerpo (_csrf) o de la consulta (_csrf) — V8 acepta el token solo por cabecera | improve | eng | apps/api/src/guard.ts:39 |  | implemented |
| PL-122 | core/csrfAdapter.js:39 | `installToken`: instala el token en la petición — sin middleware de Express | drop | eng |  |  | dropped |
| PL-123 | core/csrfAdapter.js:43 | `tokenMiddleware`: middleware que añade req.csrfToken() — sin middleware de Express | drop | eng |  |  | dropped |
| PL-124 | core/csrfAdapter.js:54 | `mutationMiddleware`: middleware que exige un token válido o responde 403 EBADCSRFTOKEN — 403 csrf | keep | eng | apps/api/src/guard.ts:40 |  | implemented |
| PL-125 | core/csrfAdapter.js:67 | `handleFailure`: si el fallo es de CSRF cuenta la métrica, emite el evento, registra y responde 403 en JSON o texto — 403 csrf | keep | eng | apps/api/src/guard.ts:40 |  | implemented |
| PL-126 | core/csrfAdapter.js:78 | `status`: describe la configuración (paquete csrf, cabecera X-CSRF-Token, contrato {csrfToken, token}) — descripción y estrategias que V8 no necesita | drop | eng |  |  | dropped |
| PL-127 | core/csrfAdapter.js:89 | `startupLog`: registra el modo al arrancar — descripción y estrategias que V8 no necesita | drop | eng |  |  | dropped |
| PL-128 | core/csrfStrategy.js:5 | `getEnabledModuleApiBases`: lista las bases de API de los módulos activos — descripción y estrategias que V8 no necesita | drop | eng |  |  | dropped |
| PL-129 | core/csrfStrategy.js:46 | `getCsrfStrategy`: devuelve la descripción de la estrategia CSRF y sus riesgos y pruebas requeridas (documentación en código para el panel de admin) — descripción y estrategias que V8 no necesita | drop | eng |  |  | dropped |
| PL-130 | core/dbStrategy.js:58 | `applyBetterSqlitePragmas`: aplica a una base SQLite: espera de 5 s ante bloqueo, modo WAL y claves foráneas activas; opcional synchronous — sin SQLite ni JSON | drop | eng |  |  | dropped |
| PL-131 | core/dbStrategy.js:65 | `betterSqliteHealth`: comprueba una base: SELECT 1, modo de journal y claves foráneas — sin SQLite ni JSON | drop | eng |  |  | dropped |
| PL-132 | core/dbStrategy.js:76 | `withRetry`: reintenta hasta 2 veces con espera creciente de 25 ms si SQLite responde BUSY o LOCKED — sin SQLite ni JSON | drop | eng |  |  | dropped |
| PL-133 | core/dbStrategy.js:92 | `jsonPersistenceInventory`: lista los 10 archivos JSON que guardan datos (config, usuarios, formulario, historial, IP, Network Watch, heartbeat, KB) con la advertencia de que no hay bloqueo entre procesos — sin SQLite ni JSON | drop | eng |  |  | dropped |
| PL-134 | core/dependencyGraph.js:3 | `addNode`: agrega un nodo al grafo si no existe — el grafo de dependencias se quitó (PL-038) | drop | eng |  |  | dropped |
| PL-135 | core/dependencyGraph.js:8 | `buildDependencyGraph`: arma el grafo de módulos: dependencias, opcionales, externas (marcadas como que requieren cobertura de salud) y almacenes de datos; lista las externas sin cobertura de salud — el grafo de dependencias se quitó (PL-038) | drop | eng |  |  | dropped |
| PL-136 | core/eventBus.js:8 | `normalizeEventName`: valida el nombre del evento (obligatorio, máximo 120 caracteres) — el bus de eventos solo alimentaba métricas y registro; los módulos de V8 no se llaman entre sí | drop | eng |  |  | dropped |
| PL-137 | core/eventBus.js:14 | `matches`: un patrón coincide si es igual o termina en * y es prefijo del evento — el bus de eventos solo alimentaba métricas y registro; los módulos de V8 no se llaman entre sí | drop | eng |  |  | dropped |
| PL-138 | core/eventBus.js:20 | `listHandlers`: devuelve los manejadores cuyos patrones coinciden — el bus de eventos solo alimentaba métricas y registro; los módulos de V8 no se llaman entre sí | drop | eng |  |  | dropped |
| PL-139 | core/eventBus.js:29 | `updateMetrics`: cuenta en métricas los eventos auth.failed, rate_limit.hit, job.failed, request.slow, cualquiera que termine en .failed y los cambios de salud por módulo; nunca bloquea la entrega — el bus de eventos solo alimentaba métricas y registro; los módulos de V8 no se llaman entre sí | drop | eng |  |  | dropped |
| PL-140 | core/eventBus.js:51 | `emit`: emite un evento: sanea la carga, cuenta métricas, registra event.emit y entrega a cada manejador sin esperar; un fallo del manejador se registra y cuenta como error; devuelve cuántos recibieron — el bus de eventos solo alimentaba métricas y registro; los módulos de V8 no se llaman entre sí | drop | eng |  |  | dropped |
| PL-141 | core/eventBus.js:84 | `subscribe`: suscribe un manejador a un evento o patrón; devuelve la función para cancelar — el bus de eventos solo alimentaba métricas y registro; los módulos de V8 no se llaman entre sí | drop | eng |  |  | dropped |
| PL-142 | core/eventBus.js:92 | `unsubscribe`: cancela una suscripción — el bus de eventos solo alimentaba métricas y registro; los módulos de V8 no se llaman entre sí | drop | eng |  |  | dropped |
| PL-143 | core/eventBus.js:101 | `resetForTests`: vacía los manejadores para pruebas — el bus de eventos solo alimentaba métricas y registro; los módulos de V8 no se llaman entre sí | drop | eng |  |  | dropped |
| PL-144 | core/healthChecks.js:3 | `nowIso`: hora actual ISO — sobra | drop | eng |  |  | dropped |
| PL-145 | core/healthChecks.js:7 | `createCachedCheck`: crea una comprobación de salud con caché (15 s por defecto) y tiempo máximo (1 s): guarda último éxito, último fallo y fallos consecutivos; si falla o excede el tiempo responde unhealthy con el error — comprobaciones con caché y tiempo máximo para la salud ampliada (PL-012) | improve | eng | apps/api/src/controllers/health.ts:11 |  | decided |
| PL-146 | core/healthChecks.js:15 | `run`: ejecuta la comprobación con límite de tiempo y llena el resultado en caché — comprobaciones con caché y tiempo máximo para la salud ampliada (PL-012) | improve | eng | apps/api/src/controllers/health.ts:11 |  | decided |
| PL-147 | core/healthChecks.js:66 | `statusFromChecks`: estado global de un árbol de comprobaciones: unhealthy si alguna lo es, degraded si alguna es degraded o unknown, si no healthy — estado global a partir de las comprobaciones, para PL-012 | keep | eng | apps/api/src/controllers/health.ts:11 |  | decided |
| PL-148 | core/healthChecks.js:68 | `visit`: recorre el árbol de comprobaciones recogiendo los estados — estado global a partir de las comprobaciones, para PL-012 | keep | eng | apps/api/src/controllers/health.ts:11 |  | decided |
| PL-149 | core/mailProvider.js:7 | `redactConfig`: devuelve la configuración SMTP sin secretos — V8 nunca devuelve la contraseña SMTP | keep | eng | apps/api/src/controllers/settings.ts:38 |  | implemented |
| PL-150 | core/mailProvider.js:11 | `normalize`: normaliza la configuración SMTP aceptando varios nombres de campo (host, usuario, contraseña, puerto 587 por defecto, secure si 465, certificados autofirmados, nombre EHLO por entorno) — V8 valida los ajustes SMTP con Zod | drop | eng |  |  | dropped |
| PL-151 | core/mailProvider.js:27 | `buildTransportOptions`: arma las opciones de nodemailer: autenticación si hay usuario y contraseña, TLS obligatorio si no es secure, tiempos de conexión 15 s, saludo 15 s y socket 20 s por entorno, rechazo de certificados no válidos salvo que se permita — transporte con tiempos máximos y tres modos de seguridad | keep | eng | packages/mailer/src/index.ts:26 |  | implemented |
| PL-152 | core/mailProvider.js:43 | `createTransport`: crea el transporte de nodemailer, aceptando opciones ya armadas — transporte con tiempos máximos y tres modos de seguridad | keep | eng | packages/mailer/src/index.ts:26 |  | implemented |
| PL-153 | core/mailProvider.js:50 | `verifyTransport`: verifica la conexión SMTP con límite de tiempo (5 s); configuración inválida da SMTP_CONFIG_INVALID — prueba de conexión SMTP | keep | eng | apps/api/src/controllers/settings.ts:85 |  | implemented |
| PL-154 | core/mailProvider.js:60 | `sendMail`: envía un mensaje: valida configuración, cuenta métrica de éxito o fallo, emite smtp.failed y registra sin secretos; devuelve ok, id del mensaje, aceptados, rechazados y respuesta, o SMTP_SEND_FAILED — V8 ya devuelve aceptados y rechazados; el fallo de envío debe levantar una alerta | improve | eng | packages/mailer/src/index.ts:26 |  | decided |
| PL-155 | core/mailProvider.js:83 | `smokeTest`: prueba rápida equivalente a verificar — sobra | drop | eng |  |  | dropped |
| PL-156 | core/mailProvider.js:87 | `nodemailerUpgradePlan`: plan de actualización de nodemailer con archivos afectados y pruebas necesarias (texto mostrado en el panel de estado) — sobra | drop | eng |  |  | dropped |
| PL-157 | core/metrics.js:26 | `sanitizeRoute`: quita parámetros de la ruta y cambia números y ids hexadecimales por :id para agrupar — las métricas propias se quitaron (PL-028) | drop | yes |  |  | dropped |
| PL-158 | core/metrics.js:33 | `inferModuleId`: deduce el módulo por el prefijo de la ruta (cuatro módulos conocidos, el resto core) — las métricas propias se quitaron (PL-028) | drop | yes |  |  | dropped |
| PL-159 | core/metrics.js:42 | `incrementMap`: suma uno a un contador de un mapa — las métricas propias se quitaron (PL-028) | drop | yes |  |  | dropped |
| PL-160 | core/metrics.js:47 | `pushLimited`: agrega a una lista con tope — las métricas propias se quitaron (PL-028) | drop | yes |  |  | dropped |
| PL-161 | core/metrics.js:52 | `recordRequest`: registra una petición: total, por ruta y método, por estado y por módulo; si pasa de SLOW_REQUEST_MS (1 s) la guarda como lenta (máximo 100) y emite request.slow — las métricas propias se quitaron (PL-028) | drop | yes |  |  | dropped |
| PL-162 | core/metrics.js:76 | `recordAuthFailure`: cuenta un fallo de acceso, lo anota como error y emite auth.failed — las métricas propias se quitaron (PL-028) | drop | yes |  |  | dropped |
| PL-163 | core/metrics.js:83 | `recordRateLimit`: cuenta un bloqueo por límite, lo anota como error y emite rate_limit.hit — las métricas propias se quitaron (PL-028) | drop | yes |  |  | dropped |
| PL-164 | core/metrics.js:90 | `recordBackgroundJobFailure`: cuenta un fallo de trabajo en segundo plano y emite job.failed — las métricas propias se quitaron (PL-028) | drop | yes |  |  | dropped |
| PL-165 | core/metrics.js:96 | `recordError`: guarda un error reciente (máximo 100) con módulo, evento, ruta, ids, estado y mensaje — las métricas propias se quitaron (PL-028) | drop | yes |  |  | dropped |
| PL-166 | core/metrics.js:109 | `recordModuleHealth`: guarda el estado de salud de cada módulo — las métricas propias se quitaron (PL-028) | drop | yes |  |  | dropped |
| PL-167 | core/metrics.js:119 | `incrementEventCounter`: incrementa un contador de evento — las métricas propias se quitaron (PL-028) | drop | yes |  |  | dropped |
| PL-168 | core/metrics.js:123 | `emitEvent`: emite un evento al bus sin romper si falla — sobra al quitar las métricas | drop | eng |  |  | dropped |
| PL-169 | core/metrics.js:129 | `mapToObject`: convierte un mapa en objeto ordenado — sobra al quitar las métricas | drop | eng |  |  | dropped |
| PL-170 | core/metrics.js:133 | `snapshot`: instantánea: inicio, tiempo activo, memoria, peticiones, lentas, fallos, errores, salud por módulo y contadores — las métricas propias se quitaron (PL-028) | drop | yes |  |  | dropped |
| PL-171 | core/metrics.js:160 | `resetForTests`: reinicia contadores para pruebas — sobra al quitar las métricas | drop | eng |  |  | dropped |
| PL-172 | core/metricsHistory.js:14 | `ensureDir`: crea la carpeta de logs — el historial de métricas se quitó (PL-035) | drop | yes |  |  | dropped |
| PL-173 | core/metricsHistory.js:18 | `compactSnapshot`: resume una instantánea: hora, tiempo activo, memoria, total de peticiones, de errores, bloqueos, resumen de salud y alertas activas — el historial de métricas se quitó (PL-035) | drop | yes |  |  | dropped |
| PL-174 | core/metricsHistory.js:32 | `writeSnapshot`: agrega una línea al archivo metrics-history.jsonl — el historial de métricas se quitó (PL-035) | drop | yes |  |  | dropped |
| PL-175 | core/metricsHistory.js:40 | `start`: arranca un temporizador (cada 60 s por entorno) que escribe una instantánea; los errores se ignoran — el historial de métricas se quitó (PL-035) | drop | yes |  |  | dropped |
| PL-176 | core/metricsHistory.js:53 | `stop`: detiene el temporizador — el historial de métricas se quitó (PL-035) | drop | yes |  |  | dropped |
| PL-177 | core/metricsHistory.js:59 | `status`: si corre, última instantánea, ruta y tamaño — el historial de métricas se quitó (PL-035) | drop | yes |  |  | dropped |
| PL-178 | core/metricsHistory.js:67 | `query`: lee todo el archivo, filtra por fecha, toma las últimas hasta 1000 y las devuelve de la más nueva a la más vieja (carga el archivo completo en memoria) — el historial de métricas se quitó (PL-035) | drop | yes |  |  | dropped |
| PL-179 | core/metricsHistory.js:84 | `setHistoryPathForTests`: cambia la ruta para pruebas — el historial de métricas se quitó (PL-035) | drop | yes |  |  | dropped |
| PL-180 | core/moduleFlags.js:126 | `envFlag`: lee una variable de entorno booleana (true, 1, yes, on, enabled y sus contrarios); si falta o es inválida usa el valor por defecto y avisa por consola — los módulos se activan por organización, no por variables de entorno | drop | eng |  |  | dropped |
| PL-181 | core/moduleFlags.js:138 | `getModuleDefinition`: busca la definición de un módulo por id — los módulos se activan por organización, no por variables de entorno | drop | eng |  |  | dropped |
| PL-182 | core/moduleFlags.js:147 | `moduleBasePaths`: devuelve todas las rutas que posee un módulo (basePaths si existe, si no basePath) — los módulos se activan por organización, no por variables de entorno | drop | eng |  |  | dropped |
| PL-183 | core/moduleFlags.js:161 | `isModuleEnabled`: un módulo está activo al arrancar según su variable de entorno; solo decide si se carga o no — el estado del módulo se lee de los ajustes de la organización | keep | eng | packages/core/src/modules.ts:6 |  | implemented |
| PL-184 | core/moduleFlags.js:176 | `isModuleLiveEnabled`: estado en vivo: activo al arrancar Y sin apagado por el administrador; un apagado solo puede reducir, nunca activar un módulo no cargado — el estado del módulo se lee de los ajustes de la organización | keep | eng | packages/core/src/modules.ts:6 |  | implemented |
| PL-185 | core/moduleFlags.js:189 | `requiresModuleRestart`: indica que activar un módulo que no se cargó al arrancar exige reiniciar el servicio — en V8 activar un módulo no necesita reiniciar | drop | eng |  |  | dropped |
| PL-186 | core/moduleFlags.js:196 | `getModuleFlags`: lista los módulos con su estado de arranque y rutas públicas — los módulos se activan por organización, no por variables de entorno | drop | eng |  |  | dropped |
| PL-187 | core/moduleFlags.js:204 | `getDisabledModuleBasePaths`: rutas base de los módulos apagados al arrancar — los módulos se activan por organización, no por variables de entorno | drop | eng |  |  | dropped |
| PL-188 | core/moduleFlags.js:210 | `getDisabledModuleRoutes`: rutas (base y públicas) de módulos apagados al arrancar, sin repetir — los módulos se activan por organización, no por variables de entorno | drop | eng |  |  | dropped |
| PL-189 | core/moduleFlags.js:222 | `getEnabledModulePublicConfig`: mapa de módulos activos en vivo con su clave pública para el menú del navegador (alimenta /api/config/public) — me devuelve los módulos activos | keep | eng | apps/api/src/controllers/auth.ts:78 |  | implemented |
| PL-190 | core/moduleFlags.js:232 | `getModuleFlagsLive`: lista completa para Admin > Module Management: estado al arrancar, en vivo, apagado guardado (quién y cuándo) y si requiere reinicio — lista de módulos con su estado para el administrador | keep | eng | apps/api/src/controllers/settings.ts:99 |  | implemented |
| PL-191 | core/moduleRegistry.js:6 | `nowIso`: hora actual ISO — sobra | drop | eng |  |  | dropped |
| PL-192 | core/moduleRegistry.js:10 | `normalizeStatus`: estados válidos healthy, degraded, unhealthy, unknown; cualquier otro es unknown — para la salud ampliada (PL-012) | keep | eng | apps/api/src/controllers/health.ts:11 |  | decided |
| PL-193 | core/moduleRegistry.js:15 | `normalizeHealth`: normaliza la salud de un módulo: id, nombre, rutas, estado, comprobaciones, detalle y hora — para la salud ampliada (PL-012) | keep | eng | apps/api/src/controllers/health.ts:11 |  | decided |
| PL-194 | core/moduleRegistry.js:29 | `aggregateStatus`: estado global: unhealthy si alguno lo es; degraded si alguno es degraded o unknown; si no healthy — para la salud ampliada (PL-012) | keep | eng | apps/api/src/controllers/health.ts:11 |  | decided |
| PL-195 | core/moduleRegistry.js:37 | `validateModule`: valida la definición de un módulo: objeto, id y nombre en texto, y funciones mount, health, start y stop si existen — el manifiesto de módulo está tipado en TypeScript | drop | eng |  |  | dropped |
| PL-196 | core/moduleRegistry.js:61 | `withTimeout`: limita una promesa a un tiempo máximo y falla con el nombre de la operación — para la salud ampliada (PL-012) | keep | eng | apps/api/src/controllers/health.ts:11 |  | decided |
| PL-197 | core/moduleRegistry.js:74 | `createModuleRegistry`: crea el registro de módulos con tiempo máximo de 2,5 s por operación y un registrador — NestJS monta, arranca y detiene los módulos | drop | eng |  |  | dropped |
| PL-198 | core/moduleRegistry.js:80 | `emitEvent`: emite un evento al bus sin romper si falla — NestJS monta, arranca y detiene los módulos | drop | eng |  |  | dropped |
| PL-199 | core/moduleRegistry.js:86 | `register`: registra un módulo (error si el id ya existe) con rutas, políticas de límite y de acceso, dependencias, almacenes y funciones de ciclo de vida — cada módulo se registra con su manifiesto | keep | eng | apps/api/src/modules.ts:20 |  | implemented |
| PL-200 | core/moduleRegistry.js:115 | `getModule`: busca un módulo registrado — NestJS monta, arranca y detiene los módulos | drop | eng |  |  | dropped |
| PL-201 | core/moduleRegistry.js:119 | `getModules`: lista los módulos registrados con su estado montado y arrancado — NestJS monta, arranca y detiene los módulos | drop | eng |  |  | dropped |
| PL-202 | core/moduleRegistry.js:138 | `mountAll`: monta cada módulo una sola vez en la aplicación y lo registra — NestJS monta, arranca y detiene los módulos | drop | eng |  |  | dropped |
| PL-203 | core/moduleRegistry.js:147 | `startAll`: arranca cada módulo en orden con límite de tiempo; un fallo se registra, emite job.failed y no detiene a los demás — NestJS monta, arranca y detiene los módulos | drop | eng |  |  | dropped |
| PL-204 | core/moduleRegistry.js:169 | `stopAll`: detiene los módulos en orden inverso con límite de tiempo; los fallos se registran y emiten job.failed — NestJS monta, arranca y detiene los módulos | drop | eng |  |  | dropped |
| PL-205 | core/moduleRegistry.js:192 | `health`: consulta la salud de cada módulo con límite de tiempo, avisa con module.health.changed cuando cambia, y devuelve estado global, hora y módulos; un módulo sin función de salud queda unknown — salud por módulo para el panel de sistema (PL-027) | improve | eng |  |  | decided |
| PL-206 | core/moduleSettings.js:23 | `getOverrides`: lee data/module-settings.json (falla si está corrupto) — el apagado queda en ajustes por organización y en auditoría | keep | eng | apps/api/src/controllers/settings.ts:105 |  | implemented |
| PL-207 | core/moduleSettings.js:27 | `getOverride`: apagado guardado de un módulo o ninguno — el apagado queda en ajustes por organización y en auditoría | keep | eng | apps/api/src/controllers/settings.ts:105 |  | implemented |
| PL-208 | core/moduleSettings.js:36 | `setOverride`: guarda o borra (con null) el apagado de un módulo con quién y cuándo — el apagado queda en ajustes por organización y en auditoría | keep | eng | apps/api/src/controllers/settings.ts:105 |  | implemented |
| PL-209 | core/operationsSchedule.js:30 | `loadSettings`: lee ajustes de operaciones: copia diaria (apagada, hora 2, conservar 14, carpeta extra) y alertas por correo (apagadas, destinatarios) — pantalla de copias programadas: hora, cuántas conservar, carpeta extra y avisos; hoy el worker tiene hora y cantidad fijas | improve | eng |  |  | decided |
| PL-210 | core/operationsSchedule.js:35 | `loadState`: lee el estado de la última copia y del último aviso — la última copia se ve en el estado del sistema | keep | eng | apps/api/src/controllers/system.ts:17 |  | implemented |
| PL-211 | core/operationsSchedule.js:36 | `saveState`: actualiza el estado guardado — el estado sale de los archivos de copia | drop | eng |  |  | dropped |
| PL-212 | core/operationsSchedule.js:38 | `invalid`: crea un error OPERATIONS_INVALID — sobra | drop | eng |  |  | dropped |
| PL-213 | core/operationsSchedule.js:42 | `wholeNumber`: valida un entero en un rango con mensaje — pantalla de copias programadas: hora, cuántas conservar, carpeta extra y avisos; hoy el worker tiene hora y cantidad fijas | improve | eng |  |  | decided |
| PL-214 | core/operationsSchedule.js:48 | `copyFolder`: valida la carpeta de copia extra: ruta completa y fuera de la carpeta de la aplicación — pantalla de copias programadas: hora, cuántas conservar, carpeta extra y avisos; hoy el worker tiene hora y cantidad fijas | improve | eng |  |  | decided |
| PL-215 | core/operationsSchedule.js:57 | `saveSettings`: guarda ajustes: hasta 20 correos válidos, al menos uno si las alertas se activan, hora 0-23, copias 1-365, carpeta válida — pantalla de copias programadas: hora, cuántas conservar, carpeta extra y avisos; hoy el worker tiene hora y cantidad fijas | improve | eng |  |  | decided |
| PL-216 | core/operationsSchedule.js:78 | `prune`: conserva solo las N copias programadas más recientes (solo nombres de copia programada; las manuales y de seguridad no se tocan) — solo se podan las copias programadas | keep | eng | packages/ops/src/backup.ts:63 |  | implemented |
| PL-217 | core/operationsSchedule.js:83 | `copyElsewhere`: copia el zip a otra carpeta mediante archivo parcial y renombrado, y poda ahí — copiar también a otra carpeta, con archivo parcial y renombrado | keep | eng |  |  | decided |
| PL-218 | core/operationsSchedule.js:91 | `problem`: registra un error de copia y levanta una alerta crítica — un fallo de copia levanta una alerta crítica (PL-032) | keep | eng |  |  | decided |
| PL-219 | core/operationsSchedule.js:96 | `localDay`: día local como texto — pg-boss usa cron | drop | eng |  |  | dropped |
| PL-220 | core/operationsSchedule.js:98 | `runDueBackup`: si toca (activado, hora alcanzada, no hecha hoy, sin intento en la última hora): crea la copia programada con la versión, poda y resuelve alertas; si falla guarda el error y alerta; copia a la carpeta extra si hay — V8 ya hace la copia diaria a las 2:00 y poda a 14; faltan hora configurable y alerta si falla | improve | eng | apps/worker/src/worker.ts:74 |  | decided |
| PL-221 | core/operationsSchedule.js:130 | `notifyAlerts`: envía un solo correo con las alertas activas no avisadas (no informativas) usando el SMTP de config.json (descifrando la contraseña); si falla guarda el error y reintenta luego; si va bien las marca avisadas — un correo con las alertas activas no avisadas, con el SMTP de la organización | keep | eng |  |  | decided |
| PL-222 | core/operationsSchedule.js:159 | `tick`: cada 5 min: ejecuta la copia pendiente y, si las alertas están activas, evalúa y avisa; evita solaparse — pg-boss programa los trabajos; no hay temporizador propio | drop | eng |  |  | dropped |
| PL-223 | core/operationsSchedule.js:175 | `start`: arranca el temporizador de 5 min — pg-boss programa los trabajos; no hay temporizador propio | drop | eng |  |  | dropped |
| PL-224 | core/operationsSchedule.js:181 | `stop`: detiene el temporizador — pg-boss programa los trabajos; no hay temporizador propio | drop | eng |  |  | dropped |
| PL-225 | core/operationsSchedule.js:186 | `status`: ajustes y estado actuales — el estado va en el panel de sistema | drop | eng |  |  | dropped |
| PL-226 | core/rateLimits.js:22 | `createRateLimiter`: crea un limitador de peticiones por política con ventana y máximo; la clave es la IP canónica (sin puerto); al excederse cuenta la métrica, registra y responde 429 JSON con la política — V8 solo limita el inicio de sesión; falta un límite por política sobre el resto de la API | improve | eng |  |  | decided |
| PL-227 | core/retentionManager.js:19 | `cutoffMs`: límite de fecha en milisegundos — sin archivos de registro que rotar | drop | eng |  |  | dropped |
| PL-228 | core/retentionManager.js:23 | `fileTimestamp`: fecha de un archivo rotado por su nombre o por su fecha de modificación — sin archivos de registro que rotar | drop | eng |  |  | dropped |
| PL-229 | core/retentionManager.js:30 | `rotatePath`: nombre de un archivo rotado con marca de tiempo — sin archivos de registro que rotar | drop | eng |  |  | dropped |
| PL-230 | core/retentionManager.js:35 | `rotateIfLarge`: rota un archivo si pasa del tamaño máximo (25 MB por defecto): lo renombra a .rotated y crea uno vacío; admite simulación — sin archivos de registro que rotar | drop | eng |  |  | dropped |
| PL-231 | core/retentionManager.js:51 | `cleanupOldRotations`: borra los archivos rotados más viejos que los días de retención; admite simulación — sin archivos de registro que rotar | drop | eng |  |  | dropped |
| PL-232 | core/retentionManager.js:70 | `runRetention`: recorre los archivos configurados: rota, borra viejos y compacta; junta errores y calcula bytes liberados; registra el resultado — la retención es un trabajo diario del worker (PL-001, PL-036) | improve | eng |  |  | decided |
| PL-233 | core/retentionManager.js:102 | `start`: cada hora (por entorno) ejecuta la retención — la retención es un trabajo diario del worker (PL-001, PL-036) | improve | eng |  |  | decided |
| PL-234 | core/retentionManager.js:115 | `stop`: detiene el temporizador — sin temporizador propio | drop | eng |  |  | dropped |
| PL-235 | core/retentionManager.js:121 | `status`: estado: última ejecución, configuración y tamaño de cada archivo — la retención es un trabajo diario del worker (PL-001, PL-036) | improve | eng |  |  | decided |
| PL-236 | core/serviceControl.js:6 | `restartSupported`: decide si reiniciar la aplicación desde la interfaz es posible: se declara con CHECKLIST_RESTART_SUPPORTED o se detecta PM2 o un proceso con canal IPC (node-windows) — reiniciar el servicio desde la pantalla de sistema, solo si hay servicio de Windows que lo vuelva a levantar | improve | eng |  |  | decided |
| PL-237 | core/sessionStore.js:14 | `parsePositiveInteger`: entero positivo o valor por defecto — las sesiones son una tabla de Postgres, sin archivo SQLite | drop | eng |  |  | dropped |
| PL-238 | core/sessionStore.js:19 | `resolveSessionDbConfig`: configura la base de sesiones: carpeta y archivo por entorno (el archivo debe ser un nombre, no una ruta), limpieza cada 15 min y vida 8 h por defecto — las sesiones son una tabla de Postgres, sin archivo SQLite | drop | eng |  |  | dropped |
| PL-239 | core/sessionStore.js:34 | `getCookieExpiryMs`: caducidad de la cookie de una sesión — la sesión caduca a las 12 horas | keep | eng | apps/api/src/sessions.ts:14 |  | implemented |
| PL-240 | core/sessionStore.js:45 | `callCallback`: llama un callback si existe — las sesiones son una tabla de Postgres, sin archivo SQLite | drop | eng |  |  | dropped |
| PL-241 | core/sessionStore.js:49 | `createSessionStore`: crea el almacén de sesiones en SQLite (tabla sessions con sid, datos y caducidad) con WAL; limpia al arrancar y cada 15 min — las sesiones son una tabla de Postgres, sin archivo SQLite | drop | eng |  |  | dropped |
| PL-242 | core/sessionStore.js:100 | `expiryFor`: caducidad de una sesión: la de la cookie o la vida por defecto — la sesión caduca a las 12 horas | keep | eng | apps/api/src/sessions.ts:14 |  | implemented |
| PL-243 | core/sessionStore.js:104 | `get`: lee una sesión; si caducó la borra — una sesión caducada no se encuentra | keep | eng | apps/api/src/sessions.ts:19 |  | implemented |
| PL-244 | core/sessionStore.js:118 | `set`: guarda una sesión salvo que acabe de cerrarse (una petición iniciada antes del cierre no la resucita) — una petición en vuelo no puede resucitar una sesión: borrar la fila basta | drop | eng |  |  | dropped |
| PL-245 | core/sessionStore.js:130 | `touch`: solo alarga la caducidad conservando los datos guardados (la copia de la petición puede ser vieja) — la actividad solo actualiza lastSeenAt | keep | eng | apps/api/src/sessions.ts:29 |  | implemented |
| PL-246 | core/sessionStore.js:143 | `destroy`: borra una sesión y recuerda su id durante una hora para que peticiones en vuelo no la reescriban — cerrar sesión borra la fila | keep | eng | apps/api/src/sessions.ts:43 |  | implemented |
| PL-247 | core/sessionStore.js:153 | `clear`: borra todas las sesiones con la misma protección — cerrar todas las sesiones de un usuario ya existe; falta cerrar todas tras restaurar una copia | improve | eng | apps/api/src/sessions.ts:43 |  | decided |
| PL-248 | core/sessionStore.js:164 | `length`: cuenta sesiones vigentes — lista de sesiones abiertas por organización para el administrador | improve | eng |  |  | decided |
| PL-249 | core/sessionStore.js:173 | `all`: lista las sesiones vigentes — lista de sesiones abiertas por organización para el administrador | improve | eng |  |  | decided |
| PL-250 | core/sessionStore.js:182 | `reapExpired`: borra caducadas y olvida los cierres recordados vencidos — trabajo que borra sesiones caducadas; hoy las filas se quedan | improve | eng |  |  | decided |
| PL-251 | core/sessionStore.js:194 | `close`: cierra la base y el temporizador — las sesiones son una tabla de Postgres, sin archivo SQLite | drop | eng |  |  | dropped |
| PL-252 | core/sessionStore.js:200 | `status`: motor, archivo, ruta y tabla del almacén — las sesiones son una tabla de Postgres, sin archivo SQLite | drop | eng |  |  | dropped |
| PL-253 | core/sessionUserGuard.js:10 | `sameGroups`: compara dos listas de grupos sin importar el orden — sobra | drop | eng |  |  | dropped |
| PL-254 | core/sessionUserGuard.js:14 | `createSessionUserGuard`: en cada petición de una cuenta local vuelve a leer el usuario: si ya no existe cierra la sesión (la regenera) y registra auth.session.revoked; si sus grupos cambiaron actualiza la sesión; las sesiones de AD las gobierna el directorio; una sesión antigua sin origen se considera local solo si es el usuario admin o AD está apagado — cada petición vuelve a leer al usuario: si está inactivo o ya no existe, no hay sesión; los permisos se calculan en cada petición | keep | eng | apps/api/src/sessions.ts:19 |  | implemented |
| PL-255 | core/smtp.js:5 | `validateSmtpConfig`: valida SMTP: servidor obligatorio, puerto 1-65535, usuario y contraseña juntos o ninguno — ajustes SMTP validados con Zod | keep | eng | packages/contracts/src/index.ts:78 |  | implemented |
| PL-256 | core/smtp.js:17 | `buildSafeTransportOptions`: arma opciones de transporte con tiempos 10, 10 y 15 s y rechazo de certificados inválidos salvo permiso (variante distinta de la de mailProvider) — segunda variante duplicada del transporte | drop | eng |  |  | dropped |
| PL-257 | core/smtp.js:35 | `verifyWithTimeout`: verifica la conexión con límite de tiempo (5 s) y devuelve tiempo y código de error — la prueba SMTP ya existe; añadir tiempo de respuesta y código de error | improve | eng | apps/api/src/controllers/settings.ts:85 |  | decided |
| PL-258 | core/smtp.js:62 | `safeSmtpLogPayload`: sanea una carga antes de registrarla — el registro oculta contraseñas y tokens | keep | eng | packages/core/src/logger.ts:8 |  | implemented |
| PL-259 | core/sqliteAdapter.js:6 | `normalizeRunInfo`: normaliza el resultado de una escritura (id y cambios) — V8 usa PostgreSQL con Drizzle, no SQLite | drop | eng |  |  | dropped |
| PL-260 | core/sqliteAdapter.js:13 | `open`: abre una base SQLite con WAL, 5 s de espera y synchronous NORMAL, con adaptador de promesas — V8 usa PostgreSQL con Drizzle, no SQLite | drop | eng |  |  | dropped |
| PL-261 | core/sqliteAdapter.js:17 | `close`: cierra la base — V8 usa PostgreSQL con Drizzle, no SQLite | drop | eng |  |  | dropped |
| PL-262 | core/sqliteAdapter.js:21 | `run`: ejecuta una escritura con parámetros — V8 usa PostgreSQL con Drizzle, no SQLite | drop | eng |  |  | dropped |
| PL-263 | core/sqliteAdapter.js:24 | `get`: lee una fila — V8 usa PostgreSQL con Drizzle, no SQLite | drop | eng |  |  | dropped |
| PL-264 | core/sqliteAdapter.js:27 | `all`: lee todas las filas — V8 usa PostgreSQL con Drizzle, no SQLite | drop | eng |  |  | dropped |
| PL-265 | core/sqliteAdapter.js:30 | `exec`: ejecuta SQL libre — V8 usa PostgreSQL con Drizzle, no SQLite | drop | eng |  |  | dropped |
| PL-266 | core/sqliteAdapter.js:34 | `transaction`: ejecuta trabajo dentro de una transacción inmediata con commit o rollback — V8 usa PostgreSQL con Drizzle, no SQLite | drop | eng |  |  | dropped |
| PL-267 | core/sqliteAdapter.js:45 | `health`: estado de la base: SELECT 1, espera, journal y claves foráneas — V8 usa PostgreSQL con Drizzle, no SQLite | drop | eng |  |  | dropped |
| PL-268 | core/sqliteAdapter.js:57 | `migrate`: aplica migraciones pendientes registradas en schema_migrations, cada una en su transacción — V8 usa PostgreSQL con Drizzle, no SQLite | drop | eng |  |  | dropped |
| PL-269 | core/sqliteAdapter.js:78 | `migrationPlan`: plan de migración de las bases a otro motor (texto para el panel de estado) — V8 usa PostgreSQL con Drizzle, no SQLite | drop | eng |  |  | dropped |
| PL-270 | core/trustProxy.js:8 | `parseTrustProxy`: interpreta TRUST_PROXY: vacío es loopback; false apaga; verdadero, * o números de saltos se rechazan; se aceptan rangos privados con nombre o IP/CIDR válidos — TRUST_PROXY con loopback por defecto | keep | eng | packages/core/src/config.ts:9 |  | implemented |
| PL-271 | core/trustProxy.js:31 | `buildTrustProxy`: compila la lista de proxies de confianza o false si está apagado — TRUST_PROXY con loopback por defecto | keep | eng | packages/core/src/config.ts:9 |  | implemented |
| PL-272 | core/updateCenter/downloader.js:10 | `sha256Hex`: calcula el SHA256 de un buffer — sobra | drop | eng |  |  | dropped |
| PL-273 | core/updateCenter/downloader.js:18 | `downloadAndVerifyArtifact`: descarga el zip del manifiesto desde hosts permitidos (máximo 500 MB), verifica el SHA256 contra el manifiesto antes de escribir nada y lo guarda en la carpeta temporal; si no coincide falla con UPDATE_SHA256_MISMATCH — V8 descarga el manifiesto y el zip de la publicación de GitHub; falta poner un tope de tamaño | improve | eng | packages/ops/src/github.ts:78 |  | decided |
| PL-274 | core/updateCenter/downloader.js:36 | `extractZip`: extrae el zip verificado en la carpeta de la versión: rechaza entradas con datos operativos y rutas que escapen del destino (zip-slip) — V8 ya impide salir de la carpeta (yauzl) y no pisa archivos; falta rechazar entradas de datos operativos (PL-305) | improve | eng | packages/ops/src/archive.ts:8 |  | decided |
| PL-275 | core/updateCenter/installer.js:60 | `defaultUpdateRoot`: raíz de actualizaciones: ajuste o CHECKLIST_UPDATE_ROOT — carpeta raíz de la instalación | keep | eng | packages/ops/src/installation.ts:12 |  | implemented |
| PL-276 | core/updateCenter/installer.js:64 | `updateLayout`: disposición de carpetas: current (releases/versión) o flat (data/update-center-downloads/versión) — V8 tiene un solo esquema: releases y current | drop | eng |  |  | dropped |
| PL-277 | core/updateCenter/installer.js:68 | `buildUpdateCheckResult`: arma el resultado de comprobación: versión actual, última versión, commit, manifiesto y comparación — comprobar la última publicación contra la versión actual | keep | eng | packages/ops/src/updates.ts:23 |  | implemented |
| PL-278 | core/updateCenter/installer.js:79 | `checkForUpdate`: descarga el manifiesto con el token, comprueba la firma y devuelve el resultado; el error de firma se muestra como texto — comprobar la última publicación contra la versión actual | keep | eng | packages/ops/src/updates.ts:23 |  | implemented |
| PL-279 | core/updateCenter/installer.js:91 | `releaseDirFor`: única forma de derivar la carpeta de una versión: exige versión semántica estricta porque luego se borra de forma recursiva — la versión debe ser semántica estricta antes de formar una ruta | keep | eng | packages/ops/src/signature.ts:14 |  | implemented |
| PL-280 | core/updateCenter/installer.js:103 | `realDir`: ruta real en minúsculas para comparar carpetas — current es un puntero que cambia el actualizador | drop | eng |  |  | dropped |
| PL-281 | core/updateCenter/installer.js:107 | `isRunningDir`: indica si una carpeta es la que corre la aplicación o current — current es un puntero que cambia el actualizador | drop | eng |  |  | dropped |
| PL-282 | core/updateCenter/installer.js:113 | `extractInto`: reemplaza una carpeta de versión solo con una completa: extrae a .partial, mueve la anterior a .replaced y borra el zip; si falla deja lo que había — extraer a una carpeta .partial y renombrar al terminar; hoy la carpeta de la versión se borra y se llena en el sitio | improve | eng | packages/ops/src/archive.ts:8 |  | decided |
| PL-283 | core/updateCenter/installer.js:130 | `selectRollbackBackup`: elige la copia de respaldo más reciente cuya versión sea distinta de la que corre, para revertir — V8 guarda la copia previa en el estado de la instalación | keep | eng | packages/ops/src/installation.ts:193 |  | implemented |
| PL-284 | core/updateCenter/installer.js:142 | `keepCopies`: cuántas copias conservar (5 por defecto, entre 2 y 100) por variable de entorno — conservar un número fijo de copias de antes de actualizar | keep | eng | packages/ops/src/backup.ts:63 |  | decided |
| PL-285 | core/updateCenter/installer.js:149 | `downloadUpdate`: descarga una versión: vuelve a pedir el manifiesto y exige que coincida con lo que el usuario vio (versión y SHA256), verifica firma, rechaza descargar sobre la versión en ejecución, descarga, verifica, extrae y guarda el manifiesto preparado — la pantalla solo pide; el actualizador decide qué instalar y verifica la firma | keep | eng | apps/api/src/controllers/system.ts:47 |  | implemented |
| PL-286 | core/updateCenter/installer.js:179 | `assertInstallSettingsComplete`: comprueba que existan raíz, administrador de servicio y nombre de servicio antes de lanzar el actualizador, con valores seguros — se rechaza si falta la configuración o el actualizador no corre | keep | eng | apps/api/src/controllers/system.ts:50 |  | implemented |
| PL-287 | core/updateCenter/installer.js:193 | `resolveHealthUrl`: arma la URL de /readyz con HOST y PORT del servidor — comprobación de salud tras actualizar | keep | eng | packages/ops/src/installation.ts:99 |  | implemented |
| PL-288 | core/updateCenter/installer.js:201 | `resolveScriptPath`: localiza scripts/updater/run-update.ps1 o falla — V8 actualiza con un servicio actualizador de Windows, no con tareas programadas como SYSTEM | drop | eng |  |  | dropped |
| PL-289 | core/updateCenter/installer.js:260 | `spawnUpdaterAndConfirmStart`: lanza PowerShell directo y espera a que cree su log; ya no es la ruta de producción (el proceso moría al parar el servicio) — V8 actualiza con un servicio actualizador de Windows, no con tareas programadas como SYSTEM | drop | eng |  |  | dropped |
| PL-290 | core/updateCenter/installer.js:272 | `finish`: cierra la espera una sola vez — V8 actualiza con un servicio actualizador de Windows, no con tareas programadas como SYSTEM | drop | eng |  |  | dropped |
| PL-291 | core/updateCenter/installer.js:280 | `onError`: falla el arranque si el proceso da error — V8 actualiza con un servicio actualizador de Windows, no con tareas programadas como SYSTEM | drop | eng |  |  | dropped |
| PL-292 | core/updateCenter/installer.js:284 | `onExit`: falla el arranque si el proceso sale antes de crear su log — V8 actualiza con un servicio actualizador de Windows, no con tareas programadas como SYSTEM | drop | eng |  |  | dropped |
| PL-293 | core/updateCenter/installer.js:321 | `waitForLogFile`: espera, con límite de 8 s, a que aparezca el archivo de log como prueba de que el actualizador arrancó — saber si el actualizador está vivo | keep | eng | packages/ops/src/updater.ts:64 |  | implemented |
| PL-294 | core/updateCenter/installer.js:358 | `launchUpdaterAndConfirmStart`: lanza el actualizador con una tarea programada de un solo uso (sobrevive a que se pare el servicio), confirma por el log, guarda diagnóstico si falla y limpia la tarea y el archivo .cmd — V8 hace copia, cambio de versión, arranque con comprobación y vuelta atrás si falla | keep | eng | packages/ops/src/installation.ts:161 |  | implemented |
| PL-295 | core/updateCenter/installer.js:417 | `installUpdate`: instala: valida ajustes, versión y carpeta descargada, verifica la firma del manifiesto preparado, crea la entrada de historial 'installing', lanza el actualizador con sus parámetros y si no arranca la marca failed con el motivo — V8 hace copia, cambio de versión, arranque con comprobación y vuelta atrás si falla | keep | eng | packages/ops/src/installation.ts:161 |  | implemented |
| PL-296 | core/updateCenter/installer.js:501 | `rollbackLastUpdate`: revierte la última actualización con el mismo actualizador en modo rollback usando la copia elegida; si no arranca queda failed — la vuelta atrás existe en el actualizador; falta el botón y la ruta en la pantalla de sistema | improve | eng | packages/ops/src/installation.ts:193 |  | decided |
| PL-297 | core/updateCenter/manifestClient.js:21 | `isGithubReleaseAssetApiUrl`: reconoce la URL de la API de activos de GitHub (repositorio privado con token) — descarga de activos de GitHub con token | keep | eng | packages/ops/src/github.ts:78 |  | implemented |
| PL-298 | core/updateCenter/manifestClient.js:25 | `assertAllowedHost`: exige HTTPS y host en la lista permitida (o subdominio) — V8 solo habla con el repositorio de GitHub configurado; no hay lista de hosts | drop | eng |  |  | dropped |
| PL-299 | core/updateCenter/manifestClient.js:41 | `httpsGetBuffer`: descarga con HTTPS (30 s, tope de bytes), cabecera Accept exacta para GitHub, token Bearer y manejo manual de redirecciones — la descarga sigue redirecciones; fetch no manda el token a otro origen | keep | eng | packages/ops/src/github.ts:78 |  | implemented |
| PL-300 | core/updateCenter/manifestClient.js:79 | `fetchUrlAllowlisted`: descarga con hasta 3 redirecciones, revalidando cada destino; el token solo lo ve el host original — la descarga sigue redirecciones; fetch no manda el token a otro origen | keep | eng | packages/ops/src/github.ts:78 |  | implemented |
| PL-301 | core/updateCenter/manifestClient.js:92 | `validateManifestShape`: valida el manifiesto: app, versión, commit, URL del artefacto y SHA256 de 64 hex — el manifiesto se valida y se verifica con la clave pública | keep | eng | packages/ops/src/signature.ts:31 |  | implemented |
| PL-302 | core/updateCenter/manifestClient.js:105 | `fetchManifest`: descarga y valida el manifiesto JSON; errores con códigos claros — descarga de la publicación más reciente | keep | eng | packages/ops/src/github.ts:56 |  | implemented |
| PL-303 | core/updateCenter/safety.js:50 | `normalizePackagePath`: normaliza una ruta de paquete (barras, puntos vacíos) — rechazar paquetes que traigan datos operativos (base de datos, data, uploads, backups); V8 no lo hace aún | improve | eng |  |  | decided |
| PL-304 | core/updateCenter/safety.js:58 | `isBlockedDatabaseFile`: detecta archivos de base de datos y sus -wal y -shm por nombre o extensión — rechazar paquetes que traigan datos operativos (base de datos, data, uploads, backups); V8 no lo hace aún | improve | eng |  |  | decided |
| PL-305 | core/updateCenter/safety.js:68 | `isOperationalDataPath`: detecta ruta operativa: carpeta data, uploads, logs, storage, backups, releases, current, update-cache o daemon en cualquier nivel (se ignora dentro de node_modules) o un archivo .env o de base de datos — rechazar paquetes que traigan datos operativos (base de datos, data, uploads, backups); V8 no lo hace aún | improve | eng |  |  | decided |
| PL-306 | core/updateCenter/safety.js:85 | `findOperationalDataEntries`: lista ordenada de entradas operativas de un paquete — rechazar paquetes que traigan datos operativos (base de datos, data, uploads, backups); V8 no lo hace aún | improve | eng |  |  | decided |
| PL-307 | core/updateCenter/safety.js:93 | `assertNoOperationalDataEntries`: rechaza un paquete que contenga datos operativos (UPDATE_PACKAGE_CONTAINS_OPERATIONAL_DATA) — rechazar paquetes que traigan datos operativos (base de datos, data, uploads, backups); V8 no lo hace aún | improve | eng |  |  | decided |
| PL-308 | core/updateCenter/scheduledTaskLauncher.js:57 | `quoteWindowsArg`: cita un argumento según las reglas de línea de comandos de Windows — V8 actualiza con un servicio actualizador de Windows, no con tareas programadas como SYSTEM | drop | eng |  |  | dropped |
| PL-309 | core/updateCenter/scheduledTaskLauncher.js:85 | `buildCommandLine`: arma la línea de comandos de ejecutable y argumentos — V8 actualiza con un servicio actualizador de Windows, no con tareas programadas como SYSTEM | drop | eng |  |  | dropped |
| PL-310 | core/updateCenter/scheduledTaskLauncher.js:91 | `taskNameForHistoryId`: nombre único de la tarea programada por id de historial — V8 actualiza con un servicio actualizador de Windows, no con tareas programadas como SYSTEM | drop | eng |  |  | dropped |
| PL-311 | core/updateCenter/scheduledTaskLauncher.js:105 | `assertSafeForCmd`: rechaza líneas con %, saltos de línea u operadores de cmd.exe fuera de comillas — V8 actualiza con un servicio actualizador de Windows, no con tareas programadas como SYSTEM | drop | eng |  |  | dropped |
| PL-312 | core/updateCenter/scheduledTaskLauncher.js:115 | `writeTaskWrapperScript`: escribe la línea larga en un .cmd corto porque schtasks limita /TR a 261 caracteres — V8 actualiza con un servicio actualizador de Windows, no con tareas programadas como SYSTEM | drop | eng |  |  | dropped |
| PL-313 | core/updateCenter/scheduledTaskLauncher.js:130 | `deleteTaskWrapperScript`: borra el .cmd sin fallar si está en uso — V8 actualiza con un servicio actualizador de Windows, no con tareas programadas como SYSTEM | drop | eng |  |  | dropped |
| PL-314 | core/updateCenter/scheduledTaskLauncher.js:146 | `nearFutureStartTime`: hora de inicio unos 30 s en el futuro que schtasks exige aunque se ejecute enseguida — V8 actualiza con un servicio actualizador de Windows, no con tareas programadas como SYSTEM | drop | eng |  |  | dropped |
| PL-315 | core/updateCenter/scheduledTaskLauncher.js:153 | `execFilePromise`: ejecuta un programa con 15 s de límite y devuelve error y salidas — V8 actualiza con un servicio actualizador de Windows, no con tareas programadas como SYSTEM | drop | eng |  |  | dropped |
| PL-316 | core/updateCenter/scheduledTaskLauncher.js:161 | `describeFailure`: extrae el mensaje de error de schtasks — V8 actualiza con un servicio actualizador de Windows, no con tareas programadas como SYSTEM | drop | eng |  |  | dropped |
| PL-317 | core/updateCenter/scheduledTaskLauncher.js:166 | `createScheduledTask`: crea la tarea de una sola vez con /RU SYSTEM explícito (sin él Task Scheduler la registraba como cuenta de máquina y no la lanzaba, evento 332) — V8 actualiza con un servicio actualizador de Windows, no con tareas programadas como SYSTEM | drop | eng |  |  | dropped |
| PL-318 | core/updateCenter/scheduledTaskLauncher.js:209 | `runScheduledTask`: lanza la tarea con schtasks /Run — V8 actualiza con un servicio actualizador de Windows, no con tareas programadas como SYSTEM | drop | eng |  |  | dropped |
| PL-319 | core/updateCenter/scheduledTaskLauncher.js:222 | `deleteScheduledTask`: borra la definición de la tarea sin afectar el proceso ya lanzado — V8 actualiza con un servicio actualizador de Windows, no con tareas programadas como SYSTEM | drop | eng |  |  | dropped |
| PL-320 | core/updateCenter/scheduledTaskLauncher.js:235 | `describeTaskDiagnostics`: recoge diagnóstico (si existe el .cmd, consulta /Query /V, último resultado y pista del evento 332) cuando el actualizador no arranca — V8 actualiza con un servicio actualizador de Windows, no con tareas programadas como SYSTEM | drop | eng |  |  | dropped |
| PL-321 | core/updateCenter/scheduledTaskLauncher.js:306 | `launchViaScheduledTask`: escribe el .cmd, crea y lanza la tarea y limpia si algo falla; devuelve si se ordenó el arranque — V8 actualiza con un servicio actualizador de Windows, no con tareas programadas como SYSTEM | drop | eng |  |  | dropped |
| PL-322 | core/updateCenter/signature.js:9 | `signedPayload`: carga firmada: etiqueta de versión, app, versión, commit, SHA256 en minúsculas y URL del artefacto — manifiesto firmado con Ed25519; la clave pública va en la instalación | keep | eng | packages/ops/src/signature.ts:27 |  | implemented |
| PL-323 | core/updateCenter/signature.js:14 | `signManifest`: firma un manifiesto con clave privada Ed25519 (solo donde se construyen las versiones) — manifiesto firmado con Ed25519; la clave pública va en la instalación | keep | eng | packages/ops/src/signature.ts:27 |  | implemented |
| PL-324 | core/updateCenter/signature.js:20 | `configuredPublicKey`: lee la clave pública Ed25519 de CHECKLIST_UPDATE_PUBLIC_KEY (base64 DER); si no es válida se detienen las actualizaciones en vez de apagar la verificación — manifiesto firmado con Ed25519; la clave pública va en la instalación | keep | eng | packages/ops/src/signature.ts:27 |  | implemented |
| PL-325 | core/updateCenter/signature.js:32 | `verifyManifest`: verifica la firma: verified, not-required si no hay clave, o falla con firma ausente o inválida — en V8 la firma es siempre obligatoria, no opcional | improve | eng | packages/ops/src/signature.ts:31 |  | implemented |
| PL-326 | core/updateCenter/store.js:47 | `ensureDirs`: crea las carpetas de datos, logs y wrappers — sobra | drop | eng |  |  | dropped |
| PL-327 | core/updateCenter/store.js:59 | `stripBom`: quita el BOM inicial de un JSON — JSON leído sin romper si falta y escrito de forma atómica | keep | eng | packages/ops/src/updater.ts:36 |  | implemented |
| PL-328 | core/updateCenter/store.js:65 | `readJsonFile`: lee un JSON: si falta es instalación nueva; si está dañado falla sin borrar nada (UPDATE_STORE_CORRUPT) — JSON leído sin romper si falta y escrito de forma atómica | keep | eng | packages/ops/src/updater.ts:36 |  | implemented |
| PL-329 | core/updateCenter/store.js:74 | `sleepSync`: espera síncrona — sobra | drop | eng |  |  | dropped |
| PL-330 | core/updateCenter/store.js:78 | `replaceFileWithRetry`: reemplaza un archivo con reintentos ante EPERM o EACCES (antivirus u otro proceso) — renombrar cuando el antivirus suelta el archivo | keep | eng | packages/ops/src/installation.ts:54 |  | implemented |
| PL-331 | core/updateCenter/store.js:95 | `writeJsonFile`: escribe un JSON de forma atómica (archivo temporal y renombrado) — JSON leído sin romper si falta y escrito de forma atómica | keep | eng | packages/ops/src/updater.ts:36 |  | implemented |
| PL-332 | core/updateCenter/store.js:106 | `envDefaults`: valores por defecto desde variables de entorno (administrador de servicio, nombre, raíz, disposición); lo guardado manda — origen de actualización solo en el .env del servidor | keep | eng | packages/core/src/config.ts:23 |  | implemented |
| PL-333 | core/updateCenter/store.js:119 | `envOrigin`: origen de actualización desde .env: URL del manifiesto y hosts permitidos (nadie puede cambiarlos desde la aplicación) — origen de actualización solo en el .env del servidor | keep | eng | packages/core/src/config.ts:23 |  | implemented |
| PL-334 | core/updateCenter/store.js:127 | `writeSettings`: guarda ajustes sin copiar el origen del .env al archivo — los ajustes de actualización no se editan desde la pantalla; salen del .env del servidor (ADR 0017) | drop | eng |  |  | dropped |
| PL-335 | core/updateCenter/store.js:134 | `loadSettings`: carga ajustes: defaults, .env, guardado y origen del .env — los ajustes de actualización no se editan desde la pantalla; salen del .env del servidor (ADR 0017) | drop | eng |  |  | dropped |
| PL-336 | core/updateCenter/store.js:139 | `originSource`: indica de dónde viene el origen (env, saved o none) — la firma es siempre obligatoria | drop | eng |  |  | dropped |
| PL-337 | core/updateCenter/store.js:144 | `signatureState`: estado de firma: required, off o invalid-key — la firma es siempre obligatoria | drop | eng |  |  | dropped |
| PL-338 | core/updateCenter/store.js:151 | `publicSettings`: vista pública de ajustes sin el token cifrado, solo si hay token — la pantalla dice si la actualización está configurada, sin mostrar el token | keep | eng | apps/api/src/controllers/system.ts:31 |  | implemented |
| PL-339 | core/updateCenter/store.js:157 | `saveSettings`: guarda ajustes: el origen está fijo, valida administrador de servicio, nombre y raíz solo lo que cambió — los ajustes de actualización no se editan desde la pantalla; salen del .env del servidor (ADR 0017) | drop | eng |  |  | dropped |
| PL-340 | core/updateCenter/store.js:179 | `normalizeHosts`: normaliza una lista de hosts — sobra | drop | eng |  |  | dropped |
| PL-341 | core/updateCenter/store.js:186 | `invalidSetting`: error de ajuste inválido — sobra | drop | eng |  |  | dropped |
| PL-342 | core/updateCenter/store.js:192 | `assertSafeServiceSettings`: valida que administrador de servicio sea nssm, pm2, windows-service o custom; nombre seguro; raíz absoluta sin caracteres de cmd (se ejecuta como SYSTEM) — los ajustes de actualización no se editan desde la pantalla; salen del .env del servidor (ADR 0017) | drop | eng |  |  | dropped |
| PL-343 | core/updateCenter/store.js:207 | `normalizeLayout`: normaliza la disposición current o flat — V8 tiene un solo esquema: releases y current | drop | eng |  |  | dropped |
| PL-344 | core/updateCenter/store.js:214 | `saveToken`: guarda el token de GitHub cifrado — el token de GitHub vive solo en el .env del servidor; no se guarda en la base ni se edita en pantalla | drop | eng |  |  | dropped |
| PL-345 | core/updateCenter/store.js:222 | `clearToken`: borra el token — el token de GitHub vive solo en el .env del servidor; no se guarda en la base ni se edita en pantalla | drop | eng |  |  | dropped |
| PL-346 | core/updateCenter/store.js:228 | `loadToken`: lee y descifra el token — el token de GitHub vive solo en el .env del servidor; no se guarda en la base ni se edita en pantalla | drop | eng |  |  | dropped |
| PL-347 | core/updateCenter/store.js:237 | `stagedManifest`: manifiesto que dio origen a cada carpeta descargada (la instalación se comprueba contra él, nunca contra el navegador) — el actualizador desempaqueta y verifica por sí mismo; no hay etapa intermedia | drop | eng |  |  | dropped |
| PL-348 | core/updateCenter/store.js:239 | `saveStagedManifest`: guarda u olvida el manifiesto preparado de una versión — el actualizador desempaqueta y verifica por sí mismo; no hay etapa intermedia | drop | eng |  |  | dropped |
| PL-349 | core/updateCenter/store.js:256 | `normalizeHistoryList`: normaliza un historial (arreglo, objeto suelto tras edición a mano, o vacío) — sobra | drop | eng |  |  | dropped |
| PL-350 | core/updateCenter/store.js:262 | `listHistory`: lista el historial de actualizaciones — historial de actualizaciones (fecha, estado, versiones, pasos) en una tabla; V8 solo recuerda la última | improve | eng |  |  | decided |
| PL-351 | core/updateCenter/store.js:266 | `historyEntryTime`: fecha de una entrada del historial — sobra | drop | eng |  |  | dropped |
| PL-352 | core/updateCenter/store.js:271 | `getHistoryEntry`: busca una entrada por id — historial de actualizaciones (fecha, estado, versiones, pasos) en una tabla; V8 solo recuerda la última | improve | eng |  |  | decided |
| PL-353 | core/updateCenter/store.js:275 | `appendHistoryEntry`: agrega una entrada al inicio del historial con tope de 200 — historial de actualizaciones (fecha, estado, versiones, pasos) en una tabla; V8 solo recuerda la última | improve | eng |  |  | decided |
| PL-354 | core/updateCenter/store.js:283 | `updateHistoryEntry`: actualiza una entrada del historial — historial de actualizaciones (fecha, estado, versiones, pasos) en una tabla; V8 solo recuerda la última | improve | eng |  |  | decided |
| PL-355 | core/updateCenter/store.js:292 | `logFilePath`: ruta segura del log de una actualización (id limpio y dentro de la carpeta) — V8 guarda los pasos de la última actualización; falta verlos de las anteriores | improve | eng | packages/ops/src/updater.ts:6 |  | decided |
| PL-356 | core/updateCenter/store.js:304 | `taskWrapperPath`: ruta del .cmd de la tarea — sobra | drop | eng |  |  | dropped |
| PL-357 | core/updateCenter/store.js:318 | `sweepStaleTaskWrappers`: borra .cmd viejos de más de una hora — sobra | drop | eng |  |  | dropped |
| PL-358 | core/updateCenter/store.js:348 | `appendLogLine`: agrega una línea con hora al log de una actualización (rastro cuando la aplicación no pudo iniciar el actualizador) — V8 guarda los pasos de la última actualización; falta verlos de las anteriores | improve | eng | packages/ops/src/updater.ts:6 |  | decided |
| PL-359 | core/updateCenter/store.js:360 | `isProcessAlive`: comprueba si un PID sigue vivo (puede reutilizarse) — sobra | drop | eng |  |  | dropped |
| PL-360 | core/updateCenter/store.js:377 | `findStaleInstallCandidates`: encuentra instalaciones atascadas en installing más de 15 min sin proceso ni log — marcar como fallida una actualización que sigue en curso con el actualizador caído | improve | eng | packages/ops/src/updater.ts:64 |  | decided |
| PL-361 | core/updateCenter/store.js:395 | `reconcileStaleInstalls`: marca esas instalaciones como failed con motivo, deja rastro en el log y sin reversión disponible — marcar como fallida una actualización que sigue en curso con el actualizador caído | improve | eng | packages/ops/src/updater.ts:64 |  | decided |
| PL-362 | core/updateCenter/store.js:410 | `readLogFile`: lee el log de una actualización — V8 guarda los pasos de la última actualización; falta verlos de las anteriores | improve | eng | packages/ops/src/updater.ts:6 |  | decided |
| PL-363 | core/updateCenter/store.js:416 | `cleanupHistory`: limpia historial: todo o anterior a N días, y opcionalmente sus logs; las copias de respaldo no se tocan — limpiar el historial de actualizaciones por antigüedad | improve | eng |  |  | decided |
| PL-364 | core/updateCenter/version.js:10 | `readJson`: lee un JSON o null — sobra | drop | eng |  |  | dropped |
| PL-365 | core/updateCenter/version.js:18 | `parseSemanticVersion`: interpreta una versión semántica con prerelease — comparación semver con prerelease | keep | eng | packages/ops/src/versions.ts:2 |  | implemented |
| PL-366 | core/updateCenter/version.js:31 | `isSemanticVersion`: indica si un texto es versión semántica estricta — comparación semver con prerelease | keep | eng | packages/ops/src/versions.ts:2 |  | implemented |
| PL-367 | core/updateCenter/version.js:35 | `comparePrerelease`: compara prereleases según semver — comparación semver con prerelease | keep | eng | packages/ops/src/versions.ts:2 |  | implemented |
| PL-368 | core/updateCenter/version.js:56 | `compareSemanticVersions`: compara dos versiones: -1, 0, 1 o null si no son comparables — comparación semver con prerelease | keep | eng | packages/ops/src/versions.ts:2 |  | implemented |
| PL-369 | core/updateCenter/version.js:66 | `evaluateVersionComparison`: estado de comparación: current-version-unknown, latest-version-unknown, update-available, local-newer o up-to-date — V8 informa disponible o no; faltan los estados de versión desconocida y local más nueva | improve | eng | apps/api/src/controllers/system.ts:31 |  | decided |
| PL-370 | core/updateCenter/version.js:79 | `readCurrentVersion`: versión actual: manda package.json; VERSION.json (generado por CI) da build, commit, rama y fecha solo si coincide la versión — versión y compilación visibles en la pantalla de sistema | improve | eng | apps/api/src/version.ts |  | decided |
| PL-371 | core/updateCenter/version.js:102 | `currentVersionContract`: campos currentVersion, build, commit, rama, fecha y origen para la interfaz — versión y compilación visibles en la pantalla de sistema | improve | eng | apps/api/src/version.ts |  | decided |
| PL-372 | core/updateCenter/version.js:114 | `isNewerVersion`: indica si la versión más nueva es mayor — sobra con isNewer | drop | eng |  |  | dropped |
| PL-373 | routes/auth.js:21 | `friendlyAdError`: traduce los códigos de error de AD (usuario no existe, contraseña inválida, cuenta deshabilitada, bloqueada, expirada, etc.) a mensajes — el inicio de sesión con Active Directory aún no existe en V8 (ver PL-044); los grupos del directorio se asignan a grupos de permisos (ADR 0018) | improve | eng |  |  | decided |
| PL-374 | routes/auth.js:38 | `loadAdConfig`: lee la configuración global de AD — sobra en V8 | drop | eng |  |  | dropped |
| PL-375 | routes/auth.js:42 | `escapeFilter`: escapa caracteres especiales de un filtro LDAP — escapar filtros LDAP en el inicio de sesión con AD | keep | eng |  |  | decided |
| PL-376 | routes/auth.js:48 | `validateWithAD`: valida con AD: bind del usuario por UPN (10 s), exige grupo autorizado configurado, busca con la cuenta de servicio la pertenencia a cada grupo y devuelve el rol del primer grupo coincidente (rol 'fill' si el grupo no lo indica) — el inicio de sesión con Active Directory aún no existe en V8 (ver PL-044); los grupos del directorio se asignan a grupos de permisos (ADR 0018) | improve | eng |  |  | decided |
| PL-377 | routes/auth.js:101 | `ensureDataDir`: crea la carpeta data — sobra en V8 | drop | eng |  |  | dropped |
| PL-378 | routes/auth.js:102 | `getUsers`: lee data/users.json (falla si está corrupto) — V8 guarda en tablas de PostgreSQL, no en archivos JSON o SQLite | drop | eng |  |  | dropped |
| PL-379 | routes/auth.js:107 | `saveUsers`: guarda data/users.json ordenado por usuario (reescribe todo el archivo) — V8 guarda en tablas de PostgreSQL, no en archivos JSON o SQLite | drop | eng |  |  | dropped |
| PL-380 | routes/auth.js:109 | `validationError`: responde 400 con detalles de validación y requestId — 400 con detalles de validación (Zod) | keep | eng | packages/core/src/nest.ts:56 |  | implemented |
| PL-381 | routes/auth.js:110 | `userHas2FA`: una cuenta tiene 2FA si está activo y tiene secreto — V8 aún no tiene TOTP; se construye con secreto sellado en SecretStore y pantallas de alta, reautenticación y restablecimiento | improve | eng |  |  | decided |
| PL-382 | routes/auth.js:113 | `checkAuthLimit`: consulta el límite de intentos por IP y usuario — ver PL-112 a PL-115 | improve | eng | apps/api/src/controllers/auth.ts:31 |  | decided |
| PL-383 | routes/auth.js:114 | `registerAuthFailure`: registra un fallo de acceso — ver PL-112 a PL-115 | improve | eng | apps/api/src/controllers/auth.ts:31 |  | decided |
| PL-384 | routes/auth.js:115 | `clearAuthFailures`: borra los fallos tras un acceso correcto — ver PL-112 a PL-115 | improve | eng | apps/api/src/controllers/auth.ts:31 |  | decided |
| PL-385 | routes/auth.js:117 | `authError`: responde un error JSON con requestId — errores con código y requestId | keep | eng | apps/api/src/errors.ts:8 |  | implemented |
| PL-386 | routes/auth.js:121 | `logSecurityEvent`: registra eventos de seguridad con IP, contexto (normal u onboarding) y usuario — inicios y fallos de sesión van a la auditoría | keep | eng | apps/api/src/controllers/auth.ts:41 |  | implemented |
| PL-387 | routes/auth.js:140 | `saveSession`: guarda la sesión como promesa — sobra en V8 | drop | eng |  |  | dropped |
| PL-388 | routes/auth.js:147 | `requireLocalAdmin`: exige grupo admin en la sesión para usuarios locales — se pide un permiso, no el grupo admin | drop | eng |  |  | dropped |
| PL-389 | routes/auth.js:154 | `GET /mode`: informa el modo (ad o local), nombre del proyecto y si no hay usuarios aún — V8 informa si falta el alta inicial; falta indicar si el inicio con AD está activo | improve | eng | apps/api/src/controllers/setup.ts:14 |  | decided |
| PL-390 | routes/auth.js:166 | `GET /me`: devuelve el usuario de la sesión — usuario de la sesión | keep | eng | apps/api/src/controllers/auth.ts:66 |  | implemented |
| PL-391 | routes/auth.js:167 | `POST /logout`: cierra la sesión (destruye la sesión) — cierre de sesión | keep | eng | apps/api/src/controllers/auth.ts:88 |  | implemented |
| PL-392 | routes/auth.js:168 | `POST /local/logout`: segundo punto de cierre de sesión local, duplicado — sobra en V8 | drop | eng |  |  | dropped |
| PL-393 | routes/auth.js:287 | `GET /onboarding/state`: devuelve el estado de onboarding sin caché — V8 ya obliga a cambiar la contraseña (me.mustChangePassword); falta el paso de 2FA | improve | eng | apps/api/src/controllers/auth.ts:66 |  | decided |
| PL-394 | routes/auth.js:325 | `POST /onboarding/finalize`: termina el onboarding: comprueba que no queden pasos (cambio de contraseña, 2FA obligatorio), registra y abre la sesión normal — V8 ya obliga a cambiar la contraseña (me.mustChangePassword); falta el paso de 2FA | improve | eng | apps/api/src/controllers/auth.ts:66 |  | decided |
| PL-395 | routes/auth.js:348 | `accountFor`: busca la cuenta de un segundo factor: usuarios locales o inscripciones de cuentas AD — V8 aún no tiene TOTP; se construye con secreto sellado en SecretStore y pantallas de alta, reautenticación y restablecimiento | improve | eng |  |  | decided |
| PL-396 | routes/auth.js:359 | `saveTwoFA`: guarda el 2FA de una cuenta AD en su tabla propia — V8 aún no tiene TOTP; se construye con secreto sellado en SecretStore y pantallas de alta, reautenticación y restablecimiento | improve | eng |  |  | decided |
| PL-397 | routes/auth.js:368 | `saveTwoFA`: guarda el 2FA de una cuenta local con el secreto sellado — V8 aún no tiene TOTP; se construye con secreto sellado en SecretStore y pantallas de alta, reautenticación y restablecimiento | improve | eng |  |  | decided |
| PL-398 | routes/auth.js:375 | `currentAccount`: cuenta de la sesión normal o del onboarding pendiente — V8 aún no tiene TOTP; se construye con secreto sellado en SecretStore y pantallas de alta, reautenticación y restablecimiento | improve | eng |  |  | decided |
| PL-399 | routes/auth.js:383 | `getAuthUserFor2FA`: usuario que actúa en 2FA (sesión o onboarding) — sobra en V8 | drop | eng |  |  | dropped |
| PL-400 | routes/auth.js:391 | `build2faSetupResponse`: arma el código QR de inscripción con el emisor del proyecto y una vista parcial del secreto — V8 aún no tiene TOTP; se construye con secreto sellado en SecretStore y pantallas de alta, reautenticación y restablecimiento | improve | eng |  |  | decided |
| PL-401 | routes/auth.js:405 | `passwordMatches`: comprueba la contraseña (AD o bcrypt local) — argon2id en lugar de bcrypt; la parte de AD llega con PL-373 | keep | eng | packages/core/src/password.ts:7 |  | implemented |
| PL-402 | routes/auth.js:412 | `reauthenticated`: pide de nuevo contraseña y, si ya hay 2FA, el código actual antes de cambiar el segundo factor; respeta el límite de intentos — V8 pide la contraseña actual al cambiarla; falta pedir también el código para cambiar el 2FA | improve | eng | apps/api/src/controllers/auth.ts:98 |  | decided |
| PL-403 | routes/auth.js:428 | `POST /2fa/setup`: inicia inscripción de 2FA: exige reautenticar con sesión abierta, o que el onboarding la pida; guarda un secreto nuevo en la sesión — V8 aún no tiene TOTP; se construye con secreto sellado en SecretStore y pantallas de alta, reautenticación y restablecimiento | improve | eng |  |  | decided |
| PL-404 | routes/auth.js:444 | `POST /2fa/enable`: activa el 2FA verificando el código contra el secreto de la sesión (ventana 10 min, con límite de intentos); la política requerir 2FA es del administrador — V8 aún no tiene TOTP; se construye con secreto sellado en SecretStore y pantallas de alta, reautenticación y restablecimiento | improve | eng |  |  | decided |
| PL-405 | routes/auth.js:484 | `POST /2fa/disable`: desactiva el 2FA tras reautenticar; si el administrador lo exige, se rechaza — V8 aún no tiene TOTP; se construye con secreto sellado en SecretStore y pantallas de alta, reautenticación y restablecimiento | improve | eng |  |  | decided |
| PL-406 | routes/auth.js:505 | `GET /local/users`: lista los usuarios locales (solo admin) — lista de usuarios de la organización | keep | eng | apps/api/src/controllers/users.ts:16 |  | implemented |
| PL-407 | routes/admin.js:35 | `ensureArray`: convierte a arreglo — sobra en V8 | drop | eng |  |  | dropped |
| PL-408 | routes/admin.js:36 | `toBool`: convierte a booleano — sobra en V8 | drop | eng |  |  | dropped |
| PL-409 | routes/admin.js:37 | `pick`: selecciona campos de un objeto — sobra en V8 | drop | eng |  |  | dropped |
| PL-410 | routes/admin.js:38 | `normalizeLibreNmsUrl`: normaliza la URL de LibreNMS (agrega http:// si falta) — pasa al libro de Network Watch; la URL y el certificado de LibreNMS son ajustes de ese módulo | moved | eng |  |  | decided |
| PL-411 | routes/admin.js:44 | `clearLibreNmsCache`: limpia la caché de LibreNMS cuando cambian URL, token, TLS o certificado — pasa al libro de Network Watch; la URL y el certificado de LibreNMS son ajustes de ese módulo | moved | eng |  |  | decided |
| PL-412 | routes/admin.js:53 | `getConfig`: lee la configuración de data/config.json con valores por defecto: proyecto, asunto, SMTP (descifrando contraseña), logos, remitente, destinatario, URL pública, inactividad y LibreNMS — V8 ya guarda empresa y correo por organización con secretos cifrados; LibreNMS pasa al módulo de red | improve | eng | apps/api/src/controllers/settings.ts:23 |  | decided |
| PL-413 | routes/admin.js:78 | `saveConfig`: guarda la configuración: cifra contraseña SMTP y token LibreNMS solo si vienen no vacíos, limpia textos, normaliza puertos y booleanos, mantiene la verificación TLS previa — V8 ya guarda empresa y correo por organización con secretos cifrados; LibreNMS pasa al módulo de red | improve | eng | apps/api/src/controllers/settings.ts:23 |  | decided |
| PL-414 | routes/admin.js:81 | `libreNms`: resume LibreNMS para detectar cambios — sobra | drop | eng |  |  | dropped |
| PL-415 | routes/admin.js:129 | `audit`: registra una auditoría con nombres de campos, nunca valores — la auditoría guarda nombres de campos, nunca valores | keep | eng | packages/core/src/audit.ts:13 |  | implemented |
| PL-416 | routes/admin.js:134 | `readUsersRaw`: lee data/users.json — V8 guarda en tablas de PostgreSQL, no en archivos JSON o SQLite | drop | eng |  |  | dropped |
| PL-417 | routes/admin.js:138 | `writeUsersRaw`: escribe data/users.json — V8 guarda en tablas de PostgreSQL, no en archivos JSON o SQLite | drop | eng |  |  | dropped |
| PL-418 | routes/admin.js:141 | `usersView`: vista de usuarios: nombre, correo, grupos (refill pasa a fill), debe cambiar contraseña, exige 2FA y 2FA activo — vista de usuarios sin secretos | keep | eng | apps/api/src/controllers/users.ts:16 |  | implemented |
| PL-419 | routes/admin.js:158 | `maskCfg`: quita secretos (contraseña SMTP, contraseña AD, token LibreNMS) de la respuesta — las respuestas nunca llevan secretos | keep | eng | apps/api/src/controllers/settings.ts:38 |  | implemented |
| PL-420 | routes/admin.js:169 | `getAdAuthConfig`: lee la configuración de AD: activo, controlador, puerto, seguridad, certificado, base, bind, grupos autorizados y exigir 2FA — el inicio de sesión con Active Directory aún no existe en V8 (ver PL-044); ajustes por organización: controlador, seguridad, certificado de CA, cuenta de enlace y grupos | improve | eng |  |  | decided |
| PL-421 | routes/admin.js:186 | `certificateError`: valida que el certificado de CA sea PEM X.509 — el inicio de sesión con Active Directory aún no existe en V8 (ver PL-044); ajustes por organización: controlador, seguridad, certificado de CA, cuenta de enlace y grupos | improve | eng |  |  | decided |
| PL-422 | routes/admin.js:193 | `adSettingsError`: valida opción de seguridad (ldaps, starttls o ninguna) y certificado — el inicio de sesión con Active Directory aún no existe en V8 (ver PL-044); ajustes por organización: controlador, seguridad, certificado de CA, cuenta de enlace y grupos | improve | eng |  |  | decided |
| PL-423 | routes/admin.js:198 | `saveAdAuthConfig`: guarda la configuración de AD: cifra la contraseña de bind, limpia textos y grupos (rol admin, fill o viewer) — el inicio de sesión con Active Directory aún no existe en V8 (ver PL-044); ajustes por organización: controlador, seguridad, certificado de CA, cuenta de enlace y grupos | improve | eng |  |  | decided |
| PL-424 | routes/admin.js:224 | `GET /`: GET configuración general (admin) sin secretos — ajustes de la empresa | keep | eng | apps/api/src/controllers/settings.ts:23 |  | implemented |
| PL-425 | routes/admin.js:229 | `POST /`: POST guarda configuración general (lista blanca de campos): valida inactividad 1..máx y certificado, audita campos — V8 guarda los ajustes de empresa; falta el tiempo de inactividad por organización (hoy fijo en 1 hora) | improve | eng | apps/api/src/controllers/settings.ts:30 |  | decided |
| PL-426 | routes/admin.js:253 | `POST /smtp-test`: POST prueba el SMTP (apretón de manos o verificación) — prueba de conexión y correo de prueba | keep | eng | apps/api/src/controllers/settings.ts:85 |  | implemented |
| PL-427 | routes/admin.js:275 | `POST /smtp-send`: POST envía un correo de prueba a una dirección — prueba de conexión y correo de prueba | keep | eng | apps/api/src/controllers/settings.ts:85 |  | implemented |
| PL-428 | routes/admin.js:305 | `GET /ad-auth`: GET configuración de AD — el inicio de sesión con Active Directory aún no existe en V8 (ver PL-044); ajustes por organización: controlador, seguridad, certificado de CA, cuenta de enlace y grupos | improve | eng |  |  | decided |
| PL-429 | routes/admin.js:310 | `POST /ad-auth`: POST guarda configuración de AD con auditoría; avisa si la seguridad es ninguna — el inicio de sesión con Active Directory aún no existe en V8 (ver PL-044); ajustes por organización: controlador, seguridad, certificado de CA, cuenta de enlace y grupos | improve | eng |  |  | decided |
| PL-430 | routes/admin.js:326 | `POST /ad-auth/test`: POST prueba el bind a AD con la contraseña escrita o la guardada; la guardada solo va al destino guardado — el inicio de sesión con Active Directory aún no existe en V8 (ver PL-044); ajustes por organización: controlador, seguridad, certificado de CA, cuenta de enlace y grupos | improve | eng |  |  | decided |
| PL-431 | routes/admin.js:340 | `field`: toma un campo de la prueba o de lo guardado — sobra en V8 | drop | eng |  |  | dropped |
| PL-432 | routes/admin.js:343 | `target`: firma el destino (URL, TLS, STARTTLS, usuario) para comparar con el guardado — el inicio de sesión con Active Directory aún no existe en V8 (ver PL-044); ajustes por organización: controlador, seguridad, certificado de CA, cuenta de enlace y grupos | improve | eng |  |  | decided |
| PL-433 | routes/admin.js:364 | `GET /ad-2fa`: GET inscripciones 2FA de cuentas AD — restablecer el autenticador de una cuenta: V8 aún no tiene TOTP; se construye con secreto sellado en SecretStore y pantallas de alta, reautenticación y restablecimiento | improve | eng |  |  | decided |
| PL-434 | routes/admin.js:369 | `POST /ad-2fa/:username/reset`: POST el administrador restablece el 2FA de una cuenta AD (auditado) — restablecer el autenticador de una cuenta: V8 aún no tiene TOTP; se construye con secreto sellado en SecretStore y pantallas de alta, reautenticación y restablecimiento | improve | eng |  |  | decided |
| PL-435 | routes/admin.js:381 | `isAdminRecord`: indica si un usuario tiene el grupo admin — se pide un permiso, no el grupo admin | drop | eng |  |  | dropped |
| PL-436 | routes/admin.js:385 | `lockoutReason`: impide dejar la aplicación sin ningún administrador, y deja la cuenta local admin con rol admin mientras AD está activo — no se puede quitar al último administrador | keep | eng | apps/api/src/controllers/users.ts:64 |  | implemented |
| PL-437 | routes/admin.js:389 | `isBuiltIn`: detecta el administrador integrado — se pide un permiso, no el grupo admin | drop | eng |  |  | dropped |
| PL-438 | routes/admin.js:395 | `GET /local-users`: GET lista de usuarios locales — lista de usuarios de la organización | keep | eng | apps/api/src/controllers/users.ts:16 |  | implemented |
| PL-439 | routes/admin.js:401 | `POST /local-users`: POST crea o actualiza usuario local: grupos admin, fill o viewer, contraseña fuerte (bcrypt 10), exige cambio de contraseña y 2FA por defecto en usuarios nuevos; evita quedarse sin admin; audita — V8 crea usuarios con contraseña de 12 o más y cambio obligatorio; falta elegir grupos y exigir 2FA | improve | eng | apps/api/src/controllers/users.ts:23 |  | decided |
| PL-440 | routes/admin.js:457 | `DELETE /local-users/:username`: DELETE borra un usuario local si no es el último administrador; audita (no revoca sus sesiones) — V8 desactiva al usuario y cierra sus sesiones (V7 no las cerraba) | improve | eng | apps/api/src/controllers/users.ts:72 |  | decided |
| PL-441 | routes/admin.js:473 | `POST /local-users/:username/reset-2fa`: POST restablece el 2FA de un usuario local y vuelve a exigirlo — restablecer el 2FA de un usuario: V8 aún no tiene TOTP; se construye con secreto sellado en SecretStore y pantallas de alta, reautenticación y restablecimiento | improve | eng |  |  | decided |
| PL-442 | routes/admin.js:500 | `GET /system-info`: GET información del sistema: versión, build, commit, rama, fecha, soporte de reinicio, Node, plataforma, arquitectura, tiempo activo y memoria — versión y estado del sistema; faltan Node, memoria y tiempo activo | improve | eng | apps/api/src/controllers/system.ts:17 |  | decided |
| PL-443 | routes/admin.js:527 | `POST /restart`: POST reinicia el servicio (termina el proceso en 2 s si hay administrador de servicio); audita — reiniciar el servicio desde la pantalla de sistema (ver PL-236) | improve | eng |  |  | decided |
| PL-444 | routes/admin.js:537 | `GET /operations`: GET ajustes y estado de copias diarias y alertas por correo — ver PL-209 | improve | eng |  |  | decided |
| PL-445 | routes/admin.js:542 | `POST /operations`: POST guarda esos ajustes y audita — ver PL-209 | improve | eng |  |  | decided |
| PL-446 | routes/admin.js:553 | `GET /backups`: GET lista los zip de data/backups con tamaño y fecha deducida del nombre — V8 lista y crea copias de la base; falta ver, crear y borrar desde la pantalla con auditoría | improve | eng | packages/ops/src/backup.ts:48 |  | decided |
| PL-447 | routes/admin.js:565 | `createdAt`: fecha deducida del nombre de la copia — sobra en V8 | drop | eng |  |  | dropped |
| PL-448 | routes/admin.js:575 | `POST /backup`: POST crea una copia comprimida y audita — V8 lista y crea copias de la base; falta ver, crear y borrar desde la pantalla con auditoría | improve | eng | packages/ops/src/backup.ts:48 |  | decided |
| PL-449 | routes/admin.js:594 | `POST /restore/:name`: POST restaura una copia: antes guarda una copia de seguridad pre-restore, restaura, cierra todas las sesiones, registra y audita; si falla algo, avisa — restaurar guardando antes una copia de seguridad y cerrando todas las sesiones | improve | eng | packages/ops/src/backup.ts:72 |  | decided |
| PL-450 | routes/admin.js:631 | `DELETE /backup/:name`: DELETE borra una copia (solo nombre .zip sin ruta); audita — V8 lista y crea copias de la base; falta ver, crear y borrar desde la pantalla con auditoría | improve | eng | packages/ops/src/backup.ts:48 |  | decided |
| PL-451 | routes/admin.js:652 | `GET /modules`: GET módulos con estado en vivo — módulos con su estado, activar y apagar con auditoría | keep | eng | apps/api/src/controllers/settings.ts:99 |  | implemented |
| PL-452 | routes/admin.js:656 | `PUT /modules/:id`: PUT enciende o apaga un módulo (solo apagar surte efecto en vivo); audita — módulos con su estado, activar y apagar con auditoría | keep | eng | apps/api/src/controllers/settings.ts:99 |  | implemented |
| PL-453 | routes/admin.js:675 | `DELETE /modules/:id/override`: DELETE quita el apagado guardado de un módulo; audita — sin variables de entorno no hay apagado que quitar; el interruptor es el único estado | drop | eng |  |  | dropped |
| PL-454 | routes/adminUpdates.js:21 | `actorName`: nombre de quien actúa para registrar — sobra en V8 | drop | eng |  |  | dropped |
| PL-455 | routes/adminUpdates.js:50 | `errorResponse`: traduce errores del Update Center a código HTTP (configuración 400/409, firma 409, almacén dañado 500, resto 502) — errores del actualizador con código claro | keep | eng | apps/api/src/errors.ts:8 |  | decided |
| PL-456 | routes/adminUpdates.js:59 | `rollbackVersion`: indica a qué versión volvería una reversión, para avisar antes — avisar a qué versión volvería la reversión | improve | eng | apps/api/src/controllers/system.ts:31 |  | decided |
| PL-457 | routes/adminUpdates.js:65 | `GET /updates/status`: GET estado: versión actual, ajustes públicos, última comprobación e instalación, si hay una en curso, si hay instalación atascada, y versión de reversión (sin efectos de escritura) — estado de actualización | keep | eng | apps/api/src/controllers/system.ts:31 |  | implemented |
| PL-458 | routes/adminUpdates.js:93 | `POST /updates/settings`: POST guarda ajustes (administrador de servicio, nombre, raíz, disposición); el origen no se puede cambiar aquí — ajustes y token de actualización solo en el .env del servidor | drop | eng |  |  | dropped |
| PL-459 | routes/adminUpdates.js:103 | `POST /updates/token`: POST guarda el token de GitHub — ajustes y token de actualización solo en el .env del servidor | drop | eng |  |  | dropped |
| PL-460 | routes/adminUpdates.js:113 | `POST /updates/token/clear`: POST borra el token — ajustes y token de actualización solo en el .env del servidor | drop | eng |  |  | dropped |
| PL-461 | routes/adminUpdates.js:123 | `POST /updates/check`: POST comprueba la última versión del manifiesto y firma — comprobar actualización ahora | keep | eng | apps/api/src/controllers/system.ts:60 |  | implemented |
| PL-462 | routes/adminUpdates.js:140 | `POST /updates/download`: POST descarga la versión: exige manifiesto con URL y SHA256 de la comprobación — V8 no descarga en dos pasos: el actualizador baja y verifica al instalar | drop | eng |  |  | dropped |
| PL-463 | routes/adminUpdates.js:154 | `POST /updates/install`: POST instala: espera a confirmar que el actualizador arrancó antes de responder 200 — instalar pide al actualizador y responde 202 | keep | eng | apps/api/src/controllers/system.ts:47 |  | implemented |
| PL-464 | routes/adminUpdates.js:176 | `POST /updates/rollback`: POST revierte con la misma confirmación — ver PL-296 | improve | eng | packages/ops/src/installation.ts:193 |  | decided |
| PL-465 | routes/adminUpdates.js:193 | `POST /updates/reconcile`: POST marca como fallidas las instalaciones atascadas (solo reparación del historial) — historial, registros y limpieza (ver PL-350) | improve | eng |  |  | decided |
| PL-466 | routes/adminUpdates.js:207 | `GET /updates/history`: GET lista el historial — historial, registros y limpieza (ver PL-350) | improve | eng |  |  | decided |
| PL-467 | routes/adminUpdates.js:215 | `POST /updates/history/cleanup`: POST limpia historial por 30, 90, 180 días o todo, con opción de borrar logs — historial, registros y limpieza (ver PL-350) | improve | eng |  |  | decided |
| PL-468 | routes/adminUpdates.js:244 | `GET /updates/logs/:id`: GET texto del log de una actualización — historial, registros y limpieza (ver PL-350) | improve | eng |  |  | decided |
| PL-469 | routes/config.js:17 | `GET /public`: GET /api/config/public (sin sesión): nombre del proyecto, asunto de correo, logo, versión, minutos de inactividad, nombre de la aplicación, módulos activos y si AD está activo; alimenta el menú del navegador — nombre, módulos y minutos de inactividad llegan con me; la pantalla de acceso usa el estado de alta | keep | eng | apps/api/src/controllers/auth.ts:66 |  | implemented |
| PL-470 | utils/logger.js:20 | `ensure`: crea la carpeta logs — sobra en V8 | drop | eng |  |  | dropped |
| PL-471 | utils/logger.js:24 | `rotateSyncIfNeeded`: rota un archivo de log al pasar de 50 MB conservando 5 archivos (por entorno) — V8 escribe un registro JSON por salida estándar (pino); no rota archivos propios | drop | eng |  |  | dropped |
| PL-472 | utils/logger.js:37 | `logError`: escribe un error en error.log y en consola — errores con mensaje, código y pila en el registro | keep | eng | packages/core/src/logger.ts:5 |  | implemented |
| PL-473 | utils/logger.js:45 | `normalizeError`: resume un error: mensaje, código y pila — errores con mensaje, código y pila en el registro | keep | eng | packages/core/src/logger.ts:5 |  | implemented |
| PL-474 | utils/logger.js:54 | `sanitizeLogData`: sanea datos para el log: oculta claves con password, pass, secret, token, cookie, authorization, csrf o session; maneja ciclos y errores — se ocultan contraseñas, cookies y token CSRF | keep | eng | packages/core/src/logger.ts:8 |  | implemented |
| PL-475 | utils/logger.js:73 | `sanitizeUrlForLog`: sanea una URL: quita parámetros sensibles y deja solo los de una lista (page, limit, status, type, moduleid, action, outcome, since, compact), valor máx. 80 caracteres — V8 registra la ruta sin parámetros de consulta, que es lo más seguro | improve | eng | apps/api/src/app.ts:80 |  | decided |
| PL-476 | utils/logger.js:94 | `sanitizeRouteForLog`: ruta saneada de una petición — V8 registra la ruta sin parámetros de consulta, que es lo más seguro | improve | eng | apps/api/src/app.ts:80 |  | decided |
| PL-477 | utils/logger.js:98 | `appendJsonLine`: agrega una línea JSON a un archivo con rotación — V8 escribe un registro JSON por salida estándar (pino); no rota archivos propios | drop | eng |  |  | dropped |
| PL-478 | utils/logger.js:104 | `logEvent`: registra un evento (hora, nivel, evento, datos saneados) en app.log y en consola — V8 escribe un registro JSON por salida estándar (pino); no rota archivos propios | drop | eng |  |  | dropped |
| PL-479 | utils/logger.js:117 | `createModuleLogger`: crea un registrador por módulo con niveles debug, info, warn, error — registro hijo por módulo | keep | eng | packages/core/src/logger.ts:5 |  | implemented |
| PL-480 | utils/logger.js:118 | `write`: escribe con el módulo como dato — sobra en V8 | drop | eng |  |  | dropped |
| PL-481 | utils/logger.js:129 | `getRequestAuthContext`: contexto de autenticación de una petición: autenticado, onboarding o anónimo, con usuario — cada petición se registra con requestId; los eventos de acceso van a la auditoría | keep | eng | apps/api/src/app.ts:80 |  | implemented |
| PL-482 | utils/logger.js:154 | `logRequest`: registra un evento de petición con requestId, correlationId, ruta, método, usuario, contexto e IP — cada petición se registra con requestId; los eventos de acceso van a la auditoría | keep | eng | apps/api/src/app.ts:80 |  | implemented |
| PL-483 | utils/logger.js:169 | `logAuthEvent`: registra un evento de autenticación en auth.log — cada petición se registra con requestId; los eventos de acceso van a la auditoría | keep | eng | apps/api/src/app.ts:80 |  | implemented |
| PL-484 | utils/crypto.js:9 | `derive`: deriva una clave de 32 bytes con SHA-256 — AES-256-GCM con clave maestra y clave anterior para rotarla | keep | eng | packages/core/src/secrets.ts:19 |  | implemented |
| PL-485 | utils/crypto.js:11 | `getKeys`: toma las claves: APP_SECRET_KEY (mínimo 32 caracteres) primero y SESSION_SECRET como respaldo; falla si no hay ninguna — AES-256-GCM con clave maestra y clave anterior para rotarla | keep | eng | packages/core/src/secrets.ts:19 |  | implemented |
| PL-486 | utils/crypto.js:19 | `encrypt`: cifra con AES-256-GCM (iv 12, etiqueta 16) en base64; un valor vacío da null — AES-256-GCM con clave maestra y clave anterior para rotarla | keep | eng | packages/core/src/secrets.ts:19 |  | implemented |
| PL-487 | utils/crypto.js:29 | `decrypt`: descifra probando cada clave; devuelve null si ninguna sirve — AES-256-GCM con clave maestra y clave anterior para rotarla | keep | eng | packages/core/src/secrets.ts:19 |  | implemented |
| PL-488 | utils/password.js:8 | `isStrongPassword`: valida contraseña fuerte: mínimo 12 (PASSWORD_MIN_LEN), mayúscula, minúscula, número, símbolo, sin el usuario, no común, sin secuencias (1234, abcd, qwerty, asdf, zxcv, password) y sin tres caracteres iguales seguidos; mensajes en español — V8 exige 12 caracteres; faltan las reglas de mayúscula, número, símbolo y contraseñas comunes | improve | eng | packages/contracts/src/index.ts:32 |  | decided |
| PL-489 | utils/totpSecret.js:12 | `sealStoredSecrets`: cifra los secretos 2FA guardados en claro al arrancar y devuelve cuántos cambió — ver PL-043 | drop | eng |  |  | dropped |
| PL-490 | utils/sealedValue.js:10 | `isSealed`: indica si un valor ya está sellado (prefijo enc:v1:) — valores cifrados con versión en el texto | keep | eng | packages/core/src/secrets.ts:19 |  | implemented |
| PL-491 | utils/sealedValue.js:11 | `seal`: sella un valor con el cifrado de la aplicación; si ya está sellado lo deja — valores cifrados con versión en el texto | keep | eng | packages/core/src/secrets.ts:19 |  | implemented |
| PL-492 | utils/sealedValue.js:13 | `open`: abre un valor sellado; si no se puede leer queda vacío; un valor viejo sin sellar se devuelve igual — valores cifrados con versión en el texto | keep | eng | packages/core/src/secrets.ts:19 |  | implemented |
| PL-493 | utils/db.js:56 | `nowMs`: hora actual en milisegundos — sobra en V8 | drop | eng |  |  | dropped |
| PL-494 | utils/db.js:58 | `kvGet`: lee un valor JSON por clave de la tabla kv_json — sobra en V8 | drop | eng |  |  | dropped |
| PL-495 | utils/db.js:64 | `kvSet`: guarda un valor JSON por clave (inserta o actualiza con fecha) — sobra en V8 | drop | eng |  |  | dropped |
| PL-496 | utils/dataUtil.js:22 | `ensureDirFor`: crea la carpeta del archivo — sobra en V8 | drop | eng |  |  | dropped |
| PL-497 | utils/dataUtil.js:27 | `isDataJson`: decide si un archivo es uno de los JSON de data (config, users, kb, kb_files, ips, heartbeat, heartbeat_log, history) que se redirigen a SQLite — sobra en V8 | drop | eng |  |  | dropped |
| PL-498 | utils/dataUtil.js:34 | `keyFor`: clave kv de un archivo — sobra en V8 | drop | eng |  |  | dropped |
| PL-499 | utils/dataUtil.js:39 | `readPhysicalJson`: lee un JSON del disco; si está corrupto falla con INVALID_JSON — sobra en V8 | drop | eng |  |  | dropped |
| PL-500 | utils/dataUtil.js:53 | `bootstrapKvFromPhysical`: la primera lectura copia el archivo físico a la base — sobra en V8 | drop | eng |  |  | dropped |
| PL-501 | utils/dataUtil.js:63 | `shouldThrowOnCorrupt`: decide si un error de JSON corrupto debe lanzarse — sobra en V8 | drop | eng |  |  | dropped |
| PL-502 | utils/dataUtil.js:68 | `readJsonSafe`: lee un JSON seguro: los archivos de data salen de SQLite (con arranque desde el archivo físico), el resto del disco; si falla devuelve el valor por defecto salvo que se pida lanzar — sobra en V8 | drop | eng |  |  | dropped |
| PL-503 | utils/dataUtil.js:96 | `writeJson`: escribe un JSON: los de data en SQLite, el resto en disco — sobra en V8 | drop | eng |  |  | dropped |
| PL-504 | utils/dataUtil.js:113 | `updateDataJson`: actualización atómica de un JSON de data dentro de una transacción inmediata — sobra en V8 | drop | eng |  |  | dropped |
| PL-505 | utils/validators.js:9 | `sanitizeString`: quita todo HTML de un texto y lo recorta — Zod recorta y limita los textos; se escapan al mostrar | keep | eng | packages/core/src/nest.ts:56 |  | implemented |
| PL-506 | utils/validators.js:14 | `plainText`: texto plano: cambia caracteres de control por espacios, recorta y limita el largo; los textos se guardan tal cual y se escapan al mostrar — Zod recorta y limita los textos; se escapan al mostrar | keep | eng | packages/core/src/nest.ts:56 |  | implemented |
| PL-507 | utils/validators.js:21 | `handleValidation`: responde 400 con detalles si falla la validación — 400 con detalles | keep | eng | packages/core/src/nest.ts:56 |  | implemented |
| PL-508 | utils/clientIp.js:7 | `normalizeClientIp`: normaliza una IP: primer valor de una lista, IPv4 con puerto, IPv6 entre corchetes; si no es válida devuelve 'unknown' — IP real detrás del proxy de confianza | keep | eng | apps/api/src/app.ts:66 |  | implemented |
| PL-509 | utils/clientIp.js:24 | `getClientIp`: IP del cliente desde req.ip o el socket — IP real detrás del proxy de confianza | keep | eng | apps/api/src/app.ts:66 |  | implemented |
| PL-510 | utils/idleMinutes.js:6 | `isIdleMinutes`: valida minutos de inactividad (entero 1..480) — V8 tiene 60 minutos fijos de inactividad en el servidor; falta que sea ajuste de la organización | improve | eng | apps/api/src/sessions.ts:9 |  | decided |
| PL-511 | utils/idleMinutes.js:9 | `resolveIdleMinutes`: minutos que aplica el navegador: lo elegido (15 por defecto) sin pasar del límite del servidor SESSION_IDLE_MINUTES — V8 tiene 60 minutos fijos de inactividad en el servidor; falta que sea ajuste de la organización | improve | eng | apps/api/src/sessions.ts:9 |  | decided |
| PL-512 | utils/auth.js:4 | `normalizeGroup`: normaliza un grupo (minúsculas; refill pasa a fill) — los grupos de V8 son grupos de permisos (ADR 0018); no hay normalización de nombres | drop | eng |  |  | dropped |
| PL-513 | utils/auth.js:10 | `normalizeGroups`: normaliza una lista de grupos sin repetidos — los grupos de V8 son grupos de permisos (ADR 0018); no hay normalización de nombres | drop | eng |  |  | dropped |
| PL-514 | utils/auth.js:15 | `publicUser`: vista pública de un usuario sin hash, 2FA ni claves; con nombre visible, correo y grupos — vista pública del usuario sin hash | keep | eng | apps/api/src/controllers/auth.ts:66 |  | implemented |
| PL-515 | utils/auth.js:33 | `sessionUser`: usuario de sesión: una sesión de AD conserva la identidad y el rol que dio el directorio — el inicio de sesión con Active Directory aún no existe en V8 (ver PL-044): la sesión de AD conserva su identidad y recibe sus grupos | improve | eng |  |  | decided |
| PL-516 | utils/auth.js:42 | `setSessionUser`: asigna el usuario a la sesión y borra el 2FA pendiente — cada inicio de sesión crea una sesión nueva con token nuevo | keep | eng | apps/api/src/sessions.ts:12 |  | implemented |
| PL-517 | utils/auth.js:51 | `regenerateSessionUser`: regenera la sesión en un acceso nuevo y guarda solo lo recién autenticado — cada inicio de sesión crea una sesión nueva con token nuevo | keep | eng | apps/api/src/sessions.ts:12 |  | implemented |
| PL-518 | utils/auth.js:71 | `getAuthenticatedUser`: usuario autenticado de la petición — usuario de la petición y 401 sin sesión | keep | eng | apps/api/src/guard.ts:35 |  | implemented |
| PL-519 | utils/auth.js:75 | `hasOnboardingSession`: indica si hay un onboarding en curso — usuario de la petición y 401 sin sesión | keep | eng | apps/api/src/guard.ts:35 |  | implemented |
| PL-520 | utils/auth.js:79 | `hasAnyGroup`: indica si el usuario tiene alguno de los grupos pedidos — los grupos de V8 son grupos de permisos (ADR 0018); no hay normalización de nombres | drop | eng |  |  | dropped |
| PL-521 | utils/auth.js:86 | `requireLocalAuth`: exige sesión (401 si no) — usuario de la petición y 401 sin sesión | keep | eng | apps/api/src/guard.ts:35 |  | implemented |
| PL-522 | utils/mailUtil.js:10 | `normalizeSmtpConfig`: normaliza la configuración SMTP (acepta claves con o sin prefijo smtp; autofirmados por ajuste o por SMTP_TLS_REJECT_UNAUTH) — envío con tiempos máximos y aceptados y rechazados; el alineado del From con el usuario SMTP queda en PL-526 | keep | eng | packages/mailer/src/index.ts:26 |  | implemented |
| PL-523 | utils/mailUtil.js:35 | `buildTransportOptions`: arma las opciones de transporte: STARTTLS si no es seguro, tiempos 15, 15 y 20 s, TLS, depuración por entorno, nombre EHLO y pool por entorno — envío con tiempos máximos y aceptados y rechazados; el alineado del From con el usuario SMTP queda en PL-526 | keep | eng | packages/mailer/src/index.ts:26 |  | implemented |
| PL-524 | utils/mailUtil.js:64 | `createTransporter`: crea el transporte de nodemailer — sobra en V8 | drop | eng |  |  | dropped |
| PL-525 | utils/mailUtil.js:68 | `verifySmtp`: verifica el SMTP con 5 s de límite y registra — envío con tiempos máximos y aceptados y rechazados; el alineado del From con el usuario SMTP queda en PL-526 | keep | eng | packages/mailer/src/index.ts:26 |  | implemented |
| PL-526 | utils/mailUtil.js:92 | `normalizeFrom`: si el remitente preferido no coincide con el dominio del usuario SMTP, usa el usuario como From y mueve el preferido a Reply-To — si el remitente no coincide con el dominio del usuario SMTP, usar el usuario y poner el otro en Reply-To; V8 no lo hace | improve | eng | packages/mailer/src/index.ts:26 |  | decided |
| PL-527 | utils/mailUtil.js:109 | `sendMail`: envía el correo con sobre alineado al usuario SMTP; éxito si hay aceptados o respuesta 2xx; devuelve aceptados, rechazados, respuesta y sobre — envío con tiempos máximos y aceptados y rechazados; el alineado del From con el usuario SMTP queda en PL-526 | keep | eng | packages/mailer/src/index.ts:26 |  | implemented |
| PL-528 | utils/emailAttachmentPolicy.js:5 | `bytesHuman`: formatea bytes legibles — sobra en V8 | drop | eng |  |  | dropped |
| PL-529 | utils/emailAttachmentPolicy.js:13 | `makeHttpError`: crea un error con estado HTTP y código — política de adjuntos única (V7 tiene dos): presupuesto de 25 MB por adjunto y en total, con tamaño MIME estimado, y rechazo claro; V8 no la tiene en el mailer | improve | eng |  |  | decided |
| PL-530 | utils/emailAttachmentPolicy.js:21 | `isControlledHttpError`: indica si un error es controlado (estado 4xx o 5xx con código) — política de adjuntos única (V7 tiene dos): presupuesto de 25 MB por adjunto y en total, con tamaño MIME estimado, y rechazo claro; V8 no la tiene en el mailer | improve | eng |  |  | decided |
| PL-531 | utils/emailAttachmentPolicy.js:25 | `toErrorPayload`: arma la respuesta de error con código, mensaje, motivos, tamaños, resumen e id de inspección — política de adjuntos única (V7 tiene dos): presupuesto de 25 MB por adjunto y en total, con tamaño MIME estimado, y rechazo claro; V8 no la tiene en el mailer | improve | eng |  |  | decided |
| PL-532 | utils/emailAttachmentPolicy.js:44 | `buildAttachmentPolicyDecision`: decide si los adjuntos caben: presupuesto de 25 MB por adjunto y total, tamaño MIME estimado con factor 1,37, adjuntos vacíos rechazados; devuelve permitido, motivos y tamaños — política de adjuntos única (V7 tiene dos): presupuesto de 25 MB por adjunto y en total, con tamaño MIME estimado, y rechazo claro; V8 no la tiene en el mailer | improve | eng |  |  | decided |
| PL-533 | utils/emailAttachmentPolicy.js:84 | `makeAttachmentLimitExceededError`: error ATTACHMENT_LIMIT_EXCEEDED (400) — política de adjuntos única (V7 tiene dos): presupuesto de 25 MB por adjunto y en total, con tamaño MIME estimado, y rechazo claro; V8 no la tiene en el mailer | improve | eng |  |  | decided |
| PL-534 | utils/emailAttachmentPolicy.js:88 | `makeSmtpAttachmentRejectedError`: error SMTP_ATTACHMENT_REJECTED (400) — política de adjuntos única (V7 tiene dos): presupuesto de 25 MB por adjunto y en total, con tamaño MIME estimado, y rechazo claro; V8 no la tiene en el mailer | improve | eng |  |  | decided |
| PL-535 | utils/emailAttachmentPolicy.js:92 | `isPolicyError`: detecta que el servidor SMTP rechazó por política o tamaño (554, 5.1.x, message size, too large) — política de adjuntos única (V7 tiene dos): presupuesto de 25 MB por adjunto y en total, con tamaño MIME estimado, y rechazo claro; V8 no la tiene en el mailer | improve | eng |  |  | decided |
| PL-536 | utils/emailAttachmentPolicy.js:97 | `logBusinessWarn`: escribe un aviso de negocio en consola — sobra en V8 | drop | eng |  |  | dropped |
| PL-537 | utils/attachmentPolicy.js:10 | `bytesHuman`: formatea bytes legibles — sobra en V8 | drop | eng |  |  | dropped |
| PL-538 | utils/attachmentPolicy.js:18 | `inspectFile`: revisa un archivo: nombre, existencia, tamaño y error — política de adjuntos única (V7 tiene dos): presupuesto de 25 MB por adjunto y en total, con tamaño MIME estimado, y rechazo claro; V8 no la tiene en el mailer | improve | eng |  |  | decided |
| PL-539 | utils/attachmentPolicy.js:42 | `estimateMimeMessageBytes`: estima el tamaño del correo MIME: bytes por 1,37 más 256 KB fijos — política de adjuntos única (V7 tiene dos): presupuesto de 25 MB por adjunto y en total, con tamaño MIME estimado, y rechazo claro; V8 no la tiene en el mailer | improve | eng |  |  | decided |
| PL-540 | utils/attachmentPolicy.js:47 | `evaluateAttachments`: evalúa adjuntos: faltan o están vacíos los requeridos, un adjunto grande, total sobre el presupuesto (24 MB) y tamaño MIME sobre el límite SMTP; devuelve si se puede adjuntar y motivos — política de adjuntos única (V7 tiene dos): presupuesto de 25 MB por adjunto y en total, con tamaño MIME estimado, y rechazo claro; V8 no la tiene en el mailer | improve | eng |  |  | decided |
| PL-541 | server/secure-uploads.js:19 | `sanitizeFile`: valida un nombre de archivo: solo el nombre base sin rutas y con caracteres de nombre habituales — V8 comprueba tipo y contenido de los archivos; las descargas se sirven por rutas de cada módulo con su permiso | improve | eng | packages/core/src/file-types.ts:37 |  | decided |
| PL-542 | server/secure-uploads.js:28 | `sendFile`: envía el archivo: 404 si no existe; PDF en línea y el resto como descarga (o dl=1); nosniff y sin caché — descarga de archivos con sesión, PDF en línea y el resto como descarga, nosniff y sin caché | improve | eng |  |  | decided |
| PL-543 | server/secure-uploads.js:44 | `handler`: resuelve el directorio permitido (pdfs, zips, kb y extras) y el archivo; rechaza lo demás — V8 comprueba tipo y contenido de los archivos; las descargas se sirven por rutas de cada módulo con su permiso | improve | eng | packages/core/src/file-types.ts:37 |  | decided |
| PL-544 | server/secure-uploads.js:63 | `GET /:dir/:file`: GET /api/uploads/:dir/:file entrega un archivo de la carpeta de subidas con sesión — descarga de archivos con sesión, PDF en línea y el resto como descarga, nosniff y sin caché | improve | eng |  |  | decided |
| PL-545 | server/secure-uploads.js:64 | `GET /:dir/:dir2/:file`: GET variante con directorio duplicado por error (pdfs/pdfs/archivo) — ruta duplicada por error | drop | eng |  |  | dropped |
| PL-546 | scripts/build-release-zip.js:49 | `sha256Hex`: SHA256 de un buffer — la versión se arma en tools/release excluyendo datos | platform | eng | tools/release/lib.mjs:26 |  | decided |
| PL-547 | scripts/build-release-zip.js:53 | `listTrackedFiles`: lista los archivos versionados en git de una referencia — tools/release/build.mjs arma y firma el paquete | platform | eng | tools/release/lib.mjs:26 |  | decided |
| PL-548 | scripts/build-release-zip.js:63 | `isExcludedPath`: decide si una ruta se excluye de la versión por segmento (.git, node_modules, data, uploads, logs, backups, releases, current, daemon, .env, bases de datos) — la versión se arma en tools/release excluyendo datos | platform | eng | tools/release/lib.mjs:26 |  | decided |
| PL-549 | scripts/build-release-zip.js:73 | `selectReleaseFiles`: separa archivos incluidos y excluidos — tools/release/build.mjs arma y firma el paquete | platform | eng | tools/release/lib.mjs:26 |  | decided |
| PL-550 | scripts/build-release-zip.js:85 | `buildReleaseZipBuffer`: arma en memoria el zip de la versión desde git y verifica con el mismo escáner del Update Center que no lleve datos operativos — la versión se arma en tools/release excluyendo datos | platform | eng | tools/release/lib.mjs:26 |  | decided |
| PL-551 | scripts/build-release-zip.js:109 | `main`: línea de comandos: --ref y --out; escribe el zip y muestra cantidad y SHA256 — tools/release/build.mjs arma y firma el paquete | platform | eng | tools/release/lib.mjs:26 |  | decided |
| PL-552 | scripts/generate-release-key.js:11 | `generate`: crea el par de claves Ed25519 de firma de versiones: la privada se escribe fuera del repositorio con permisos 600 y nunca se imprime; muestra la pública para el .env del servidor — par de claves Ed25519 fuera del repositorio | platform | eng | tools/release/keygen.mjs:12 |  | decided |
| PL-553 | scripts/generate-version.js:16 | `safeExec`: ejecuta un comando de git sin fallar — sobra | drop | eng |  |  | dropped |
| PL-554 | scripts/generate-version.js:20 | `main`: genera VERSION.json con versión (de package.json), build, commit, rama y fecha, solo en CI — la versión viaja en el paquete | platform | eng | apps/api/src/version.ts |  | decided |
| PL-555 | scripts/recover-admin.js:13 | `recoverAdmin`: recuperación por consola: devuelve el rol admin a una cuenta local existente sin crear cuentas ni tocar contraseñas o 2FA — recuperar el acceso de administrador por consola, sin crear cuentas ni tocar contraseñas; V8 no tiene esta herramienta | improve | eng |  |  | decided |
| PL-556 | scripts/run-node-tests.js:12 | `walk`: busca los *.test.js bajo test y los ejecuta con node --test dentro de una copia desechable — sobra en V8 | drop | eng |  |  | dropped |
| PL-557 | scripts/smoke_system.js:13 | `delay`: espera — sobra en V8 | drop | eng |  |  | dropped |
| PL-558 | scripts/smoke_system.js:17 | `request`: petición con 3 reintentos y límite de tiempo — la comprobación de salud tras instalar la hace el instalador; las pruebas e2e cubren las pantallas | platform | eng | tools/release/Install.ps1 |  | decided |
| PL-559 | scripts/smoke_system.js:39 | `withBaseUrl`: levanta el servidor en un puerto libre (o usa BASE_URL) para la prueba — la comprobación de salud tras instalar la hace el instalador; las pruebas e2e cubren las pantallas | platform | eng | tools/release/Install.ps1 |  | decided |
| PL-560 | scripts/smoke_system.js:63 | `assertStatus`: compara un estado HTTP con lo esperado — sobra en V8 | drop | eng |  |  | dropped |
| PL-561 | scripts/smoke_system.js:68 | `main`: comprobaciones: /health, /healthz, /readyz con módulos, rutas de sistema denegadas sin sesión, login.html, cliente de API y panel protegido — la comprobación de salud tras instalar la hace el instalador; las pruebas e2e cubren las pantallas | platform | eng | tools/release/Install.ps1 |  | decided |
| PL-562 | scripts/smoke_system.js:71 | `check`: una comprobación individual — sobra en V8 | drop | eng |  |  | dropped |
| PL-563 | scripts/test-sandbox.js:19 | `isPrivatePath`: decide qué rutas son privadas (datos, secretos, certificados, journals) para no copiarlas al entorno de prueba — V8 prueba con PostgreSQL embebido y servicios falsos, nunca contra sistemas reales | drop | eng |  |  | dropped |
| PL-564 | scripts/test-sandbox.js:28 | `sandboxEnv`: arma el entorno de prueba sin variables que apunten a sistemas reales (AD, Graph, SMTP, LibreNMS, Sophos, etc.) y con la lectura de directorio apagada — V8 prueba con PostgreSQL embebido y servicios falsos, nunca contra sistemas reales | drop | eng |  |  | dropped |
| PL-565 | scripts/test-sandbox.js:41 | `gitList`: lista archivos de git — sobra en V8 | drop | eng |  |  | dropped |
| PL-566 | scripts/test-sandbox.js:47 | `copyFile`: copia un archivo creando carpetas — sobra en V8 | drop | eng |  |  | dropped |
| PL-567 | scripts/test-sandbox.js:54 | `copyCheckout`: clona el repositorio y superpone el árbol de trabajo sin datos ni secretos — V8 prueba con PostgreSQL embebido y servicios falsos, nunca contra sistemas reales | drop | eng |  |  | dropped |
| PL-568 | scripts/test-sandbox.js:69 | `copyInstallation`: copia una instalación sin git dejando datos y secretos — sobra en V8 | drop | eng |  |  | dropped |
| PL-569 | scripts/test-sandbox.js:81 | `createSandbox`: crea la carpeta temporal desechable — V8 prueba con PostgreSQL embebido y servicios falsos, nunca contra sistemas reales | drop | eng |  |  | dropped |
| PL-570 | scripts/test-sandbox.js:89 | `removeSandbox`: borra la copia temporal — V8 prueba con PostgreSQL embebido y servicios falsos, nunca contra sistemas reales | drop | eng |  |  | dropped |
| PL-571 | scripts/test-sandbox.js:98 | `runInSandbox`: ejecuta node dentro de la copia y devuelve el código de salida — V8 prueba con PostgreSQL embebido y servicios falsos, nunca contra sistemas reales | drop | eng |  |  | dropped |
| PL-572 | scripts/test-sandbox.js:115 | `isSandboxed`: indica si el proceso ya corre dentro de la copia — sobra en V8 | drop | eng |  |  | dropped |
| PL-573 | scripts/update-release-manifests.js:11 | `required`: exige un campo no vacío — sobra en V8 | drop | eng |  |  | dropped |
| PL-574 | scripts/update-release-manifests.js:17 | `safeManifestFileName`: nombre seguro del manifiesto por versión — manifiesto firmado de cada versión | platform | eng | tools/release/lib.mjs:26 |  | decided |
| PL-575 | scripts/update-release-manifests.js:21 | `githubAssetApiUrl`: URL de la API de activos de GitHub — manifiesto firmado de cada versión | platform | eng | tools/release/lib.mjs:26 |  | decided |
| PL-576 | scripts/update-release-manifests.js:25 | `buildManifest`: arma el manifiesto: app, canal, versión, commit, rama, fecha, ejecución de CI, URL del artefacto, SHA256 de 64 hex y resultado de pruebas — manifiesto firmado de cada versión | platform | eng | tools/release/lib.mjs:26 |  | decided |
| PL-577 | scripts/update-release-manifests.js:56 | `writeReleaseManifests`: escribe el manifiesto de la versión y latest.manifest.json — tools/release/build.mjs arma y firma el paquete | platform | eng | tools/release/lib.mjs:26 |  | decided |
| PL-578 | scripts/update-release-manifests.js:66 | `main`: firma el manifiesto si hay clave de firma (si no, avisa que no está firmado) y escribe manifest.json — tools/release/build.mjs arma y firma el paquete | platform | eng | tools/release/lib.mjs:26 |  | decided |
| PL-579 | scripts/updater/backup-data.js:13 | `main`: copia de datos antes de actualizar: guarda las bases (sin sesiones) y los JSON en data/backups con el actualizador parado; no toca las subidas — copia antes de actualizar con el servicio parado (V8 lo hace en installation.update) | improve | eng | packages/ops/src/backup.ts:26 |  | decided |
| PL-580 | scripts/updater/backup-data.js:15 | `option`: lee una opción de la línea de comandos — sobra en V8 | drop | eng |  |  | dropped |
| PL-590 | tools/create-local-admin.mjs:14 | `readUsers`: lee data/users.json — herramientas de V7 de archivos JSON o limpieza; V8 no las usa | drop | eng |  |  | dropped |
| PL-591 | tools/create-local-admin.mjs:24 | `writeUsers`: escribe data/users.json — herramientas de V7 de archivos JSON o limpieza; V8 no las usa | drop | eng |  |  | dropped |
| PL-592 | tools/create-local-admin.mjs:29 | `main`: crea o actualiza una cuenta local con rol admin y 2FA desactivado, contraseña recibida por línea de comandos (queda en el historial de la consola) — crear un administrador por consola con contraseña pedida sin eco; V8 tiene el alta inicial con código de configuración | improve | eng |  |  | decided |
| PL-593 | tools/migrate-to-sqlite.mjs:30 | `exists`: comprueba si existe un archivo — herramientas de V7 de archivos JSON o limpieza; V8 no las usa | drop | eng |  |  | dropped |
| PL-594 | tools/prune.mjs:26 | `hasArg`: indica si hay un argumento — herramientas de V7 de archivos JSON o limpieza; V8 no las usa | drop | eng |  |  | dropped |
| PL-595 | tools/prune.mjs:30 | `getArgValue`: lee el valor de un argumento — herramientas de V7 de archivos JSON o limpieza; V8 no las usa | drop | eng |  |  | dropped |
| PL-596 | tools/prune.mjs:60 | `ts`: marca de tiempo para la carpeta de papelera — herramientas de V7 de archivos JSON o limpieza; V8 no las usa | drop | eng |  |  | dropped |
| PL-597 | tools/prune.mjs:62 | `pad`: rellena con cero — herramientas de V7 de archivos JSON o limpieza; V8 no las usa | drop | eng |  |  | dropped |
| PL-598 | tools/prune.mjs:66 | `norm`: normaliza una ruta con barras — herramientas de V7 de archivos JSON o limpieza; V8 no las usa | drop | eng |  |  | dropped |
| PL-599 | tools/prune.mjs:71 | `exists`: comprueba si existe una ruta — herramientas de V7 de archivos JSON o limpieza; V8 no las usa | drop | eng |  |  | dropped |
| PL-600 | tools/prune.mjs:77 | `matchSimpleGlob`: compara una ruta contra un patrón simple (**, *, ?) — herramientas de V7 de archivos JSON o limpieza; V8 no las usa | drop | eng |  |  | dropped |
| PL-601 | tools/prune.mjs:79 | `esc`: escapa caracteres de expresión regular — herramientas de V7 de archivos JSON o limpieza; V8 no las usa | drop | eng |  |  | dropped |
| PL-602 | tools/prune.mjs:97 | `isExcluded`: decide si una ruta está excluida — herramientas de V7 de archivos JSON o limpieza; V8 no las usa | drop | eng |  |  | dropped |
| PL-603 | tools/prune.mjs:105 | `mkdirp`: crea carpetas — herramientas de V7 de archivos JSON o limpieza; V8 no las usa | drop | eng |  |  | dropped |
| PL-604 | tools/prune.mjs:109 | `hardRemove`: borra de forma definitiva un archivo o carpeta — herramientas de V7 de archivos JSON o limpieza; V8 no las usa | drop | eng |  |  | dropped |
| PL-605 | tools/prune.mjs:122 | `copyFile`: copia un archivo — herramientas de V7 de archivos JSON o limpieza; V8 no las usa | drop | eng |  |  | dropped |
| PL-606 | tools/prune.mjs:127 | `copyDir`: copia una carpeta — herramientas de V7 de archivos JSON o limpieza; V8 no las usa | drop | eng |  |  | dropped |
| PL-607 | tools/prune.mjs:144 | `moveOrCopy`: mueve a la papelera o copia y borra entre volúmenes | drop | | | | read |
| PL-608 | tools/prune.mjs:165 | `walk`: recorre el árbol sin entrar en carpetas excluidas | drop | | | | read |
| PL-609 | tools/prune.mjs:182 | `loadConfig`: lee prune.config.json (patrones, rutas explícitas, papelera y exclusiones base) | drop | | | | read |
| PL-610 | tools/prune.mjs:212 | `main`: limpieza de archivos no usados: simulación por defecto, --apply mueve a .trash, --hard borra; guarda un reporte — herramientas de V7 de archivos JSON o limpieza; V8 no las usa | drop | eng |  |  | dropped |
| PL-611 | tools/prune.mjs:246 | `human`: tamaño legible — herramientas de V7 de archivos JSON o limpieza; V8 no las usa | drop | eng |  |  | dropped |
| PL-612 | public/app.js:7 | `closeSession`: cierra la sesión solo cuando el servidor confirma el cierre y manda a login | improve | | | | read |
| PL-613 | public/app.js:16 | `startIdleLogout`: avisa a mitad del tiempo inactivo y cierra la sesión al vencer, con reintento cada 10 s si el servidor no confirma | keep | | | | read |
| PL-614 | public/app.js:20 | `hide`: quita el aviso de inactividad | drop | | | | read |
| PL-615 | public/app.js:21 | `dialog`: construye el diálogo de aviso de inactividad a mano con estilos en línea | improve | | | | read |
| PL-616 | public/app.js:37 | `expire`: cierra la sesión por inactividad y reintenta si no se confirma | keep | | | | read |
| PL-617 | public/app.js:64 | `$`: atajo para querySelector | drop | | | | read |
| PL-618 | public/app.js:65 | `$$`: atajo para querySelectorAll | drop | | | | read |
| PL-619 | public/app.js:66 | `escapeHtml`: escapa HTML (copia 1 de ~10 en V7) | drop | | | | read |
| PL-620 | public/app.js:74 | `rawHtml`: marca un texto como HTML ya seguro para la plantilla | drop | | | | read |
| PL-621 | public/app.js:75 | `html`: plantilla etiquetada que escapa los valores | drop | | | | read |
| PL-622 | public/app.js:83 | `spinner`: indicador de carga | improve | | | | read |
| PL-623 | public/app.js:90 | `toast`: avisos emergentes (toast) de 4,2 s con tipos ok, err, warn | improve | | | | read |
| PL-624 | public/app.js:102 | `getFileUrl`: arma la URL de descarga segura de PDF, ZIP y KB por la API | improve | | | | read |
| PL-625 | public/app.js:112 | `fallbackCsrfError`: error de CSRF cuando el ayudante no cargó | drop | | | | read |
| PL-626 | public/app.js:120 | `safeFetch`: fetch que bloquea mutaciones sin token CSRF | platform | | | | read |
| PL-627 | public/app.js:130 | `jsonOrThrow`: lee la respuesta JSON y lanza error con código, detalles y estado | platform | | | | read |
| PL-628 | public/app.js:152 | `api`: cliente de API unificado: cookies, JSON, errores con mensaje del servidor | platform | | | | read |
| PL-629 | public/app.js:177 | `mount`: monta contenido en un contenedor | drop | | | | read |
| PL-630 | public/app.js:184 | `renderIntegratedSection`: pinta el encabezado de módulo integrado | improve | | | | read |
| PL-631 | public/app.js:203 | `clearPoll`: detiene el sondeo de latido (código muerto del Ping Manager) | drop | | | | read |
| PL-632 | public/app.js:213 | `setBrandAndTitle`: pone el nombre del proyecto en la marca y el título; por defecto Checklist Pro | platform | | | | read |
| PL-633 | public/app.js:219 | `valOr`: devuelve el valor o un por defecto | drop | | | | read |
| PL-634 | public/app.js:223 | `getStoredTheme`: lee el tema guardado del navegador | improve | | | | read |
| PL-635 | public/app.js:224 | `getSystemTheme`: lee el tema del sistema operativo | improve | | | | read |
| PL-636 | public/app.js:225 | `applyTheme`: aplica tema claro u oscuro y lo guarda | improve | | | | read |
| PL-637 | public/app.js:237 | `initThemeSwitch`: conecta el interruptor y el botón de tema | improve | | | | read |
| PL-638 | public/app.js:286 | `isModuleTabEnabled`: dice si la pestaña de un módulo está activa según la configuración pública | platform | | | | read |
| PL-639 | public/app.js:292 | `fetchPublicConfig`: pide la configuración pública (nombre, versión, módulos, inactividad) y rellena el pie | platform | | | | read |
| PL-640 | public/app.js:314 | `fetchAuthMode`: pide el modo de autenticación (local o AD) | platform | | | | read |
| PL-641 | public/app.js:321 | `fetchWhoami`: pide quién es el usuario y sus grupos | platform | | | | read |
| PL-642 | public/app.js:328 | `userGroups`: devuelve los grupos del usuario (traduce el nombre antiguo refill a fill) | improve | | | | read |
| PL-643 | public/app.js:332 | `hasRole`: pregunta si el usuario tiene un rol | improve | | | | read |
| PL-644 | public/app.js:334 | `initSessionUi`: prepara la interfaz de sesión: marca, botón de salir (solo en modo local) | improve | | | | read |
| PL-645 | public/app.js:351 | `applyRoleTabsVisibility`: muestra u oculta pestañas según módulo activo y roles; si no conoce los grupos las deja visibles | improve | | | | read |
| PL-646 | public/app.js:379 | `refreshWhoami`: muestra el nombre y hasta 3 grupos del usuario | keep | | | | read |
| PL-647 | public/app.js:408 | `setActiveTab`: marca la pestaña activa y la desplaza a la vista | improve | | | | read |
| PL-648 | public/app.js:415 | `showTab`: cambia de pestaña: valida módulo activo, actualiza el hash y monta el módulo | improve | | | | read |
| PL-649 | public/app.js:430 | `renderModuleShell`: monta un módulo dentro de un iframe (5 módulos de V7) | improve | | | | read |
| PL-650 | public/app.js:515 | `getConfig`: lee la configuración del administrador | platform | | | | read |
| PL-651 | public/app.js:516 | `saveConfig`: guarda la configuración del administrador | platform | | | | read |
| PL-652 | public/app.js:517 | `smtpHandshake`: prueba la conexión SMTP | platform | | | | read |
| PL-653 | public/app.js:518 | `smtpSendTest`: envía un correo de prueba | platform | | | | read |
| PL-654 | public/app.js:522 | `renderAdmin`: pantalla de administración completa: marca, SMTP, LibreNMS, AD, usuarios, sistema, copias, módulos y Update Center en un solo archivo de unas 1400 líneas | improve | | | | read |
| PL-655 | public/app.js:628 | `showLibreNms`: muestra la integración LibreNMS y avisa de HTTP o certificado sin verificar | improve | | | | read |
| PL-656 | public/app.js:728 | `showSaved`: avisa de contraseñas sin cifrar o sin grupos de seguridad en AD | improve | | | | read |
| PL-657 | public/app.js:745 | `loadEnrollments`: lista las inscripciones 2FA de AD y permite restablecerlas | keep | | | | read |
| PL-658 | public/app.js:778 | `makeGroupRow`: fila de grupo de seguridad AD (DN y rol fill, admin o viewer) | improve | | | | read |
| PL-659 | public/app.js:807 | `renderGroups`: pinta la lista de grupos AD | improve | | | | read |
| PL-660 | public/app.js:835 | `readAdForm`: lee el formulario de AD | improve | | | | read |
| PL-661 | public/app.js:1024 | `ops`: busca un campo de la programación de operaciones | drop | | | | read |
| PL-662 | public/app.js:1025 | `showOperations`: muestra la copia diaria programada, alertas y su último estado | keep | | | | read |
| PL-663 | public/app.js:1062 | `renderModuleList`: lista módulos opcionales con interruptor; apagar vale al instante, encender necesita reinicio | improve | | | | read |
| PL-664 | public/app.js:1135 | `showInstallConfirmModal`: modal de instalación que exige escribir INSTALL | keep | | | | read |
| PL-665 | public/app.js:1167 | `onKeydown`: cierra el modal con Escape | keep | | | | read |
| PL-666 | public/app.js:1168 | `close`: cierra el modal y devuelve el resultado | keep | | | | read |
| PL-667 | public/app.js:1191 | `requestAnimationFrame`: espera el siguiente cuadro para mostrar el modal | drop | | | | read |
| PL-668 | public/app.js:1208 | `fmtDate`: formatea fecha | drop | | | | read |
| PL-669 | public/app.js:1210 | `renderUpdateCenter`: pantalla del Update Center: versión, comprobar, descargar, instalar, revertir, registros, arreglar instalación atascada | improve | | | | read |
| PL-670 | public/app.js:1275 | `setActionStatus`: muestra el estado de la acción de actualización | improve | | | | read |
| PL-671 | public/app.js:1281 | `renderHistory`: historial de actualizaciones (5 recientes, completo con filtros y página) | keep | | | | read |
| PL-672 | public/app.js:1286 | `historyCard`: tarjeta de un registro de actualización con detalle JSON y registro | keep | | | | read |
| PL-673 | public/app.js:1328 | `renderFullHistory`: historial completo con filtros de estado, fechas y paginación local | improve | | | | read |
| PL-674 | public/app.js:1520 | `setAdminSection`: cambia de sección del administrador entre General, Identidad, Integraciones, Módulos, Sistema, Copias | improve | | | | read |
| PL-675 | public/app.js:1542 | `loadSysInfo`: carga datos del sistema: versión, commit, Node, uptime, memoria, y deshabilita reiniciar si no hay gestor de servicio | keep | | | | read |
| PL-676 | public/app.js:1585 | `fmtBak`: formatea tamaño de copia | drop | | | | read |
| PL-677 | public/app.js:1592 | `renderBackupList`: lista las copias con restaurar (escribir RESTORE) y borrar | improve | | | | read |
| PL-678 | public/app.js:1639 | `loadBackups`: recarga la lista de copias | keep | | | | read |
| PL-679 | public/app.js:1730 | `loadUsers`: carga la tabla de usuarios locales | improve | | | | read |
| PL-680 | public/app.js:1762 | `readForm`: lee el formulario de usuario local | improve | | | | read |
| PL-681 | public/app.js:1775 | `fillForm`: rellena el formulario de usuario local | improve | | | | read |
| PL-682 | public/app.js:1787 | `setLocalUserMode`: alterna crear o editar usuario local | improve | | | | read |
| PL-683 | public/app.js:1814 | `clearForm`: limpia el formulario de usuario local con contraseña y 2FA obligatorias por defecto | improve | | | | read |
| PL-684 | public/app.js:1911 | `renderNetworkWatch`: pantalla Network Watch con pestañas Resumen y Ajustes | moved | | | | read |
| PL-685 | public/app.js:1925 | `nwApi`: llama a la API de Network Watch | moved | | | | read |
| PL-686 | public/app.js:1926 | `statusLabel`: convierte un estado en texto | moved | | | | read |
| PL-687 | public/app.js:1927 | `fmtDate`: formatea fecha | drop | | | | read |
| PL-688 | public/app.js:1928 | `esc`: atajo de escape HTML | drop | | | | read |
| PL-689 | public/app.js:1930 | `setActive`: cambia de pestaña en Network Watch | moved | | | | read |
| PL-690 | public/app.js:1939 | `renderFindingCards`: tarjetas de hallazgos de red con evidencia (último sondeo, disponibilidad 24 h) | moved | | | | read |
| PL-691 | public/app.js:1967 | `renderScopeTable`: tabla de alcance de dispositivos (120 máximo) con motivo | moved | | | | read |
| PL-692 | public/app.js:1985 | `loadScopeInto`: carga el alcance en un cuadro | moved | | | | read |
| PL-693 | public/app.js:1995 | `renderOverview`: resumen de estado de red con contadores y avisos de monitoreo no disponible | moved | | | | read |
| PL-694 | public/app.js:2034 | `renderSettingsBundle`: ajustes de Network Watch: incluir switches y firewalls, umbrales, grupo PDU/UPS, patrones y exclusiones | moved | | | | read |
| PL-695 | public/app.js:2062 | `listFromField`: convierte un campo de texto en lista | moved | | | | read |
| PL-696 | public/app.js:2068 | `render`: pinta la pestaña activa de Network Watch | moved | | | | read |
| PL-697 | public/app.js:2096 | `wireSettings`: guarda los ajustes de Network Watch (solo admin) | moved | | | | read |
| PL-698 | public/app.js:2117 | `loadScopePreview`: vista previa del alcance | moved | | | | read |
| PL-699 | public/app.js:2137 | `checklistTabIcon`: icono de subpestaña de Checklist | drop | | | | read |
| PL-700 | public/app.js:2140 | `renderChecklist`: pantalla Checklist con subvista Ejecutar y Editor (solo admin) | moved | | | | read |
| PL-701 | public/app.js:2175 | `setView`: cambia entre Ejecutar y Editor y actualiza el hash | moved | | | | read |
| PL-702 | public/app.js:2202 | `formRowTemplate`: fila editable del formulario: etiqueta, minutos, enlace, tipo de integración, obligatorio | moved | | | | read |
| PL-703 | public/app.js:2232 | `renderFormEditor`: editor del formulario con total de minutos, JSON avanzado y revisión de versión | moved | | | | read |
| PL-704 | public/app.js:2283 | `updateTotals`: suma los minutos estimados | moved | | | | read |
| PL-705 | public/app.js:2295 | `wireInputsForRow`: conecta los campos de una fila con el modelo | moved | | | | read |
| PL-706 | public/app.js:2307 | `renderRows`: redibuja filas con subir, bajar y borrar | moved | | | | read |
| PL-707 | public/app.js:2328 | `loadForm`: carga el formulario con su revisión (X-Form-Revision) para evitar pisar cambios | moved | | | | read |
| PL-708 | public/app.js:2365 | `renderFillForm`: pantalla de ejecutar el checklist: campos manuales, widget PDU/UPS, widget Network Watch, evidencias, borrador, envío | moved | | | | read |
| PL-709 | public/app.js:2370 | `__escHtml`: escape HTML local (copia 3) | drop | | | | read |
| PL-710 | public/app.js:2378 | `__escAttr`: escape de atributos | drop | | | | read |
| PL-711 | public/app.js:2379 | `__normUrl`: normaliza un enlace aceptando solo http, mailto, tel o rutas | moved | | | | read |
| PL-712 | public/app.js:2472 | `rowLabel`: etiqueta de una fila | moved | | | | read |
| PL-713 | public/app.js:2474 | `rowKey`: clave de fila que numera etiquetas repetidas | moved | | | | read |
| PL-714 | public/app.js:2480 | `readDraft`: lee el borrador del navegador (24 h) | moved | | | | read |
| PL-715 | public/app.js:2486 | `clearDraft`: borra el borrador | moved | | | | read |
| PL-716 | public/app.js:2487 | `rowNote`: lee la nota del operador de una fila | moved | | | | read |
| PL-717 | public/app.js:2493 | `saveDraft`: guarda el borrador de respuestas y notas por usuario | moved | | | | read |
| PL-718 | public/app.js:2511 | `restoredNotes`: restaura notas guardadas en los widgets | moved | | | | read |
| PL-719 | public/app.js:2538 | `pduFmtDate`: formatea fecha de PDU | moved | | | | read |
| PL-720 | public/app.js:2543 | `pduStatusClass`: clase CSS por estado de PDU | moved | | | | read |
| PL-721 | public/app.js:2548 | `pduRowClass`: clase de fila PDU según caída o gravedad | moved | | | | read |
| PL-722 | public/app.js:2556 | `_pduRow`: fila de tabla PDU: temperatura, humedad, lecturas viejas y sin conexión | moved | | | | read |
| PL-723 | public/app.js:2590 | `_upsRow`: fila de tabla UPS: carga de batería y conexión perdida | moved | | | | read |
| PL-724 | public/app.js:2621 | `_pduTable`: tabla de PDU (máximo 60) | moved | | | | read |
| PL-725 | public/app.js:2637 | `_upsTable`: tabla de UPS (máximo 60) | moved | | | | read |
| PL-726 | public/app.js:2652 | `_pill`: etiqueta de contador | moved | | | | read |
| PL-727 | public/app.js:2657 | `operatorNoteLabel`: etiqueta de la nota del operador (obligatoria si la fuente no se puede verificar) | moved | | | | read |
| PL-728 | public/app.js:2663 | `pduRenderData`: pinta el panel PDU/UPS con pastillas, pestañas Problemas, PDU, UPS, Todos y resumen para el envío | moved | | | | read |
| PL-729 | public/app.js:2787 | `initPduWidget`: arranca el widget PDU | moved | | | | read |
| PL-730 | public/app.js:2792 | `loadPduData`: carga datos PDU de LibreNMS conservando la nota | moved | | | | read |
| PL-731 | public/app.js:2811 | `wireControls`: conecta actualizar, nota y pestañas del widget PDU | moved | | | | read |
| PL-732 | public/app.js:2856 | `nwStatusText`: texto resumen de Network Watch para el checklist | moved | | | | read |
| PL-733 | public/app.js:2864 | `renderNetworkWatchData`: pinta el panel de evidencia Network Watch con alcance y nota | moved | | | | read |
| PL-734 | public/app.js:2889 | `initNetworkWatchWidget`: arranca el widget Network Watch | moved | | | | read |
| PL-735 | public/app.js:2893 | `saveCurrentNote`: guarda la nota del widget Network Watch | moved | | | | read |
| PL-736 | public/app.js:2898 | `loadNetworkWatchData`: carga la evaluación actual de Network Watch | moved | | | | read |
| PL-737 | public/app.js:2961 | `createSubmissionId`: crea un id de envío con randomUUID | moved | | | | read |
| PL-738 | public/app.js:2969 | `readPendingSubmission`: lee el envío pendiente de sessionStorage | moved | | | | read |
| PL-739 | public/app.js:2976 | `savePendingSubmission`: guarda el envío pendiente | moved | | | | read |
| PL-740 | public/app.js:2980 | `clearPendingSubmission`: borra el envío pendiente | moved | | | | read |
| PL-741 | public/app.js:2987 | `mayHaveBeenEmailed`: decide si el informe pudo haberse enviado por correo | moved | | | | read |
| PL-742 | public/app.js:2992 | `lookUpSubmission`: consulta al servidor el estado de un envío anterior sin enviar nada | moved | | | | read |
| PL-743 | public/app.js:3007 | `showRecovery`: muestra texto de recuperación | moved | | | | read |
| PL-744 | public/app.js:3011 | `recoveredText`: texto de envío recuperado y aviso si no hubo correo | moved | | | | read |
| PL-745 | public/app.js:3016 | `recoverPendingSubmission`: recupera un envío pendiente hasta 30 veces cada 2 s | moved | | | | read |
| PL-746 | public/app.js:3043 | `resumeSubmission`: antes de reenviar pregunta qué pasó con el intento anterior; nunca duplica | moved | | | | read |
| PL-747 | public/app.js:3068 | `bytesHuman`: tamaño legible | drop | | | | read |
| PL-748 | public/app.js:3076 | `escapeHtml`: escape HTML local (copia 4) | drop | | | | read |
| PL-749 | public/app.js:3085 | `fileKey`: clave de archivo nombre+tamaño+fecha | moved | | | | read |
| PL-750 | public/app.js:3087 | `renderEvidenceList`: lista de evidencias seleccionadas con quitar | moved | | | | read |
| PL-751 | public/app.js:3117 | `addFiles`: añade archivos sin repetir | moved | | | | read |
| PL-752 | public/app.js:3138 | `uploadEvidenceChunked`: sube una evidencia en trozos de 750 KB con init, chunk y complete | moved | | | | read |
| PL-753 | public/app.js:3191 | `uploadAllEvidence`: sube todas las evidencias con barra de progreso | moved | | | | read |
| PL-754 | public/app.js:3387 | `renderHistory`: pantalla de historial con filtros de fecha y tipo, página y descargas PDF y ZIP | moved | | | | read |
| PL-755 | public/app.js:3435 | `hasActiveFilters`: dice si hay filtros activos | moved | | | | read |
| PL-756 | public/app.js:3439 | `historyTypeKey`: deduce el tipo de un registro (checklist o IDF) por varias pistas | moved | | | | read |
| PL-757 | public/app.js:3455 | `historyTypeLabel`: etiqueta del tipo de registro | moved | | | | read |
| PL-758 | public/app.js:3462 | `historyFilterQuery`: arma la consulta con filtros y página | moved | | | | read |
| PL-759 | public/app.js:3473 | `renderItems`: pinta filas del historial con enlaces PDF y ZIP | moved | | | | read |
| PL-760 | public/app.js:3500 | `updateInfo`: pinta Página X de Y | moved | | | | read |
| PL-761 | public/app.js:3506 | `slicePage`: corta una página en el cliente | moved | | | | read |
| PL-762 | public/app.js:3511 | `tryServerPage`: pide una página al servidor y detecta si pagina | moved | | | | read |
| PL-763 | public/app.js:3523 | `load`: carga el historial con respaldo en memoria si el servidor no pagina | moved | | | | read |
| PL-764 | public/app.js:3557 | `showPage`: muestra una página local | moved | | | | read |
| PL-765 | public/app.js:3605 | `ensureTableWrap`: envuelve tablas anchas con scroll | improve | | | | read |
| PL-766 | public/app.js:3619 | `initialize`: arranque: tema, configuración, modo, usuario, redirige a login, inactividad, pestañas, hash | improve | | | | read |
| PL-767 | public/csrf.js:13 | `isPublicAuthMutator`: dice si la URL es el inicio de sesión local, que no lleva token CSRF | platform | | | | read |
| PL-768 | public/csrf.js:23 | `init`: pide el primer token CSRF y lo guarda | platform | | | | read |
| PL-769 | public/csrf.js:29 | `getToken`: obtiene el token CSRF y comparte la petición en curso | platform | | | | read |
| PL-770 | public/csrf.js:49 | `safeFetch`: fetch que añade X-CSRF-Token a mutaciones y reintenta una vez con 403 | platform | | | | read |
| PL-771 | public/csrf.js:75 | `getJSON`: GET que devuelve JSON o texto | platform | | | | read |
| PL-772 | public/csrf.js:82 | `postJSON`: POST de JSON | platform | | | | read |
| PL-773 | public/csrf.js:90 | `postForm`: POST de formulario sin Content-Type manual | platform | | | | read |
| PL-774 | public/csrf.js:95 | `jsonOrThrow`: lee la respuesta y lanza error con código, detalles y estado (copia 2 de la misma función) | platform | | | | read |
| PL-775 | public/login.js:1 | `$`: atajo querySelector (copia) | drop | | | | read |
| PL-776 | public/login.js:2 | `msg`: muestra mensaje con color por tipo | improve | | | | read |
| PL-777 | public/login.js:14 | `loadBrandAndMode`: pide nombre del proyecto y modo (local o AD) y los pinta | platform | | | | read |
| PL-778 | public/login.js:34 | `doLogin`: envía usuario, contraseña y código TOTP; manda a setup si hay onboarding, pide 2FA si falta, y reinicia el contador de inactividad | platform | | | | read |
| PL-779 | public/login.js:40 | `submit`: acción de envío con botón ocupado | improve | | | | read |
| PL-780 | public/2fa.js:1 | `$`: atajo querySelector (copia) | drop | | | | read |
| PL-781 | public/2fa.js:2 | `msg`: muestra mensaje con color por tipo (copia) | improve | | | | read |
| PL-782 | public/2fa.js:8 | `fetchSetup`: genera el QR de 2FA pidiendo contraseña y código actual | platform | | | | read |
| PL-783 | public/2fa.js:18 | `enable2FA`: activa 2FA con el código de la app | platform | | | | read |
| PL-784 | public/2fa.js:26 | `disable2FA`: desactiva 2FA con contraseña y código actual | platform | | | | read |
| PL-785 | public/2fa.js:38 | `run`: ejecuta una acción con botón ocupado y error visible | improve | | | | read |
| PL-786 | public/2fa.js:39 | `task`: tarea que captura el error de la acción | drop | | | | read |
| PL-787 | public/setup.js:1 | `$`: atajo querySelector (copia) | drop | | | | read |
| PL-788 | public/setup.js:2 | `show`: muestra u oculta una tarjeta y la hace inerte | improve | | | | read |
| PL-789 | public/setup.js:3 | `setStep`: marca el paso actual y la barra de progreso del asistente de primer inicio | improve | | | | read |
| PL-790 | public/setup.js:13 | `msg`: muestra mensaje con color (copia) | improve | | | | read |
| PL-791 | public/setup.js:19 | `render`: decide el paso: 2FA, contraseña o terminar | platform | | | | read |
| PL-792 | public/setup.js:27 | `state`: lee el estado de onboarding; si no hay manda a la página principal | platform | | | | read |
| PL-793 | public/setup.js:44 | `fetchQR`: genera el QR de 2FA del primer inicio | platform | | | | read |
| PL-794 | public/setup.js:52 | `enable2FA`: activa 2FA en el primer inicio | platform | | | | read |
| PL-795 | public/setup.js:61 | `changePwd`: cambia la contraseña inicial y exige que coincidan | platform | | | | read |
| PL-796 | public/setup.js:71 | `finish`: cierra el onboarding y reinicia la inactividad | platform | | | | read |
| PL-797 | public/setup.js:93 | `handle`: conecta un botón con su mensaje y botón ocupado | improve | | | | read |
| PL-798 | public/setup.js:96 | `run`: ejecuta la acción con captura de error | drop | | | | read |
| PL-799 | public/mobile.js:3 | `throttle`: limita la frecuencia de una función | improve | | | | read |
| PL-800 | public/mobile.js:5 | `enhanceTables`: pone el encabezado en cada celda para mostrar tablas apiladas en móvil (720 px) | improve | | | | read |
| PL-801 | public/mobile.js:23 | `tabsScrollHint`: indica si la barra de pestañas se puede desplazar | improve | | | | read |
| PL-802 | public/mobile.js:26 | `update`: actualiza esos indicadores | improve | | | | read |
| PL-803 | public/mobile.js:37 | `watchNewTables`: vigila tablas nuevas con un observador del DOM | improve | | | | read |
| PL-804 | public/ux-icons.js:108 | `injectSprite`: inserta el sprite de iconos en la página | improve | | | | read |
| PL-805 | public/ux-icons.js:117 | `createIcon`: crea un icono SVG desde el sprite | improve | | | | read |
| PL-806 | public/ux-icons.js:128 | `getOverride`: lee un icono forzado con data-ic | improve | | | | read |
| PL-807 | public/ux-icons.js:133 | `applyRule`: pone el icono a un botón o pestaña | improve | | | | read |
| PL-808 | public/ux-icons.js:142 | `isKB`: detecta la pestaña de Knowledge Base por texto | drop | | | | read |
| PL-809 | public/ux-icons.js:176 | `decorateTabs`: pone iconos a pestañas por palabras del texto, incluyendo ping y heartbeat | drop | | | | read |
| PL-810 | public/ux-icons.js:191 | `decorateButtons`: pone iconos a botones por palabras en español e inglés | drop | | | | read |
| PL-811 | public/ux-icons.js:205 | `decorateSearch`: pone icono al buscador de KB | drop | | | | read |
| PL-812 | public/shared/js/api-client.js:4 | `readableError`: extrae un mensaje legible de un error | platform | | | | read |
| PL-813 | public/shared/js/api-client.js:10 | `parseResponse`: lee la respuesta y lanza error con estado y contenido | platform | | | | read |
| PL-814 | public/shared/js/api-client.js:25 | `request`: petición con CSRF si el ayudante existe | platform | | | | read |
| PL-815 | public/shared/js/api-client.js:35 | `getJSON`: GET de JSON | platform | | | | read |
| PL-816 | public/shared/js/api-client.js:39 | `postJSON`: POST de JSON | platform | | | | read |
| PL-817 | public/shared/js/busy-manager.js:5 | `setBusy`: pone o quita un botón en modo ocupado con etiqueta y aria-busy | platform | | | | read |
| PL-818 | public/shared/js/busy-manager.js:25 | `withButton`: ejecuta una acción con el botón bloqueado y evita doble clic | platform | | | | read |
| PL-819 | public/shared/js/error-manager.js:4 | `message`: devuelve el mensaje de un error | platform | | | | read |
| PL-820 | public/shared/js/error-manager.js:10 | `report`: muestra el error en un aviso y lo registra en consola | platform | | | | read |
| PL-821 | public/shared/js/session-idle.js:8 | `read`: lee un valor de actividad del almacenamiento del navegador | platform | | | | read |
| PL-822 | public/shared/js/session-idle.js:11 | `write`: guarda un valor de actividad | platform | | | | read |
| PL-823 | public/shared/js/session-idle.js:17 | `restart`: reinicia el contador de inactividad al iniciar sesión | platform | | | | read |
| PL-824 | public/shared/js/session-idle.js:19 | `clear`: limpia el registro de actividad | platform | | | | read |
| PL-825 | public/shared/js/session-idle.js:24 | `mark`: marca actividad; ignora entradas posteriores al límite, como despertar el equipo | platform | | | | read |
| PL-826 | public/shared/js/session-idle.js:33 | `createMonitor`: monitor de inactividad con aviso previo y expiración | platform | | | | read |
| PL-827 | public/shared/js/session-idle.js:39 | `check`: revisa si hay que avisar o expirar | platform | | | | read |
| PL-828 | public/shared/js/session-idle.js:52 | `signOut`: cierra sesión y confirma con el servidor que nadie está conectado | platform | | | | read |
| PL-829 | public/shared/js/shell.js:33 | `moduleEnabled`: dice si un módulo está activo en la configuración pública | platform | | | | read |
| PL-830 | public/shared/js/shell.js:38 | `createLink`: crea un enlace de navegación global | improve | | | | read |
| PL-831 | public/shared/js/shell.js:47 | `moduleTabIcon`: icono de pestaña de módulo | drop | | | | read |
| PL-832 | public/shared/js/shell.js:51 | `ensureGlobalShell`: pone la barra global (marca Checklist Pro, lista fija de 4 módulos) en las páginas de módulo fuera de un iframe | improve | | | | read |
| PL-833 | public/shared/js/shell.js:84 | `ensureMainContainer`: marca el contenedor principal | drop | | | | read |
| PL-834 | public/shared/js/shell.js:91 | `normalizeLegacyModuleTabs`: unifica las clases de subpestañas antiguas | drop | | | | read |
| PL-835 | public/shared/js/shell.js:108 | `ensureSubtitle`: añade el subtítulo de página | improve | | | | read |
| PL-836 | public/shared/js/shell.js:119 | `ensureInspectIdfTabs`: pone las pestañas de Inspect IDF por código | moved | | | | read |
| PL-837 | public/shared/js/shell.js:152 | `bootShell`: arranca la barra global y quita la navegación antigua | drop | | | | read |
| PL-838 | public/shared/js/toast-manager.js:4 | `container`: crea el contenedor de avisos | platform | | | | read |
| PL-839 | public/shared/js/toast-manager.js:20 | `show`: muestra un aviso de 4,5 s (error o info) con estilos en línea; usa unref en el navegador, que no existe | improve | | | | read |
| PL-840 | public/system-dashboard/dashboard.js:27 | `text`: muestra unknown si el valor está vacío | drop | | | | read |
| PL-841 | public/system-dashboard/dashboard.js:31 | `formatBytes`: convierte bytes a MB | drop | | | | read |
| PL-842 | public/system-dashboard/dashboard.js:36 | `formatUptime`: convierte segundos a horas y minutos | drop | | | | read |
| PL-843 | public/system-dashboard/dashboard.js:43 | `setList`: pinta una lista o No recent entries | improve | | | | read |
| PL-844 | public/system-dashboard/dashboard.js:60 | `block`: bloque de título y detalle | improve | | | | read |
| PL-845 | public/system-dashboard/dashboard.js:73 | `ackAlert`: reconoce una alerta | keep | | | | read |
| PL-846 | public/system-dashboard/dashboard.js:78 | `resolveAlert`: resuelve una alerta | keep | | | | read |
| PL-847 | public/system-dashboard/dashboard.js:83 | `renderAlert`: pinta una alerta con severidad, conteo y botones Acknowledge y Resolve | keep | | | | read |
| PL-848 | public/system-dashboard/dashboard.js:102 | `showError`: muestra el error en aviso y barra de estado | improve | | | | read |
| PL-849 | public/system-dashboard/dashboard.js:109 | `load`: recarga el panorama con botón ocupado | keep | | | | read |
| PL-850 | public/system-dashboard/dashboard.js:110 | `run`: ejecuta la carga | drop | | | | read |
| PL-851 | public/system-dashboard/dashboard.js:124 | `renderOverview`: pinta el panorama: estado, tiempo en marcha, memoria, alertas, módulos, errores, auditoría, peticiones lentas, riesgo de dependencias, operaciones, CSRF, SMTP y plan SQLite | improve | | | | read |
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
| PL-889 | core/adDirectoryProvider.js:13 | `AD_SECURITY`: lista fija ldaps, starttls, none; none envía contraseñas en claro y solo queda para conexiones antiguas o elegidas a propósito | improve | | | | read |
| PL-890 | core/adSecondFactor.js:9 | `tabla ad_second_factor`: usuario, secreto y fecha; separada de las cuentas locales para que un acceso por directorio nunca cree ni cambie un alta | improve | | | | read |
| PL-891 | core/alertEngine.js:7 | `alertas en memoria`: un mapa por clave; se pierden al reiniciar salvo lo que recarga el almacén; nada impide duplicados entre procesos | improve | | | | read |
| PL-892 | core/alertStore.js:7 | `almacén en archivo`: logs/alerts.jsonl, un archivo de texto con una línea por cambio, sin límite de crecimiento salvo la compactación por retención | improve | | | | read |
| PL-893 | core/appBackup.js:4 | `sesiones fuera de la copia`: no se archivan para que una restauración no vuelva a conectar a nadie | keep | | | | read |
| PL-894 | core/appBackup.js:180 | `descompresión de la copia`: extrae el zip sin límite de tamaño ni comprobación de rutas dentro del archivo (un zip manipulado puede escribir fuera de la carpeta temporal) | improve | | | | read |
| PL-895 | core/appBackup.js:32 | `secretos y .env`: la copia no incluye SESSION_SECRET (V7 cifra secretos con una clave derivada de él): sin él los secretos guardados no se pueden leer tras reconstruir | improve | | | | read |
| PL-896 | core/auditLog.js:9 | `almacén de auditoría`: archivo logs/audit.jsonl, sin firma ni encadenado de eventos; se poda por retención | improve | | | | read |
| PL-897 | core/auth.js:1 | `modelo de roles de V7`: el rol es un grupo de texto (admin, fill, viewer) guardado en el usuario; no hay permisos por acción ni por módulo | improve | | | | read |
| PL-898 | core/authThrottle.js:10 | `límites`: 5 fallos por cliente y cuenta en 5 min, 20 por cuenta en 15 min, 30 por cliente en 15 min; guardados en la base para que un reinicio no los borre | improve | | | | read |
| PL-899 | core/csrfStrategy.js:33 | `riesgos anotados`: el login está exento a propósito; el alta inicial y los endpoints de módulos dependen de la sesión; el frontend espera reintentar tras un 403 | keep | | | | read |
| PL-900 | core/dbStrategy.js:5 | `inventario de bases`: tabla fija de las 5 bases SQLite de V7 con ruta, migraciones, uso de transacciones y riesgo (documentación mostrada al admin) | drop | | | | read |
| PL-901 | core/eventBus.js:5 | `bus en memoria`: los eventos solo existen dentro del proceso; no hay cola ni reintento ni entrega entre procesos (el worker de V8 los necesita) | improve | | | | read |
| PL-902 | core/mailProvider.js:1 | `proveedor de correo del núcleo`: lo usan admin (prueba y envío de prueba), las notificaciones de TI y Printer PIN; cada módulo tiene además su propia capa de envío (siete en V8-auditoría) | platform | | | | read |
| PL-903 | core/metrics.js:9 | `métricas en memoria`: se pierden al reiniciar; solo el historial por minuto queda en archivo; no hay métricas por organización | improve | | | | read |
| PL-904 | core/moduleFlags.js:10 | `catálogo de módulos de V7`: inspect-idf, it-service-notifications, printer-hp-pin-code, create-user-hybrid, inventory-master, kb, network-watch y checklist, cada uno con nombre, descripción, variable de entorno (todos activos por defecto), rutas base y rutas públicas (estado público de notificaciones); checklist abarca cuatro montajes (form, evidence, submission, librenms) | improve | | | | read |
| PL-905 | core/moduleFlags.js:5 | `núcleo fuera del catálogo`: auth, sesión y admin no son módulos conmutables, para que ninguna bandera los apague por error | keep | | | | read |
| PL-906 | core/moduleSettings.js:8 | `límite de apagado en vivo`: solo se puede apagar un módulo ya cargado; encender uno no cargado exige reinicio, y el panel lo dice con honestidad | improve | | | | read |
| PL-907 | core/operationsSchedule.js:1 | `copias y avisos apagados por defecto`: el administrador los enciende; el reloj es el del servidor y los avisos usan el SMTP global | keep | | | | read |
| PL-908 | core/rateLimits.js:8 | `políticas`: global 300/min, login 10 por 5 min, admin 180/min, subidas 60/min, descargas 60/min, estado público 120/min, módulo por defecto 1200/min, Inspect IDF y Notificaciones 4000/min, Printer PIN 1200/min, Create User 900/min | improve | | | | read |
| PL-909 | core/retentionManager.js:8 | `retención por defecto`: auditoría 365 días, métricas 30, alertas 180, rotación a 25 MB, cada 60 min; configurable solo por variables de entorno | improve | | | | read |
| PL-910 | core/sessionStore.js:203 | `sin revocación por usuario`: no hay forma de cerrar todas las sesiones de un usuario o de una organización; solo la guarda de usuario las invalida cuando las vuelve a leer | improve | | | | read |
| PL-911 | core/trustProxy.js:5 | `confianza por defecto`: solo el propio equipo (loopback) puede poner X-Forwarded-For | keep | | | | read |
| PL-912 | core/updateCenter/installer.js:1 | `diseño de V7 para instalar`: el proceso Node nunca reemplaza sus propios archivos; entrega a un script externo de PowerShell que para el servicio, respalda, reemplaza, arranca, prueba y revierte (V8 despliega un artefacto firmado, ver fase 2 del plan) | platform | | | | read |
| PL-913 | core/updateCenter/safety.js:37 | `daemon` en la lista negra: un incidente real borró la carpeta del servicio de Windows al desplegar con /MIR; el artefacto jamás debe incluir carpetas del anfitrión | keep | | | | read |
| PL-914 | core/updateCenter/scheduledTaskLauncher.js:1 | `principio`: el actualizador debe sobrevivir a que se pare el servicio que lo lanzó; en V8 el proceso de actualización es externo y firmado, no una tarea programada como SYSTEM armada desde Node (el servicio sigue corriendo como SYSTEM, tarea abierta aparte) | platform | | | | read |
| PL-915 | core/updateCenter/signature.js:1 | `firma opcional en V7`: sin clave pública solo se comprueba el checksum; V8 debe exigir firma siempre | improve | | | | read |
| PL-916 | core/updateCenter/store.js:17 | `datos del Update Center`: ajustes, historial (200), manifiestos preparados y logs viven en archivos JSON propios (no en la base); en V8 van a la base de datos y a la tabla de auditoría | improve | | | | read |
| PL-917 | core/updateCenter/store.js:39 | `hosts permitidos por defecto`: dominios de GitHub (api, github, objetos, release-assets, codeload, raw); cualquier otro lo añade el dueño del servidor en el .env | platform | | | | read |
| PL-918 | routes/auth.js:171 | `POST /local/login`: valida usuario y contraseña con límite de intentos por IP y usuario; el usuario `admin` siempre entra local, el resto va a AD si está activo; si hay 2FA pide el código (sesión pendiente); si debe cambiar contraseña o inscribir 2FA entra en onboarding forzado; si no, regenera la sesión y registra el acceso | improve | | | | read |
| PL-919 | routes/auth.js:297 | `POST /onboarding/change-password`: durante el onboarding cambia la contraseña local (mínimo 8, fuerte, hash bcrypt de 10 rondas); una contraseña AD no se cambia aquí | improve | | | | read |
| PL-920 | routes/auth.js:509 | `PUT /local/users/:username`: el administrador cambia nombre visible y correo de un usuario local y se audita | moved | | | | read |
| PL-921 | routes/auth.js:21 | `mensajes sin traducir`: mezcla español e inglés en errores de AD y de login; en V8 todo va por i18n | improve | | | | read |
| PL-922 | routes/auth.js:253 | `sin bloqueo de cuenta propio`: la protección es solo el límite por IP, par y cuenta (core/authThrottle); no hay aviso al usuario ni bloqueo persistente | improve | | | | read |
| PL-923 | routes/adminUpdates.js:1 | `permiso especial`: todas las rutas exigen `requireSuperAdmin` (lista de usuarios en SUPERADMIN_USERS) además de ser admin; en V8 sería un permiso `platform.update` de la organización de la plataforma | improve | | | | read |
| PL-924 | routes/admin.js:224 | `rutas /api/admin`: toda la sección se protege con requireRole('admin') en el montaje y de nuevo por ruta; no hay permisos finos por acción (cambiar usuarios, copias y SMTP exige lo mismo) | improve | | | | read |
| PL-925 | routes/admin.js:16 | `secretos en config.json`: contraseña SMTP, de bind AD y token de LibreNMS van cifrados con una clave derivada de SESSION_SECRET (hallazgo de auditoría) | improve | | | | read |
| PL-926 | routes/admin.js:44 | `configuración global única`: SMTP, logo, AD y LibreNMS son de toda la instalación; V8 las separa por organización | improve | | | | read |
| PL-927 | utils/logger.js:1 | `registros en archivos`: app.log, auth.log y error.log escritos de forma síncrona en el proceso; sin organización ni nivel configurable en tiempo de ejecución | improve | | | | read |
| PL-928 | utils/db.js:13 | `base principal`: data/app.sqlite3 con WAL, synchronous NORMAL y checkpoint pasivo cada 5 min | drop | | | | read |
| PL-929 | utils/db.js:28 | `kv_json`: tabla clave y valor JSON donde viven configuración, usuarios, KB, IPs e historial como blobs completos | drop | | | | read |
| PL-930 | utils/db.js:42 | `ping_samples`: historial de solo lectura de Ping Manager, ya sin escritor; se importa solo si el dueño lo pide | drop | | | | read |
| PL-931 | utils/dataUtil.js:1 | `persistencia por blobs`: usuarios, KB e historial se leen y reescriben enteros; V8 usa tablas con transacciones por fila | improve | | | | read |
| PL-932 | utils/validators.js:34 | `validateFormStructure`: el formulario del checklist debe ser un arreglo de filas con etiqueta, estimado entero, enlace, requerido y tipo de entrada permitido (manual, librenms_pdu_environment, librenms_network_watch) | moved | | | | read |
| PL-933 | utils/validators.js:46 | `validateSubmission`: el envío del checklist trae `fields` como texto JSON, un arreglo de objetos con etiqueta | moved | | | | read |
| PL-934 | utils/auth.js:1 | `grupos = roles`: en V7 un usuario tiene una lista de 'grupos' que en realidad son 3 roles fijos (admin, fill, viewer); ADR 0018 los reemplaza por grupos reales con permisos | improve | | | | read |
| PL-935 | utils/mailUtil.js:1 | `tres capas de correo`: mailUtil, core/mailProvider y core/smtp hacen casi lo mismo con valores distintos (tiempos 15/10 s, autofirmados); cada módulo agrega la suya; V8 tiene un solo paquete `mailer` | improve | | | | read |
| PL-936 | utils/emailAttachmentPolicy.js:1 | `dos políticas de adjuntos`: este archivo y utils/attachmentPolicy.js calculan el tamaño de formas distintas (24 MB o 25 MB, sobrecarga 1,37 con o sin 256 KB fijos); V8 tiene una sola | improve | | | | read |
| PL-937 | server/secure-uploads.js:14 | `subidas sin organización`: cualquier usuario con sesión puede leer cualquier archivo por nombre; en V8 el archivo pertenece a una organización y exige el permiso de su módulo | improve | | | | read |
| PL-938 | scripts/test-sandbox.js:1 | `causa de este archivo`: probar V7 podía borrar datos reales de la instalación (T8, T10-T12); V8 usa Postgres embebido y datos sintéticos desde el inicio | keep | | | | read |
| PL-939 | scripts/updater/run-update.ps1:1 | `actualizador externo`: script de PowerShell que corre fuera de Node: valida la versión descargada, instala dependencias, para el servicio, copia los datos, reemplaza el código, arranca, comprueba y revierte solo si falla; escribe el resultado final (success, failed o rolled_back) en el historial | platform | | | | read |
| PL-940 | scripts/updater/run-update.ps1:83 | `listas de datos operativos`: carpetas (data, uploads, logs, storage, backups, audit-backups, releases, current, update-cache, daemon), carpeta anidada inspect-idf\uploads, bases de módulos y patrones de archivos de base de datos que nunca se despliegan ni se borran | platform | | | | read |
| PL-941 | scripts/updater/run-update.ps1:110 | `Write-Log`: escribe cada línea con hora en el log de la actualización y en pantalla | platform | | | | read |
| PL-942 | scripts/updater/run-update.ps1:117 | `Update-HistoryEntry`: actualiza la entrada del historial JSON con estado, duración, reversión disponible y error | platform | | | | read |
| PL-943 | scripts/updater/run-update.ps1:139 | `Resolve-RequiredPath` y `Assert-UnderUpdateRoot`: resuelven una ruta y se niegan a tocar algo fuera de la raíz de actualización | platform | | | | read |
| PL-944 | scripts/updater/run-update.ps1:153 | `Invoke-ServiceAction`: para o arranca el servicio con nssm, pm2, el servicio de Windows (envoltorio daemon\checklistapp.exe) o comandos personalizados, y espera 5 s | platform | | | | read |
| PL-945 | scripts/updater/run-update.ps1:185 | `Get-AppUrl` y `Get-AppVersion`: dirección de la aplicación y versión leída del package.json de una carpeta | platform | | | | read |
| PL-946 | scripts/updater/run-update.ps1:204 | `Test-ReadinessRequired`: si la aplicación ya respondía 503 antes de actualizar, solo exige que esté viva y con la versión nueva (un módulo roto ajeno no debe revertir la corrección) | platform | | | | read |
| PL-947 | scripts/updater/run-update.ps1:217 | `Test-Smoke`: hasta 20 intentos cada 3 s: la dirección de salud responde y /api/config/public sirve la versión esperada | platform | | | | read |
| PL-948 | scripts/updater/run-update.ps1:238 | `Get-ServiceDaemonDir` y `Assert-ServiceWrapperPresent`: comprueban que sigan existiendo checklistapp.exe y .xml del servicio tras desplegar (un despliegue plano borró esa carpeta en un incidente real) | platform | | | | read |
| PL-949 | scripts/updater/run-update.ps1:289 | `Get-CurrentTarget` y `Set-CurrentTarget`: la carpeta current es una junction a releases\versión, verificada; si no es transitable se copia como carpeta real | platform | | | | read |
| PL-950 | scripts/updater/run-update.ps1:347 | `Get-OperationalDataExclusionDirs`: exclusiones de robocopy por ruta completa (nunca por nombre suelto, que rompía paquetes con carpetas storage o data) | platform | | | | read |
| PL-951 | scripts/updater/run-update.ps1:361 | `Invoke-Robocopy`: copia con códigos de salida menores a 8 y una segunda pasada solo de lista para comprobar que todo llegó | platform | | | | read |
| PL-952 | scripts/updater/run-update.ps1:372 | `Copy-ApplicationTree`: copia node_modules sin exclusiones y el resto sin datos operativos, para que una copia restaurada funcione sin reinstalar | platform | | | | read |
| PL-953 | scripts/updater/run-update.ps1:391 | `New-BackupPath` y `Backup-CurrentRelease` y `Backup-FlatRoot`: copia del código actual en backups\<fecha>_<versión> | platform | | | | read |
| PL-954 | scripts/updater/run-update.ps1:414 | `Assert-RuntimeDependenciesPresent`: exige node-windows y multer en la carpeta destino | platform | | | | read |
| PL-955 | scripts/updater/run-update.ps1:435 | `Invoke-NpmCiOmitDev`: npm ci --omit=dev en la versión nueva mientras el servicio sigue arriba; solo manda el código de salida (los avisos en stderr no fallan) | platform | | | | read |
| PL-956 | scripts/updater/run-update.ps1:458 | `Copy-FlatReleaseToRoot` y `Restore-FlatBackupToRoot`: despliegue plano con /MIR sobre la raíz y restauración sin tocar los datos | platform | | | | read |
| PL-957 | scripts/updater/run-update.ps1:474 | `Save-DataSnapshot`: copia verificada de las bases y ajustes (backup-data.js) antes de reemplazar nada; sin ella no se reemplaza | platform | | | | read |
| PL-958 | scripts/updater/run-update.ps1:491 | `Restore-PreviousFlatRelease`: detiene, restaura la copia, comprueba dependencias, arranca y verifica; marca rolled_back o failed | platform | | | | read |
| PL-959 | scripts/updater/run-update.ps1:510 | `Sync-PersistentDataBack` y `Copy-ModuleData`: devuelven o llevan datos de módulos (bases SQLite y carpeta de fotos de Inspect IDF) entre versiones con comprobación de tamaño | platform | | | | read |
| PL-960 | scripts/updater/run-update.ps1:557 | `Remove-Folder` y `Remove-OldCopies`: borran copias, descargas y paquetes viejos conservando las últimas 5 (solo tras éxito, sin fallar la actualización) | platform | | | | read |
| PL-961 | scripts/updater/run-update.ps1:599 | `Select-RollbackBackup`: elige la copia más reciente con una versión distinta de la que corre | platform | | | | read |
| PL-962 | scripts/updater/run-update.ps1:612 | `Ensure-PersistentDataLinks`: enlaza data, uploads y logs persistentes dentro de la versión que pasa a ser current y copia el .env | platform | | | | read |
| PL-963 | scripts/updater/run-update.ps1:663 | `Assert-NoOperationalDataInRelease`: rechaza una versión que traiga datos operativos (ignora node_modules) | platform | | | | read |
| PL-964 | scripts/updater/run-update.ps1:706 | `Get-ServiceRecoveryDiagnostics`: junta estado del servicio, eventos del Service Control Manager, procesos node y registros del envoltorio para diagnosticar un fallo de recuperación | platform | | | | read |
| PL-965 | scripts/updater/run-update.ps1:783 | `flujo principal`: valida, instala dependencias, para el servicio, guarda copia de datos, respalda código, despliega, arranca y comprueba; si falla después de parar, restaura y arranca; si falla antes de parar, deja el servicio como estaba; siempre escribe el estado final en el historial | platform | | | | read |
| PL-966 | tools/migrate-to-sqlite.mjs:34 | `migración a SQLite`: reescribe los 8 JSON de data (config, usuarios, KB, IP, heartbeat, historial) para llevarlos a la tabla kv_json; no hace falta en V8 (el importador lee la base de V7) | drop | | | | read |
| PL-967 | tools/normalize-from-kv.mjs:1 | `herramienta desactivada`: apunta a rutas dal/* que ya no existen y falla a propósito; código muerto | drop | | | | read |
| PL-968 | public/app.js:109 | `ensureCSRFHelper`: si csrf.js no cargó, deja pasar GET y bloquea mutaciones | platform | | | | read |
| PL-969 | public/app.js:1569 | botón Reiniciar servicio con confirmación y recarga a los 15 s | keep | | | | read |
| PL-970 | public/app.js:1649 | botón Crear copia | keep | | | | read |
| PL-971 | public/app.js:1714 | Zona de peligro: archiva y borra historial por tipo escribiendo CLEAR, solo admin | improve | | | | read |
| PL-972 | public/app.js:1820 | clics de la tabla de usuarios locales: crear, editar, borrar con DELETE, restablecer 2FA, nombre y correo por otra ruta | improve | | | | read |
| PL-973 | public/app.js:2214 | ADMIN_SECTIONS: seis secciones fijas del administrador | improve | | | | read |
| PL-974 | public/app.js:2214 | `APP_CFG.modules` y `MODULE_TABS`: lista fija de 8 módulos escrita en el código | improve | | | | read |
| PL-975 | public/app.js:3214 | envío del checklist: recoge respuestas, valida vacío, obligatorio sin fuente, confirma filas en blanco, sube evidencias, envía con Idempotency-Key y maneja 202, 413 y límites de adjuntos | moved | | | | read |
| PL-976 | public/app.js:3681 | arranque al cargar la página: inicia CSRF y luego initialize; si falla muestra Network Watch o Checklist | improve | | | | read |
| PL-977 | public/app.js:3693 | capa de ocupado: pantalla Guardando checklist durante POST /api/submission por parche global de fetch | moved | | | | read |
| PL-978 | public/app.js:3654 | enlaces antiguos #ping, #fill, #editor y #checklist:editor se redirigen a la pestaña nueva | drop | | | | read |
| PL-979 | public/login.js:8 | `cleanUrl`: quita la cadena de consulta de login.html para no dejar datos en la URL | keep | | | | read |
| PL-980 | public/login.js:87 | arranque de login: aplica tema, engancha el envío antes de cargar para que un clic rápido no envíe el formulario nativo | keep | | | | read |
| PL-981 | public/setup.js:89 | arranque del asistente: aplica el tema y conecta los cuatro botones | keep | | | | read |
| PL-982 | public/ux-icons.js:4 | `SPRITE`: 17 iconos SVG dentro del código; el otro sprite icons.svg lo duplica | improve | | | | read |
| PL-983 | public/ux-icons.js:150 | reglas ICON_TABS e ICON_BTNS que adivinan el icono por el texto del botón; falla al traducir la interfaz | drop | | | | read |
| PL-984 | public/shared/js/session-idle.js:62 | escucha ratón, teclado, scroll y toque en todas las páginas y marcos para medir la inactividad del navegador entero | platform | | | | read |
| PL-985 | public/shared/js/shell.js:162 | pide la configuración pública y luego arranca la barra global; las páginas de módulo la leen aparte | improve | | | | read |
| PL-986 | public/index.html:27 | `barra de pestañas`: 10 pestañas fijas con roles escritos en el HTML (data-roles admin, fill, viewer); lista de módulos y permisos no sale de un registro | improve | | | | read |
| PL-987 | public/index.html:12 | `carga de scripts`: versiones por parámetro ?v= a mano; DOMPurify sin versión se queda guardado 7 días | improve | | | | read |
| PL-988 | public/index.html:15 | `encabezado`: logo, nombre, quién soy, salir y tema; todo con textos en inglés fijos | improve | | | | read |
| PL-989 | public/index.html:45 | `pie`: versión de la aplicación | keep | | | | read |
| PL-990 | public/login.html:21 | `formulario de login`: usuario, contraseña, código 2FA oculto hasta que se pide, mensaje de estado | improve | | | | read |
| PL-991 | public/2fa.html:22 | `pantalla de 2FA`: pide contraseña (y código actual al reemplazar), muestra QR y secreto, activa; otro bloque desactiva con contraseña y código | improve | | | | read |
| PL-992 | public/setup.html:24 | `asistente de primer inicio`: pasos 2FA, cambio de contraseña (12 o más caracteres con mayúscula, minúscula, número y símbolo) y terminar | keep | | | | read |
| PL-993 | public/system-dashboard/index.html:10 | `panel operativo`: estado, tiempo en marcha, memoria, alertas, módulos, errores, auditoría, peticiones lentas, riesgo, operaciones y preparación heredada (8 paneles) | improve | | | | read |
