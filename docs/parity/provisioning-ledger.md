# Function ledger: CU

Process: docs/process/PORTING.md. Verify with `node tools/ledger.mjs check <this file>`.

## Files

| File | Lines | Read ranges | State |
|---|---|---|---|
| create-user-hybrid/backend/README.md | 113 | | unread |
| create-user-hybrid/backend/db.js | 152 | | unread |
| create-user-hybrid/backend/middleware/stepUp.js | 182 | | unread |
| create-user-hybrid/backend/migrations/001_init.sql | 87 | | unread |
| create-user-hybrid/backend/module.js | 236 | | unread |
| create-user-hybrid/backend/routes/ad.js | 15 | | unread |
| create-user-hybrid/backend/routes/audit.js | 32 | | unread |
| create-user-hybrid/backend/routes/auth.js | 112 | | unread |
| create-user-hybrid/backend/routes/cloud.js | 53 | | unread |
| create-user-hybrid/backend/routes/health.js | 61 | | unread |
| create-user-hybrid/backend/routes/membership-review.js | 285 | | unread |
| create-user-hybrid/backend/routes/membership-writes.js | 211 | | unread |
| create-user-hybrid/backend/routes/pending-cloud.js | 33 | | unread |
| create-user-hybrid/backend/routes/stepup.js | 195 | | unread |
| create-user-hybrid/backend/routes/users.js | 184 | | unread |
| create-user-hybrid/backend/scripts/add-ad-group-membership.ps1 | 33 | | unread |
| create-user-hybrid/backend/scripts/apply-cloud-item.ps1 | 323 | | unread |
| create-user-hybrid/backend/scripts/create-ad-user.ps1 | 74 | | unread |
| create-user-hybrid/backend/scripts/get-ad-group-protection.ps1 | 19 | | unread |
| create-user-hybrid/backend/scripts/get-ad-membership-state.ps1 | 52 | | unread |
| create-user-hybrid/backend/scripts/get-ad-ous.ps1 | 11 | | unread |
| create-user-hybrid/backend/scripts/get-ad-user.ps1 | 169 | | unread |
| create-user-hybrid/backend/scripts/get-ad-users.ps1 | 40 | | unread |
| create-user-hybrid/backend/scripts/get-membership-exchange-recipient-readiness.ps1 | 51 | | unread |
| create-user-hybrid/backend/scripts/probe-exchange-readiness.ps1 | 218 | | unread |
| create-user-hybrid/backend/scripts/remove-ad-group-membership.ps1 | 22 | | unread |
| create-user-hybrid/backend/scripts/search-ad-groups.ps1 | 19 | | unread |
| create-user-hybrid/backend/scripts/sync-shared-mailbox-catalog.ps1 | 54 | | unread |
| create-user-hybrid/backend/scripts/sync-shared-mailbox-permissions.ps1 | 455 | | unread |
| create-user-hybrid/backend/scripts/test-ad-credential.ps1 | 16 | | unread |
| create-user-hybrid/backend/services/adAuthService.js | 9 | | unread |
| create-user-hybrid/backend/services/adGroupService.js | 9 | | unread |
| create-user-hybrid/backend/services/adLoginThrottle.js | 75 | | unread |
| create-user-hybrid/backend/services/adService.js | 661 | | unread |
| create-user-hybrid/backend/services/adUserService.js | 14 | | unread |
| create-user-hybrid/backend/services/auditService.js | 256 | | unread |
| create-user-hybrid/backend/services/cloudService.js | 1188 | | unread |
| create-user-hybrid/backend/services/cloudWorkerService.js | 14 | | unread |
| create-user-hybrid/backend/services/exchangeMembershipAdapter.js | 557 | | unread |
| create-user-hybrid/backend/services/exchangeOnlineService.js | 5 | | unread |
| create-user-hybrid/backend/services/exchangeService.js | 10 | | unread |
| create-user-hybrid/backend/services/graphService.js | 288 | | unread |
| create-user-hybrid/backend/services/membershipGuardService.js | 187 | | unread |
| create-user-hybrid/backend/services/membershipReadinessService.js | 83 | | unread |
| create-user-hybrid/backend/services/membershipReviewService.js | 449 | | unread |
| create-user-hybrid/backend/services/membershipWritePolicy.js | 99 | | unread |
| create-user-hybrid/backend/services/membershipWriteService.js | 293 | | unread |
| create-user-hybrid/backend/services/microsoftAuthService.js | 447 | | unread |
| create-user-hybrid/backend/services/msalScopes.js | 47 | | unread |
| create-user-hybrid/backend/services/pendingCloudService.js | 162 | | unread |
| create-user-hybrid/backend/services/powershellService.js | 137 | | unread |
| create-user-hybrid/backend/services/privilegedGroupService.js | 159 | | unread |
| create-user-hybrid/backend/services/provisioningService.js | 500 | | unread |
| create-user-hybrid/backend/services/sharedMailboxCatalogService.js | 175 | | unread |
| create-user-hybrid/backend/services/sharedMailboxPermissionCacheService.js | 321 | | unread |
| create-user-hybrid/backend/services/stepUpService.js | 413 | | unread |
| create-user-hybrid/backend/services/validationService.js | 249 | | unread |
| create-user-hybrid/backend/worker.js | 405 | | unread |
| public/create-user-hybrid/css/create-user-hybrid.css | 648 | | unread |
| public/create-user-hybrid/js/create-user-hybrid.js | 2619 | | unread |
| public/create-user-hybrid/js/membership-review-workspace.js | 1035 | | unread |
| public/create-user-hybrid/js/provisioning-plan-model.js | 190 | | unread |
| test/create-user-hybrid/apply-cloud-item-boolean-state.test.js | 206 | | unread |
| test/create-user-hybrid/credential-reset-behaviour.test.js | 323 | | unread |
| test/create-user-hybrid/enterprise-contract.test.js | 76 | | unread |
| test/create-user-hybrid/exchange-legacy-characterization.test.js | 129 | | unread |
| test/create-user-hybrid/exchange-membership-adapter.test.js | 284 | | unread |
| test/create-user-hybrid/exchange-readiness-production-gates.test.js | 74 | | unread |
| test/create-user-hybrid/frontend.test.js | 470 | | unread |
| test/create-user-hybrid/graph-error-classification.test.js | 70 | | unread |
| test/create-user-hybrid/lot1-writes-and-privileges.test.js | 189 | | unread |
| test/create-user-hybrid/lot8-queue-identity-and-sync.test.js | 201 | | unread |
| test/create-user-hybrid/membership-review-classification.test.js | 269 | | unread |
| test/create-user-hybrid/membership-review-license-readiness.test.js | 84 | | unread |
| test/create-user-hybrid/membership-review-mount.test.js | 125 | | unread |
| test/create-user-hybrid/membership-review-phase8c.test.js | 169 | | unread |
| test/create-user-hybrid/membership-review-phase8d.test.js | 249 | | unread |
| test/create-user-hybrid/membership-review-phase8e.test.js | 213 | | unread |
| test/create-user-hybrid/membership-review-phase8f.test.js | 94 | | unread |
| test/create-user-hybrid/membership-review-phasea-semantics.test.js | 65 | | unread |
| test/create-user-hybrid/membership-review-release-scope.test.js | 130 | | unread |
| test/create-user-hybrid/membership-review-routes.test.js | 414 | | unread |
| test/create-user-hybrid/membership-review-ux-phase8b.test.js | 65 | | unread |
| test/create-user-hybrid/membership-review-write-readiness-ui.test.js | 271 | | unread |
| test/create-user-hybrid/membership-write-policy.test.js | 337 | | unread |
| test/create-user-hybrid/membership-writes.test.js | 401 | | unread |
| test/create-user-hybrid/microsoft-reauth.test.js | 168 | | unread |
| test/create-user-hybrid/pending-detail-persistence.test.js | 267 | | unread |
| test/create-user-hybrid/phase8f2-production-audit.test.js | 66 | | unread |
| test/create-user-hybrid/powershell.test.js | 58 | | unread |
| test/create-user-hybrid/review-fixes-round3.test.js | 133 | | unread |
| test/create-user-hybrid/review-fixes.test.js | 118 | | unread |
| test/create-user-hybrid/routes-audit.test.js | 1868 | | unread |
| test/create-user-hybrid/security-reset.test.js | 77 | | unread |
| test/create-user-hybrid/sensitive-input.test.js | 101 | | unread |
| test/create-user-hybrid/stepup-foundation.test.js | 338 | | unread |
| test/create-user-hybrid/stepup-middleware.test.js | 227 | | unread |
| test/create-user-hybrid/stepup-mount.test.js | 271 | | unread |
| test/create-user-hybrid/stepup-ui.test.js | 57 | | unread |
| test/create-user-hybrid/worker-app-only.test.js | 421 | | unread |
| test/create-user-hybrid/worker-auth-classification.test.js | 184 | | unread |
| test/create-user-hybrid/worker-exchange-authority-regression.test.js | 179 | | unread |
| test/create-user-hybrid/worker-recommendations-scopes.test.js | 1112 | | unread |
| public/create-user-hybrid/dashboard.html | 545 | | unread |

## Functions

| ID | V7 (file:line) | What it does | Decision | Approved | V8 | Test | Status |
|---|---|---|---|---|---|---|---|
| CU-001 | create-user-hybrid/backend/db.js:9 | `resolveDbPath`: ruta del archivo de base propio; V8 usa PostgreSQL de la plataforma | drop | eng |  |  | dropped |
| CU-002 | create-user-hybrid/backend/db.js:16 | `init`: crea y repara las tablas al arrancar y las limpia en pruebas; V8 usa migraciones versionadas | improve | eng | modules/provisioning/src/migrations.ts:5 |  | implemented |
| CU-003 | create-user-hybrid/backend/db.js:128 | `resetForTests`: crea y repara las tablas al arrancar y las limpia en pruebas; V8 usa migraciones versionadas | improve | eng | modules/provisioning/src/migrations.ts:5 |  | implemented |
| CU-004 | create-user-hybrid/backend/middleware/stepUp.js:18 | `actorOf`: quién hizo la acción sale de la sesión de la plataforma; V8 lo toma de la sesión | improve | eng | modules/provisioning/src/api.ts:341 |  | implemented |
| CU-005 | create-user-hybrid/backend/middleware/stepUp.js:26 | `deny`: niega con mensaje genérico y registra el motivo real; V8 devuelve códigos y audita | improve | eng | modules/provisioning/src/reauth.ts:24 |  | implemented |
| CU-006 | create-user-hybrid/backend/middleware/stepUp.js:44 | `requireChecklistRole`: exige rol de administrador; V8 usa permisos por acción asignables a grupos | improve | eng | modules/provisioning/src/manifest.ts:5 |  | implemented |
| CU-007 | create-user-hybrid/backend/middleware/stepUp.js:61 | `requireStepUp`: concesión de un solo uso, bloqueo por recurso e idempotencia por llave para escrituras de membresía; V8 pide la contraseña de la persona de nuevo, cuenta los intentos fallidos, registra el cambio antes de escribir y repite el mismo cambio sin duplicar (ADR 0011) | improve | eng | modules/provisioning/src/membership-api.ts:107 |  | implemented |
| CU-008 | create-user-hybrid/backend/middleware/stepUp.js:106 | `requireResourceLock`: concesión de un solo uso, bloqueo por recurso e idempotencia por llave para escrituras de membresía; V8 pide la contraseña de la persona de nuevo, cuenta los intentos fallidos, registra el cambio antes de escribir y repite el mismo cambio sin duplicar (ADR 0011) | improve | eng | modules/provisioning/src/membership-api.ts:107 |  | implemented |
| CU-009 | create-user-hybrid/backend/middleware/stepUp.js:128 | `release`: concesión de un solo uso, bloqueo por recurso e idempotencia por llave para escrituras de membresía; V8 pide la contraseña de la persona de nuevo, cuenta los intentos fallidos, registra el cambio antes de escribir y repite el mismo cambio sin duplicar (ADR 0011) | improve | eng | modules/provisioning/src/membership-api.ts:107 |  | implemented |
| CU-010 | create-user-hybrid/backend/middleware/stepUp.js:141 | `requireIdempotency`: concesión de un solo uso, bloqueo por recurso e idempotencia por llave para escrituras de membresía; V8 pide la contraseña de la persona de nuevo, cuenta los intentos fallidos, registra el cambio antes de escribir y repite el mismo cambio sin duplicar (ADR 0011) | improve | eng | modules/provisioning/src/membership-api.ts:107 |  | implemented |
| CU-011 | create-user-hybrid/backend/module.js:29 | `isAuthenticated`: autenticación y rol de administrador; V8 usa sesión y permisos de la plataforma | improve | eng | modules/provisioning/src/manifest.ts:5 |  | implemented |
| CU-012 | create-user-hybrid/backend/module.js:30 | `isAdmin`: autenticación y rol de administrador; V8 usa sesión y permisos de la plataforma | improve | eng | modules/provisioning/src/manifest.ts:5 |  | implemented |
| CU-013 | create-user-hybrid/backend/module.js:33 | `recordDenied`: autenticación y rol de administrador; V8 usa sesión y permisos de la plataforma | improve | eng | modules/provisioning/src/manifest.ts:5 |  | implemented |
| CU-014 | create-user-hybrid/backend/module.js:42 | `requireAuth`: autenticación y rol de administrador; V8 usa sesión y permisos de la plataforma | improve | eng | modules/provisioning/src/manifest.ts:5 |  | implemented |
| CU-015 | create-user-hybrid/backend/module.js:49 | `requireAdmin`: autenticación y rol de administrador; V8 usa sesión y permisos de la plataforma | improve | eng | modules/provisioning/src/manifest.ts:5 |  | implemented |
| CU-016 | create-user-hybrid/backend/module.js:59 | `requireMicrosoft`: exige sesión de Microsoft del operador para casi toda la pantalla; V8 usa una conexión de aplicación guardada en Ajustes (ADR 0010) | improve | eng | modules/provisioning/src/api.ts:167 |  | implemented |
| CU-017 | create-user-hybrid/backend/module.js:65 | `asyncRoute`: envoltorio para rutas asíncronas de Express | drop | eng |  |  | dropped |
| CU-018 | create-user-hybrid/backend/module.js:67 | `createApiRouter`: arma el router, limita frecuencia y tamaño; V8 es un módulo con permisos, menú y validación Zod | improve | eng | modules/provisioning/src/manifest.ts:3 |  | implemented |
| CU-019 | create-user-hybrid/backend/module.js:143 | `createCreateUserHybridModule`: arma el router, limita frecuencia y tamaño; V8 es un módulo con permisos, menú y validación Zod | improve | eng | modules/provisioning/src/manifest.ts:3 |  | implemented |
| CU-020 | create-user-hybrid/backend/module.js:148 | `GET /`: páginas sueltas del módulo; V8 son pantallas dentro de la aplicación | drop | eng |  |  | dropped |
| CU-021 | create-user-hybrid/backend/module.js:153 | `GET /dashboard`: páginas sueltas del módulo; V8 son pantallas dentro de la aplicación | drop | eng |  |  | dropped |
| CU-022 | create-user-hybrid/backend/module.js:157 | `GET /dashboard.html`: páginas sueltas del módulo; V8 son pantallas dentro de la aplicación | drop | eng |  |  | dropped |
| CU-023 | create-user-hybrid/backend/module.js:162 | `attachTo`: arma el router, limita frecuencia y tamaño; V8 es un módulo con permisos, menú y validación Zod | improve | eng | modules/provisioning/src/manifest.ts:3 |  | implemented |
| CU-024 | create-user-hybrid/backend/module.js:164 | `start`: arranca y detiene el trabajador de tareas pendientes; V8 usa colas y tareas programadas | improve | eng | modules/provisioning/src/tasks.ts:11 |  | implemented |
| CU-025 | create-user-hybrid/backend/module.js:169 | `stop`: arranca y detiene el trabajador de tareas pendientes; V8 usa colas y tareas programadas | improve | eng | modules/provisioning/src/tasks.ts:11 |  | implemented |
| CU-026 | create-user-hybrid/backend/module.js:174 | `health`: salud del módulo: base, migraciones, trabajador, directorio, caché de buzones y banderas de Exchange; V8 tiene la pantalla Salud | improve | eng | modules/provisioning/src/health-api.ts:51 |  | implemented |
| CU-027 | create-user-hybrid/backend/routes/ad.js:8 | `GET /ad/status`: estado de AD (modo de lectura, escritura, dominios) | improve | eng | modules/provisioning/src/health-api.ts:51 |  | implemented |
| CU-028 | create-user-hybrid/backend/routes/ad.js:9 | `GET /ad/users/search`: busca usuarios de AD por nombre (máx. 25) | improve | eng | modules/provisioning/src/api.ts:207 |  | implemented |
| CU-029 | create-user-hybrid/backend/routes/ad.js:10 | `GET /ad/users/: lee un usuario de AD con grupos directos y heredados | improve | eng | modules/provisioning/src/api.ts:207 |  | implemented |
| CU-030 | create-user-hybrid/backend/routes/ad.js:11 | `GET /ad/scopes`: departamentos, oficinas y cargos encadenados para autocompletar | improve | eng | modules/provisioning/src/api.ts:268 |  | implemented |
| CU-031 | create-user-hybrid/backend/routes/ad.js:12 | `GET /ad/groups/search`: busca grupos de AD por nombre | improve | eng | modules/provisioning/src/api.ts:244 |  | implemented |
| CU-032 | create-user-hybrid/backend/routes/ad.js:13 | `GET /ad/ous`: busca unidades organizativas | improve | eng | modules/provisioning/src/api.ts:259 |  | implemented |
| CU-033 | create-user-hybrid/backend/routes/audit.js:10 | `GET /audit/summary`: resumen y listas de auditoría (operador, nube, diagnóstico); V8 pantalla Actividad con personas, automática y todo | improve | eng | modules/provisioning/src/health-api.ts:25 |  | implemented |
| CU-034 | create-user-hybrid/backend/routes/audit.js:14 | `GET /audit`: resumen y listas de auditoría (operador, nube, diagnóstico); V8 pantalla Actividad con personas, automática y todo | improve | eng | modules/provisioning/src/health-api.ts:25 |  | implemented |
| CU-035 | create-user-hybrid/backend/routes/audit.js:20 | `GET /audit/operator`: resumen y listas de auditoría (operador, nube, diagnóstico); V8 pantalla Actividad con personas, automática y todo | improve | eng | modules/provisioning/src/health-api.ts:25 |  | implemented |
| CU-036 | create-user-hybrid/backend/routes/audit.js:24 | `GET /audit/cloud`: resumen y listas de auditoría (operador, nube, diagnóstico); V8 pantalla Actividad con personas, automática y todo | improve | eng | modules/provisioning/src/health-api.ts:25 |  | implemented |
| CU-037 | create-user-hybrid/backend/routes/audit.js:28 | `GET /audit/sessions`: lista de "Sesiones de aprovisionamiento": agrupa los registros por sesión de trabajo del operador; V8 muestra la actividad por persona y automática, sin agrupar por sesión. Propongo dejar V8 así, porque cada solicitud ya agrupa sus pasos en su detalle | drop | ask | modules/provisioning/src/health-api.ts:25 |  | read |
| CU-038 | create-user-hybrid/backend/routes/auth.js:12 | `esc`: ventana emergente del inicio de sesión de Microsoft del operador | drop | eng |  |  | dropped |
| CU-039 | create-user-hybrid/backend/routes/auth.js:16 | `sendPopupHtml`: ventana emergente del inicio de sesión de Microsoft del operador | drop | eng |  |  | dropped |
| CU-040 | create-user-hybrid/backend/routes/auth.js:36 | `notify`: ventana emergente del inicio de sesión de Microsoft del operador | drop | eng |  |  | dropped |
| CU-041 | create-user-hybrid/backend/routes/auth.js:37 | `closeNow`: ventana emergente del inicio de sesión de Microsoft del operador | drop | eng |  |  | dropped |
| CU-042 | create-user-hybrid/backend/routes/auth.js:41 | `setTimeout`: ventana emergente del inicio de sesión de Microsoft del operador | drop | eng |  |  | dropped |
| CU-043 | create-user-hybrid/backend/routes/auth.js:54 | `microsoftCallback`: inicio de sesión de Microsoft por operador con ventana emergente y cierre; V8 usa una conexión de aplicación y no pide iniciar sesión a cada operador (ADR 0010) | improve | eng | modules/provisioning/src/api.ts:167 |  | implemented |
| CU-044 | create-user-hybrid/backend/routes/auth.js:81 | `GET /auth/status`: inicio de sesión de Microsoft por operador con ventana emergente y cierre; V8 usa una conexión de aplicación y no pide iniciar sesión a cada operador (ADR 0010) | improve | eng | modules/provisioning/src/api.ts:167 |  | implemented |
| CU-045 | create-user-hybrid/backend/routes/auth.js:82 | `POST /auth/microsoft/start`: inicio de sesión de Microsoft por operador con ventana emergente y cierre; V8 usa una conexión de aplicación y no pide iniciar sesión a cada operador (ADR 0010) | improve | eng | modules/provisioning/src/api.ts:167 |  | implemented |
| CU-046 | create-user-hybrid/backend/routes/auth.js:83 | `GET /auth/microsoft/callback`: inicio de sesión de Microsoft por operador con ventana emergente y cierre; V8 usa una conexión de aplicación y no pide iniciar sesión a cada operador (ADR 0010) | improve | eng | modules/provisioning/src/api.ts:167 |  | implemented |
| CU-047 | create-user-hybrid/backend/routes/auth.js:84 | `GET /cloud/oauth/callback`: inicio de sesión de Microsoft por operador con ventana emergente y cierre; V8 usa una conexión de aplicación y no pide iniciar sesión a cada operador (ADR 0010) | improve | eng | modules/provisioning/src/api.ts:167 |  | implemented |
| CU-048 | create-user-hybrid/backend/routes/auth.js:85 | `POST /auth/logout`: inicio de sesión de Microsoft por operador con ventana emergente y cierre; V8 usa una conexión de aplicación y no pide iniciar sesión a cada operador (ADR 0010) | improve | eng | modules/provisioning/src/api.ts:167 |  | implemented |
| CU-049 | create-user-hybrid/backend/routes/auth.js:90 | `POST /auth/ad/login`: inicio de sesión de la cuenta de administrador de AD guardado en la sesión; V8 la pide en cada creación o cambio, la comprueba y no la guarda en la sesión | improve | eng | modules/provisioning/src/api.ts:341 |  | implemented |
| CU-050 | create-user-hybrid/backend/routes/auth.js:106 | `POST /auth/ad/logout`: inicio de sesión de la cuenta de administrador de AD guardado en la sesión; V8 la pide en cada creación o cambio, la comprueba y no la guarda en la sesión | improve | eng | modules/provisioning/src/api.ts:341 |  | implemented |
| CU-051 | create-user-hybrid/backend/routes/cloud.js:11 | `GET /cloud/status`: estado de conexión de Microsoft | improve | eng | modules/provisioning/src/health-api.ts:51 |  | implemented |
| CU-052 | create-user-hybrid/backend/routes/cloud.js:12 | `GET /cloud/session`: sesión de Microsoft del operador; V8 no la usa | drop | eng |  |  | dropped |
| CU-053 | create-user-hybrid/backend/routes/cloud.js:21 | `GET /cloud/me`: lista libre de usuarios y grupos de Microsoft; V8 busca solo lo que se necesita | drop | eng |  |  | dropped |
| CU-054 | create-user-hybrid/backend/routes/cloud.js:22 | `GET /cloud/users`: lista libre de usuarios y grupos de Microsoft; V8 busca solo lo que se necesita | drop | eng |  |  | dropped |
| CU-055 | create-user-hybrid/backend/routes/cloud.js:23 | `GET /cloud/groups`: lista libre de usuarios y grupos de Microsoft; V8 busca solo lo que se necesita | drop | eng |  |  | dropped |
| CU-056 | create-user-hybrid/backend/routes/cloud.js:24 | `GET /cloud/groups/search`: busca grupos de la nube por nombre | improve | eng | modules/provisioning/src/api.ts:229 |  | implemented |
| CU-057 | create-user-hybrid/backend/routes/cloud.js:26 | `GET /cloud/unified-search`: búsqueda unificada de grupos de la nube y buzones compartidos; V8 muestra grupos de la nube y buzones recomendados por separado | improve | eng | modules/provisioning/src/api.ts:229 |  | implemented |
| CU-058 | create-user-hybrid/backend/routes/cloud.js:39 | `POST /cloud/shared-mailboxes/sync`: lanza la lectura del catálogo de buzones compartidos; V8 la lanza con un botón y una tarea diaria | improve | eng | modules/provisioning/src/api.ts:93 |  | implemented |
| CU-059 | create-user-hybrid/backend/routes/cloud.js:40 | `GET /cloud/graph-test`: prueba de conexión que lista usuarios y grupos; V8 prueba con Salud | drop | eng |  |  | dropped |
| CU-060 | create-user-hybrid/backend/routes/cloud.js:48 | `GET /user/: grupos de la nube del usuario modelo | improve | eng | modules/provisioning/src/api.ts:229 |  | implemented |
| CU-061 | create-user-hybrid/backend/routes/health.js:16 | `GET /health/details`: detalles de salud: Microsoft, AD, Exchange, trabajador, política de escritura y caché | improve | eng | modules/provisioning/src/health-api.ts:51 |  | implemented |
| CU-062 | create-user-hybrid/backend/routes/health.js:56 | `POST /health/exchange-check`: comprueba la preparación de Exchange (solo lectura) | improve | eng | modules/provisioning/src/health-api.ts:100 |  | implemented |
| CU-063 | create-user-hybrid/backend/routes/membership-review.js:36 | `assertSafeIdentity`: valida que la identidad solo traiga caracteres permitidos | improve | eng | modules/provisioning/src/model.ts:346 |  | implemented |
| CU-064 | create-user-hybrid/backend/routes/membership-review.js:47 | `sourceResult`: cada fuente dice si es evidencia: una lectura fallida nunca prueba que no hay acceso | improve | eng | modules/provisioning/src/membership.ts:125 |  | implemented |
| CU-065 | create-user-hybrid/backend/routes/membership-review.js:70 | `GET /membership-review/search`: busca personas para revisar (mínimo 2 caracteres, máx. 25) | improve | eng | modules/provisioning/src/membership-api.ts:80 |  | implemented |
| CU-066 | create-user-hybrid/backend/routes/membership-review.js:94 | `GET /membership-review/resources/search`: busca el recurso a agregar entre grupos de AD de seguridad, grupos de Microsoft 365, de seguridad de la nube, listas de distribución, de seguridad con correo y buzones compartidos; V8 busca en grupos de AD y de la nube pero no en listas de distribución ni buzones, porque Exchange manual no se permite. Propongo dejarlo así (regla fija de Exchange manual) | keep | ask | modules/provisioning/src/api.ts:229 |  | read |
| CU-067 | create-user-hybrid/backend/routes/membership-review.js:147 | `GET /membership-review/user/: lee el usuario en AD, nube y Exchange; clasifica directos, heredados, grupo primario, protegidos y dinámicos; resumen y categorías; V8 igual y con copia de 5 minutos | improve | eng | modules/provisioning/src/membership-api.ts:90 |  | implemented |
| CU-068 | create-user-hybrid/backend/routes/membership-writes.js:22 | `assertIdentifiers`: valida identificadores, motivo de 8 a 500 caracteres, huella actual, llave de repetición y confirmación; V8 pide motivo de 10 a 300, huella, mismo modo y contraseña | improve | eng | modules/provisioning/src/model.ts:353 |  | implemented |
| CU-069 | create-user-hybrid/backend/routes/membership-writes.js:27 | `parseBody`: valida identificadores, motivo de 8 a 500 caracteres, huella actual, llave de repetición y confirmación; V8 pide motivo de 10 a 300, huella, mismo modo y contraseña | improve | eng | modules/provisioning/src/model.ts:353 |  | implemented |
| CU-070 | create-user-hybrid/backend/routes/membership-writes.js:53 | `GET /membership-review/: vista previa de la operación con huella antes de escribir; V8 lee y clasifica al enviar y compara la huella | improve | eng | modules/provisioning/src/membership-api.ts:107 |  | implemented |
| CU-071 | create-user-hybrid/backend/routes/membership-writes.js:68 | `POST /membership-review/${spec.source}/memberships/${spec.action}`: seis operaciones de una sola membresía (AD, Microsoft, Exchange; agregar y quitar) con banderas por proveedor, motivo, huella y verificación posterior; V8 hace AD y Microsoft con interruptor por directorio, apagado por defecto; Exchange manual no se permite | improve | eng | modules/provisioning/src/membership-api.ts:107 |  | implemented |
| CU-072 | create-user-hybrid/backend/routes/pending-cloud.js:10 | `GET /pending-cloud`: lista y detalle de tareas pendientes de la nube | improve | eng | modules/provisioning/src/api.ts:437 |  | implemented |
| CU-073 | create-user-hybrid/backend/routes/pending-cloud.js:11 | `GET /pending-cloud/: lista y detalle de tareas pendientes de la nube | improve | eng | modules/provisioning/src/api.ts:437 |  | implemented |
| CU-074 | create-user-hybrid/backend/routes/pending-cloud.js:12 | `POST /pending-cloud/: reintentar o ejecutar ya una tarea de la nube; V8 reintenta | improve | eng | modules/provisioning/src/api.ts:472 |  | implemented |
| CU-075 | create-user-hybrid/backend/routes/pending-cloud.js:17 | `POST /pending-cloud/: reintentar o ejecutar ya una tarea de la nube; V8 reintenta | improve | eng | modules/provisioning/src/api.ts:472 |  | implemented |
| CU-076 | create-user-hybrid/backend/routes/pending-cloud.js:22 | `POST /pending-cloud/: cancelar una tarea pendiente | improve | eng | modules/provisioning/src/api.ts:485 |  | implemented |
| CU-077 | create-user-hybrid/backend/routes/pending-cloud.js:27 | `DELETE /pending-cloud/: borrar el registro de una tarea pendiente; V8 no deja borrar tareas, las cancela y la limpieza diaria quita lo viejo según la retención. Propongo dejar V8 así para no perder la historia de lo que se intentó | drop | ask | modules/provisioning/src/tasks.ts:28 |  | read |
| CU-078 | create-user-hybrid/backend/routes/stepup.js:33 | `requiredAuthSource`: tipos de operación y quién debe autorizar; V8 no usa concesiones, pide la contraseña de la persona | improve | eng | modules/provisioning/src/reauth.ts:24 |  | implemented |
| CU-079 | create-user-hybrid/backend/routes/stepup.js:47 | `parseRequest`: tipos de operación y quién debe autorizar; V8 no usa concesiones, pide la contraseña de la persona | improve | eng | modules/provisioning/src/reauth.ts:24 |  | implemented |
| CU-080 | create-user-hybrid/backend/routes/stepup.js:63 | `recordIssued`: tipos de operación y quién debe autorizar; V8 no usa concesiones, pide la contraseña de la persona | improve | eng | modules/provisioning/src/reauth.ts:24 |  | implemented |
| CU-081 | create-user-hybrid/backend/routes/stepup.js:85 | `POST /stepup/ad`: concesión de un solo uso con credenciales de AD o con inicio de sesión reciente de Microsoft; V8 pide la contraseña de la plataforma y, en AD, la cuenta de administrador de AD en cada cambio (ADR 0011) | improve | eng | modules/provisioning/src/reauth.ts:24 |  | implemented |
| CU-082 | create-user-hybrid/backend/routes/stepup.js:126 | `POST /stepup/microsoft`: concesión de un solo uso con credenciales de AD o con inicio de sesión reciente de Microsoft; V8 pide la contraseña de la plataforma y, en AD, la cuenta de administrador de AD en cada cambio (ADR 0011) | improve | eng | modules/provisioning/src/reauth.ts:24 |  | implemented |
| CU-083 | create-user-hybrid/backend/routes/stepup.js:173 | `GET /stepup/: ver y revocar una concesión; V8 no tiene concesiones | drop | eng |  |  | dropped |
| CU-084 | create-user-hybrid/backend/routes/stepup.js:181 | `DELETE /stepup/: ver y revocar una concesión; V8 no tiene concesiones | drop | eng |  |  | dropped |
| CU-085 | create-user-hybrid/backend/routes/users.js:9 | `logPreviewDuration`: medición de tiempos de la vista previa en el registro de V7; V8 registra con el identificador de la petición | drop | eng |  |  | dropped |
| CU-086 | create-user-hybrid/backend/routes/users.js:19 | `phaseSummary`: medición de tiempos de la vista previa en el registro de V7; V8 registra con el identificador de la petición | drop | eng |  |  | dropped |
| CU-087 | create-user-hybrid/backend/routes/users.js:33 | `sendMainPreview`: vista previa del plan: modo modelo o manual, atributos, grupos de AD y de la nube, buzones y avisos; V8 la hace con POST plan | improve | eng | modules/provisioning/src/api.ts:325 |  | implemented |
| CU-088 | create-user-hybrid/backend/routes/users.js:95 | `POST /users/preview`: vista previa del plan: modo modelo o manual, atributos, grupos de AD y de la nube, buzones y avisos; V8 la hace con POST plan | improve | eng | modules/provisioning/src/api.ts:325 |  | implemented |
| CU-089 | create-user-hybrid/backend/routes/users.js:96 | `POST /users/preview/shared-mailbox`: buzones compartidos del modelo desde la caché de permisos, con estados | improve | eng | modules/provisioning/src/api.ts:84 |  | implemented |
| CU-090 | create-user-hybrid/backend/routes/users.js:159 | `GET /debug/cloud-template-user`: punto de depuración apagado por defecto | drop | eng |  |  | dropped |
| CU-091 | create-user-hybrid/backend/routes/users.js:167 | `sendCreate`: crea la cuenta; un rechazo del directorio devuelve error; V8 devuelve el estado de la solicitud | improve | eng | modules/provisioning/src/api.ts:341 |  | implemented |
| CU-092 | create-user-hybrid/backend/routes/users.js:172 | `POST /users/create`: crea la cuenta; un rechazo del directorio devuelve error; V8 devuelve el estado de la solicitud | improve | eng | modules/provisioning/src/api.ts:341 |  | implemented |
| CU-093 | create-user-hybrid/backend/routes/users.js:173 | `POST /preview`: vista previa del plan: modo modelo o manual, atributos, grupos de AD y de la nube, buzones y avisos; V8 la hace con POST plan | improve | eng | modules/provisioning/src/api.ts:325 |  | implemented |
| CU-094 | create-user-hybrid/backend/routes/users.js:174 | `POST /create`: crea la cuenta; un rechazo del directorio devuelve error; V8 devuelve el estado de la solicitud | improve | eng | modules/provisioning/src/api.ts:341 |  | implemented |
| CU-095 | create-user-hybrid/backend/routes/users.js:175 | `GET /privileged-groups`: lista autorizada de grupos privilegiados: ver, comprobar y reemplazar con confirmación | improve | eng | modules/provisioning/src/api.ts:177 |  | implemented |
| CU-096 | create-user-hybrid/backend/routes/users.js:176 | `POST /privileged-groups/check`: lista autorizada de grupos privilegiados: ver, comprobar y reemplazar con confirmación | improve | eng | modules/provisioning/src/api.ts:177 |  | implemented |
| CU-097 | create-user-hybrid/backend/routes/users.js:180 | `PUT /privileged-groups`: lista autorizada de grupos privilegiados: ver, comprobar y reemplazar con confirmación | improve | eng | modules/provisioning/src/api.ts:177 |  | implemented |
| CU-098 | create-user-hybrid/backend/scripts/sync-shared-mailbox-permissions.ps1:95 | `foreach` | | | | | unread |
| CU-099 | create-user-hybrid/backend/scripts/sync-shared-mailbox-permissions.ps1:133 | `foreach` | | | | | unread |
| CU-100 | create-user-hybrid/backend/scripts/sync-shared-mailbox-permissions.ps1:185 | `foreach` | | | | | unread |
| CU-101 | create-user-hybrid/backend/scripts/sync-shared-mailbox-permissions.ps1:310 | `foreach` | | | | | unread |
| CU-102 | create-user-hybrid/backend/scripts/sync-shared-mailbox-permissions.ps1:374 | `foreach` | | | | | unread |
| CU-103 | create-user-hybrid/backend/scripts/sync-shared-mailbox-permissions.ps1:422 | `foreach` | | | | | unread |
| CU-104 | create-user-hybrid/backend/services/adAuthService.js:5 | `status`: puente de estado de AD de V7 | drop | eng |  |  | dropped |
| CU-105 | create-user-hybrid/backend/services/adLoginThrottle.js:12 | `canonicalAccount`: límite de intentos de la cuenta de administrador de AD por operador y cuenta; V8 cuenta todos los intentos de comprobación de credencial y bloquea a partir del sexto en 15 minutos | improve | eng | modules/provisioning/src/reauth.ts:12 |  | implemented |
| CU-106 | create-user-hybrid/backend/services/adLoginThrottle.js:15 | `keyFor`: límite de intentos de la cuenta de administrador de AD por operador y cuenta; V8 cuenta todos los intentos de comprobación de credencial y bloquea a partir del sexto en 15 minutos | improve | eng | modules/provisioning/src/reauth.ts:12 |  | implemented |
| CU-107 | create-user-hybrid/backend/services/adLoginThrottle.js:19 | `prune`: límite de intentos de la cuenta de administrador de AD por operador y cuenta; V8 cuenta todos los intentos de comprobación de credencial y bloquea a partir del sexto en 15 minutos | improve | eng | modules/provisioning/src/reauth.ts:12 |  | implemented |
| CU-108 | create-user-hybrid/backend/services/adLoginThrottle.js:23 | `blocked`: límite de intentos de la cuenta de administrador de AD por operador y cuenta; V8 cuenta todos los intentos de comprobación de credencial y bloquea a partir del sexto en 15 minutos | improve | eng | modules/provisioning/src/reauth.ts:12 |  | implemented |
| CU-109 | create-user-hybrid/backend/services/adLoginThrottle.js:29 | `failed`: límite de intentos de la cuenta de administrador de AD por operador y cuenta; V8 cuenta todos los intentos de comprobación de credencial y bloquea a partir del sexto en 15 minutos | improve | eng | modules/provisioning/src/reauth.ts:12 |  | implemented |
| CU-110 | create-user-hybrid/backend/services/adLoginThrottle.js:35 | `cleared`: límite de intentos de la cuenta de administrador de AD por operador y cuenta; V8 cuenta todos los intentos de comprobación de credencial y bloquea a partir del sexto en 15 minutos | improve | eng | modules/provisioning/src/reauth.ts:12 |  | implemented |
| CU-111 | create-user-hybrid/backend/services/adLoginThrottle.js:45 | `check`: comprueba la credencial de AD bajo el límite y lo registra; V8 igual y audita el rechazo | improve | eng | modules/provisioning/src/api.ts:381 |  | implemented |
| CU-112 | create-user-hybrid/backend/services/adService.js:7 | `baseDnFromDomain`: deduce el DN base del dominio desde variables de entorno; V8 lo guarda en Ajustes | drop | eng |  |  | dropped |
| CU-113 | create-user-hybrid/backend/services/adService.js:10 | `config`: configuración de AD: dominio, controlador, OU por defecto, sufijo UPN y cuenta de servicio; V8 la guarda en Ajustes y en secretos cifrados, no en .env | improve | eng | modules/provisioning/src/api.ts:145 |  | implemented |
| CU-114 | create-user-hybrid/backend/services/adService.js:24 | `cnFromDn`: nombre y OU padre de un DN | improve | eng | packages/directory/src/naming.ts:1 |  | implemented |
| CU-115 | create-user-hybrid/backend/services/adService.js:28 | `parentDn`: nombre y OU padre de un DN | improve | eng | packages/directory/src/naming.ts:1 |  | implemented |
| CU-116 | create-user-hybrid/backend/services/adService.js:29 | `escapeFilter`: escapa los filtros de búsqueda; V8 lo hace dentro del script de PowerShell | improve | eng | packages/directory/src/scripts.ts:50 |  | implemented |
| CU-117 | create-user-hybrid/backend/services/adService.js:32 | `adPathNode`: unifica los registros de grupos de AD de distintas lecturas | improve | eng | modules/provisioning/src/membership.ts:33 |  | implemented |
| CU-118 | create-user-hybrid/backend/services/adService.js:35 | `firstPresent`: unifica los registros de grupos de AD de distintas lecturas | improve | eng | modules/provisioning/src/membership.ts:33 |  | implemented |
| CU-119 | create-user-hybrid/backend/services/adService.js:38 | `groupTypeFromEquivalent`: unifica los registros de grupos de AD de distintas lecturas | improve | eng | modules/provisioning/src/membership.ts:33 |  | implemented |
| CU-120 | create-user-hybrid/backend/services/adService.js:47 | `normalizeAdGroupRecord`: unifica los registros de grupos de AD de distintas lecturas | improve | eng | modules/provisioning/src/membership.ts:33 |  | implemented |
| CU-121 | create-user-hybrid/backend/services/adService.js:74 | `mergeAdGroupRecords`: unifica los registros de grupos de AD de distintas lecturas | improve | eng | modules/provisioning/src/membership.ts:33 |  | implemented |
| CU-122 | create-user-hybrid/backend/services/adService.js:85 | `reconcileAdMembershipEvidence`: reúne grupos directos y heredados sin repetir | improve | eng | modules/provisioning/src/membership.ts:71 |  | implemented |
| CU-123 | create-user-hybrid/backend/services/adService.js:88 | `addMembership`: reúne grupos directos y heredados sin repetir | improve | eng | modules/provisioning/src/membership.ts:71 |  | implemented |
| CU-124 | create-user-hybrid/backend/services/adService.js:108 | `resolveAdInheritanceRecords`: calcula la ruta de herencia más corta de cada grupo heredado (máx. 500 nodos, 10 niveles); V8 indica por qué grupo directo llega | improve | eng | modules/provisioning/src/membership.ts:49 |  | implemented |
| CU-125 | create-user-hybrid/backend/services/adService.js:163 | `secureLdapClient`: conexión directa por LDAP con StartTLS y cuenta de enlace; V8 lee AD con PowerShell sobre el servidor Windows (ADR 0010, lectura por LDAPS diferida) | drop | eng |  |  | dropped |
| CU-126 | create-user-hybrid/backend/services/adService.js:180 | `canUseLdapBind`: conexión directa por LDAP con StartTLS y cuenta de enlace; V8 lee AD con PowerShell sobre el servidor Windows (ADR 0010, lectura por LDAPS diferida) | drop | eng |  |  | dropped |
| CU-127 | create-user-hybrid/backend/services/adService.js:183 | `psArray`: lectura por PowerShell, convierte la salida y avisa si el nombre es ambiguo; V8 busca por usuario o UPN, que son únicos, y la persona elige de la lista de búsqueda | improve | eng | packages/directory/src/active-directory.ts:60 |  | implemented |
| CU-128 | create-user-hybrid/backend/services/adService.js:189 | `psUser`: lectura por PowerShell, convierte la salida y avisa si el nombre es ambiguo; V8 busca por usuario o UPN, que son únicos, y la persona elige de la lista de búsqueda | improve | eng | packages/directory/src/active-directory.ts:60 |  | implemented |
| CU-129 | create-user-hybrid/backend/services/adService.js:213 | `psActiveUsers`: lectura por PowerShell, convierte la salida y avisa si el nombre es ambiguo; V8 busca por usuario o UPN, que son únicos, y la persona elige de la lista de búsqueda | improve | eng | packages/directory/src/active-directory.ts:60 |  | implemented |
| CU-130 | create-user-hybrid/backend/services/adService.js:219 | `ambiguousUser`: lectura por PowerShell, convierte la salida y avisa si el nombre es ambiguo; V8 busca por usuario o UPN, que son únicos, y la persona elige de la lista de búsqueda | improve | eng | packages/directory/src/active-directory.ts:60 |  | implemented |
| CU-131 | create-user-hybrid/backend/services/adService.js:224 | `psOneUser`: lectura por PowerShell, convierte la salida y avisa si el nombre es ambiguo; V8 busca por usuario o UPN, que son únicos, y la persona elige de la lista de búsqueda | improve | eng | packages/directory/src/active-directory.ts:60 |  | implemented |
| CU-132 | create-user-hybrid/backend/services/adService.js:239 | `withClient`: conexión directa por LDAP con StartTLS y cuenta de enlace; V8 lee AD con PowerShell sobre el servidor Windows (ADR 0010, lectura por LDAPS diferida) | drop | eng |  |  | dropped |
| CU-133 | create-user-hybrid/backend/services/adService.js:258 | `status`: estado de AD: modo de lectura y dominios de alias; V8 lo muestra en Salud | improve | eng | modules/provisioning/src/api.ts:133 |  | implemented |
| CU-134 | create-user-hybrid/backend/services/adService.js:270 | `activeUsers`: usuarios activos de AD con caché de 2 minutos, sin cuentas deshabilitadas; V8 lee personas parecidas del departamento con límite 2000 y avisa si hay más | improve | eng | packages/directory/src/active-directory.ts:82 |  | implemented |
| CU-135 | create-user-hybrid/backend/services/adService.js:279 | `readActiveUsers`: usuarios activos de AD con caché de 2 minutos, sin cuentas deshabilitadas; V8 lee personas parecidas del departamento con límite 2000 y avisa si hay más | improve | eng | packages/directory/src/active-directory.ts:82 |  | implemented |
| CU-136 | create-user-hybrid/backend/services/adService.js:305 | `searchUsers`: busca usuarios por nombre, usuario o UPN (máx. 25) | improve | eng | packages/directory/src/active-directory.ts:56 |  | implemented |
| CU-137 | create-user-hybrid/backend/services/adService.js:330 | `userBySam`: lee un usuario con grupos directos y heredados, SID y grupo primario | improve | eng | packages/directory/src/active-directory.ts:110 |  | implemented |
| CU-138 | create-user-hybrid/backend/services/adService.js:401 | `existingTargetUser`: comprueba si el usuario o el UPN ya existen (solo coincidencia exacta) | improve | eng | modules/provisioning/src/api.ts:325 |  | implemented |
| CU-139 | create-user-hybrid/backend/services/adService.js:422 | `scopes`: listas encadenadas de departamentos, oficinas y cargos | improve | eng | modules/provisioning/src/recommend.ts:75 |  | implemented |
| CU-140 | create-user-hybrid/backend/services/adService.js:432 | `searchGroups`: busca grupos por nombre con tipo y adminCount | improve | eng | packages/directory/src/active-directory.ts:69 |  | implemented |
| CU-141 | create-user-hybrid/backend/services/adService.js:459 | `groupsByDn`: lee la protección de grupos concretos; lo que AD no devuelve queda sin confirmar | improve | eng | packages/directory/src/active-directory.ts:73 |  | implemented |
| CU-142 | create-user-hybrid/backend/services/adService.js:476 | `proxyAddresses`: arma los alias de correo con los dominios del modelo y conserva cuál es el principal; sin modelo usa el dominio configurado | improve | eng | packages/directory/src/naming.ts:46 |  | implemented |
| CU-143 | create-user-hybrid/backend/services/adService.js:503 | `asciiJson`: escapa texto no ASCII para pasarlo al script; V8 envía JSON en base64 por la entrada estándar | drop | eng |  |  | dropped |
| CU-144 | create-user-hybrid/backend/services/adService.js:505 | `createUser`: crea la cuenta con la credencial del operador, datos por la entrada estándar y marca de cuenta creada; si falla la comprobación posterior queda "creada sin verificar" | improve | eng | packages/directory/src/active-directory.ts:94 |  | implemented |
| CU-145 | create-user-hybrid/backend/services/adService.js:523 | `addGroups`: agrega a los grupos con la credencial del operador | improve | eng | packages/directory/src/active-directory.ts:121 |  | implemented |
| CU-146 | create-user-hybrid/backend/services/adService.js:532 | `writeCredential`: ayudas internas de credenciales y respuesta de scripts | drop | eng |  |  | dropped |
| CU-147 | create-user-hybrid/backend/services/adService.js:539 | `parseScriptObject`: ayudas internas de credenciales y respuesta de scripts | drop | eng |  |  | dropped |
| CU-148 | create-user-hybrid/backend/services/adService.js:547 | `membershipState`: lee el estado de una membresía antes de cambiarla | improve | eng | packages/directory/src/active-directory.ts:110 |  | implemented |
| CU-149 | create-user-hybrid/backend/services/adService.js:557 | `addGroupMember`: agrega una membresía y exige confirmación de AD | improve | eng | packages/directory/src/active-directory.ts:121 |  | implemented |
| CU-150 | create-user-hybrid/backend/services/adService.js:567 | `removeGroupMember`: quita una membresía; distingue "la cuenta de administrador no tiene permiso en ese grupo" | improve | eng | packages/directory/src/active-directory.ts:116 |  | implemented |
| CU-151 | create-user-hybrid/backend/services/adService.js:584 | `friendlyLdapError`: traduce códigos de error de AD (cuenta bloqueada, expirada, deshabilitada, contraseña) | improve | eng | packages/directory/src/active-directory.ts:17 |  | implemented |
| CU-152 | create-user-hybrid/backend/services/adService.js:590 | `searchOUs`: busca unidades organizativas por nombre o DN (máx. 100) | improve | eng | packages/directory/src/active-directory.ts:78 |  | implemented |
| CU-153 | create-user-hybrid/backend/services/adService.js:610 | `assertAllowedAdminUsername`: patrón opcional del nombre de la cuenta de administrador de AD (variable CREATE_USER_HYBRID_AD_USERNAME_PATTERN): solo deja usar cuentas con ese nombre, por ejemplo las que terminan en admin; V8 acepta cualquier cuenta que AD valide. Propongo agregar el patrón como ajuste, vacío por defecto | improve | ask | modules/provisioning/src/api.ts:381 |  | read |
| CU-154 | create-user-hybrid/backend/services/adService.js:621 | `validateCredentials`: valida usuario y contraseña de AD, rechaza contraseña vacía y distingue credencial rechazada de servidor caído | improve | eng | packages/directory/src/active-directory.ts:52 |  | implemented |
| CU-155 | create-user-hybrid/backend/services/auditService.js:20 | `defaultCategory`: clasifica cada acción como del operador, de la nube, vista previa o sistema; V8 la separa en personas y automática | improve | eng | modules/provisioning/src/health-api.ts:25 |  | implemented |
| CU-156 | create-user-hybrid/backend/services/auditService.js:49 | `isLowLevel`: oculta el ruido de bajo nivel en la auditoría; V8 solo registra acciones con sentido | improve | eng | modules/provisioning/src/health-api.ts:25 |  | implemented |
| CU-157 | create-user-hybrid/backend/services/auditService.js:65 | `hasMeaningfulAction`: decide qué sesiones valen la pena mostrar (parte del agrupado por sesión de NT/CU-037) | drop | eng |  |  | dropped |
| CU-158 | create-user-hybrid/backend/services/auditService.js:97 | `actionLabel`: nombre legible de cada acción de auditoría; V8 las traduce al idioma de la persona | improve | eng | modules/provisioning/src/web/activity.tsx:41 |  | implemented |
| CU-159 | create-user-hybrid/backend/services/auditService.js:103 | `actor`: quién hizo la acción (cuenta de Microsoft, de AD o de la plataforma); V8 registra la cuenta de la plataforma | improve | eng | modules/provisioning/src/health-api.ts:25 |  | implemented |
| CU-160 | create-user-hybrid/backend/services/auditService.js:119 | `normalizeActor`: quién hizo la acción (cuenta de Microsoft, de AD o de la plataforma); V8 registra la cuenta de la plataforma | improve | eng | modules/provisioning/src/health-api.ts:25 |  | implemented |
| CU-161 | create-user-hybrid/backend/services/auditService.js:125 | `sessionId`: identificador de sesión de aprovisionamiento enviado por el navegador; V8 usa el identificador de la petición | drop | eng |  |  | dropped |
| CU-162 | create-user-hybrid/backend/services/auditService.js:131 | `rowToRecord`: guarda cada acción con actor, objetivo, resultado, identificador de petición y datos sin secretos; V8 usa el registro de auditoría de la plataforma | improve | eng | modules/provisioning/src/health-api.ts:25 |  | implemented |
| CU-163 | create-user-hybrid/backend/services/auditService.js:151 | `record`: guarda cada acción con actor, objetivo, resultado, identificador de petición y datos sin secretos; V8 usa el registro de auditoría de la plataforma | improve | eng | modules/provisioning/src/health-api.ts:25 |  | implemented |
| CU-164 | create-user-hybrid/backend/services/auditService.js:176 | `clampLimit`: límite de filas de V7 | drop | eng |  |  | dropped |
| CU-165 | create-user-hybrid/backend/services/auditService.js:180 | `list`: lista de auditoría por categoría | improve | eng | modules/provisioning/src/health-api.ts:25 |  | implemented |
| CU-166 | create-user-hybrid/backend/services/auditService.js:192 | `listSessions`: agrupa por sesión de trabajo (sigue lo que se decida en CU-037) | drop | eng |  |  | dropped |
| CU-167 | create-user-hybrid/backend/services/auditService.js:230 | `summary`: resumen: operador activo, última conexión de AD y Microsoft y última sesión; V8 muestra 30 días de solicitudes y cambios y la última persona | improve | eng | modules/provisioning/src/health-api.ts:25 |  | implemented |
| CU-168 | create-user-hybrid/backend/services/cloudService.js:20 | `logBackgroundError`: registro de errores de tareas de fondo; V8 usa el registro de la plataforma | drop | eng |  |  | dropped |
| CU-169 | create-user-hybrid/backend/services/cloudService.js:30 | `isInfoOnly`: dinámicos (solo informativos) y los que Microsoft puede cambiar (Microsoft 365 y seguridad) se distinguen; el resto lo hace Exchange | improve | eng | modules/provisioning/src/cloud-read.ts:10 |  | implemented |
| CU-170 | create-user-hybrid/backend/services/cloudService.js:34 | `isGraphManageable`: dinámicos (solo informativos) y los que Microsoft puede cambiar (Microsoft 365 y seguridad) se distinguen; el resto lo hace Exchange | improve | eng | modules/provisioning/src/cloud-read.ts:10 |  | implemented |
| CU-171 | create-user-hybrid/backend/services/cloudService.js:41 | `itemLabel`: etiqueta de cada elemento y avance de la tarea (total, hechos, fallidos, esperando, omitidos); V8 guarda cada elemento con su estado y lo muestra en el detalle | improve | eng | modules/provisioning/src/job.ts:128 |  | implemented |
| CU-172 | create-user-hybrid/backend/services/cloudService.js:44 | `progress`: etiqueta de cada elemento y avance de la tarea (total, hechos, fallidos, esperando, omitidos); V8 guarda cada elemento con su estado y lo muestra en el detalle | improve | eng | modules/provisioning/src/job.ts:128 |  | implemented |
| CU-173 | create-user-hybrid/backend/services/cloudService.js:47 | `withRuntime`: etiqueta de cada elemento y avance de la tarea (total, hechos, fallidos, esperando, omitidos); V8 guarda cada elemento con su estado y lo muestra en el detalle | improve | eng | modules/provisioning/src/job.ts:128 |  | implemented |
| CU-174 | create-user-hybrid/backend/services/cloudService.js:55 | `appliedKeys`: etiqueta de cada elemento y avance de la tarea (total, hechos, fallidos, esperando, omitidos); V8 guarda cada elemento con su estado y lo muestra en el detalle | improve | eng | modules/provisioning/src/job.ts:128 |  | implemented |
| CU-175 | create-user-hybrid/backend/services/cloudService.js:60 | `exchangeCommandFor`: no se repite lo que ya se aplicó en un intento anterior | improve | eng | modules/provisioning/src/job.ts:128 |  | implemented |
| CU-176 | create-user-hybrid/backend/services/cloudService.js:67 | `assertExchangeBypass`: comando de Exchange, comprobación de "saltar el administrador del grupo" y su registro; V8 aplica por la conexión de Exchange con su script fijo | drop | eng |  |  | dropped |
| CU-177 | create-user-hybrid/backend/services/cloudService.js:76 | `logExchangeCommand`: comando de Exchange, comprobación de "saltar el administrador del grupo" y su registro; V8 aplica por la conexión de Exchange con su script fijo | drop | eng |  |  | dropped |
| CU-178 | create-user-hybrid/backend/services/cloudService.js:95 | `logExchangePowerShell`: comando de Exchange, comprobación de "saltar el administrador del grupo" y su registro; V8 aplica por la conexión de Exchange con su script fijo | drop | eng |  |  | dropped |
| CU-179 | create-user-hybrid/backend/services/cloudService.js:112 | `exoPowerShellOptions`: opciones de PowerShell para Exchange, descubrimiento de la organización y lectura de la respuesta en JSON; V8 las guarda en Ajustes y usa los scripts incluidos | improve | eng | modules/provisioning/src/mailbox-sync.ts:46 |  | implemented |
| CU-180 | create-user-hybrid/backend/services/cloudService.js:115 | `discoverExchangeOrganization`: opciones de PowerShell para Exchange, descubrimiento de la organización y lectura de la respuesta en JSON; V8 las guarda en Ajustes y usa los scripts incluidos | improve | eng | modules/provisioning/src/mailbox-sync.ts:46 |  | implemented |
| CU-181 | create-user-hybrid/backend/services/cloudService.js:118 | `psArray`: opciones de PowerShell para Exchange, descubrimiento de la organización y lectura de la respuesta en JSON; V8 las guarda en Ajustes y usa los scripts incluidos | improve | eng | modules/provisioning/src/mailbox-sync.ts:46 |  | implemented |
| CU-182 | create-user-hybrid/backend/services/cloudService.js:124 | `sharedMailboxPermissionScriptHash`: huella del script de permisos de buzones: si cambia, se vuelve a sincronizar; V8 vuelve a sincronizar por antigüedad y por una sincronización a mano | improve | eng | modules/provisioning/src/mailbox-sync.ts:39 |  | implemented |
| CU-183 | create-user-hybrid/backend/services/cloudService.js:129 | `sharedMailboxPermissionDiagnostics`: diagnóstico del script de permisos (filas leídas, descartadas, motivos); V8 guarda el resultado y los buzones no leídos | improve | eng | modules/provisioning/src/mailbox-sync.ts:46 |  | implemented |
| CU-184 | create-user-hybrid/backend/services/cloudService.js:200 | `readSharedMailboxPermissionDiagnostics`: diagnóstico del script de permisos (filas leídas, descartadas, motivos); V8 guarda el resultado y los buzones no leídos | improve | eng | modules/provisioning/src/mailbox-sync.ts:46 |  | implemented |
| CU-185 | create-user-hybrid/backend/services/cloudService.js:208 | `preview`: diagnóstico del script de permisos (filas leídas, descartadas, motivos); V8 guarda el resultado y los buzones no leídos | improve | eng | modules/provisioning/src/mailbox-sync.ts:46 |  | implemented |
| CU-186 | create-user-hybrid/backend/services/cloudService.js:211 | `logSharedMailboxFullAccessSkipped`: registro de que se omitió la lectura de acceso total | drop | eng |  |  | dropped |
| CU-187 | create-user-hybrid/backend/services/cloudService.js:224 | `shouldReadSharedMailboxPermissions`: interruptores y tiempo de lectura de buzones compartidos (30 s hasta 120 s); V8 la lectura va en Ajustes y la sincronización tiene su propio tiempo | improve | eng | modules/provisioning/src/mailbox-sync.ts:16 |  | implemented |
| CU-188 | create-user-hybrid/backend/services/cloudService.js:227 | `shouldReadSharedMailboxSendAs`: interruptores y tiempo de lectura de buzones compartidos (30 s hasta 120 s); V8 la lectura va en Ajustes y la sincronización tiene su propio tiempo | improve | eng | modules/provisioning/src/mailbox-sync.ts:16 |  | implemented |
| CU-189 | create-user-hybrid/backend/services/cloudService.js:230 | `sharedMailboxReadTimeoutMs`: interruptores y tiempo de lectura de buzones compartidos (30 s hasta 120 s); V8 la lectura va en Ajustes y la sincronización tiene su propio tiempo | improve | eng | modules/provisioning/src/mailbox-sync.ts:16 |  | implemented |
| CU-190 | create-user-hybrid/backend/services/cloudService.js:236 | `templateMemberships`: grupos de la nube de la plantilla: se omiten los de seguridad sin correo y los informativos; si Microsoft falla se avisa sin parar la pantalla | improve | eng | modules/provisioning/src/cloud-read.ts:35 |  | implemented |
| CU-191 | create-user-hybrid/backend/services/cloudService.js:278 | `sharedMailboxTemplateMemberships`: buzones compartidos de la plantilla se leen de la caché y se avisa si está cargando, vieja, atascada o falló, mostrando la anterior; V8 los muestra con estado listo, vieja o fallida | improve | eng | modules/provisioning/src/mailbox.ts:43 |  | implemented |
| CU-192 | create-user-hybrid/backend/services/cloudService.js:427 | `debugCloudTemplateUser`: pantalla de diagnóstico de un usuario de plantilla de V7 (coincidencias, claves de identidad) | drop | eng |  |  | dropped |
| CU-193 | create-user-hybrid/backend/services/cloudService.js:485 | `exoStdinOptions`: argumentos de la conexión de Exchange (certificado de aplicación, organización); V8 los guarda en Ajustes y secretos | improve | eng | modules/provisioning/src/mailbox-sync.ts:16 |  | implemented |
| CU-194 | create-user-hybrid/backend/services/cloudService.js:488 | `exoArgs`: argumentos de la conexión de Exchange (certificado de aplicación, organización); V8 los guarda en Ajustes y secretos | improve | eng | modules/provisioning/src/mailbox-sync.ts:16 |  | implemented |
| CU-195 | create-user-hybrid/backend/services/cloudService.js:495 | `holdSimulatedTask`: en simulación una tarea queda "pendiente de revisión" sin escribir; V8 no corre tareas si el modo no es real | improve | eng | modules/provisioning/src/job.ts:134 |  | implemented |
| CU-196 | create-user-hybrid/backend/services/cloudService.js:499 | `applyPendingTask`: aplica una tarea: grupos de Microsoft por referencia y Exchange por script, uno por uno, con avance, "ya era miembro" como hecho, error permanente o temporal, y estado final completado, parcial o falló; V8 separa grupos de la nube (25 por vuelta) y de Exchange (40 por vuelta, una conexión por cuenta) | improve | eng | modules/provisioning/src/job.ts:128 |  | implemented |
| CU-197 | create-user-hybrid/backend/services/cloudService.js:684 | `syncSharedMailboxCatalog`: sincroniza catálogo y permisos de buzones compartidos con un solo trabajo a la vez, tiempo límite de 5 y 10 minutos y bloqueo viejo que se libera; V8 hace una sola sincronización con tiempo de atasco de 40 minutos | improve | eng | modules/provisioning/src/mailbox-sync.ts:46 |  | implemented |
| CU-198 | create-user-hybrid/backend/services/cloudService.js:766 | `syncSharedMailboxPermissionCache`: sincroniza catálogo y permisos de buzones compartidos con un solo trabajo a la vez, tiempo límite de 5 y 10 minutos y bloqueo viejo que se libera; V8 hace una sola sincronización con tiempo de atasco de 40 minutos | improve | eng | modules/provisioning/src/mailbox-sync.ts:46 |  | implemented |
| CU-199 | create-user-hybrid/backend/services/cloudService.js:979 | `maybeStartSharedMailboxPermissionCacheSync`: sincroniza solo si falta o está vieja, sin repetir si ya corre | improve | eng | modules/provisioning/src/mailbox-sync.ts:39 |  | implemented |
| CU-200 | create-user-hybrid/backend/services/cloudService.js:1070 | `maybeStartSharedMailboxCatalogSync`: sincroniza solo si falta o está vieja, sin repetir si ya corre | improve | eng | modules/provisioning/src/mailbox-sync.ts:39 |  | implemented |
| CU-201 | create-user-hybrid/backend/services/cloudService.js:1108 | `logCloudApply`: registro de cada elemento aplicado; V8 deja el estado en la tarea y la auditoría | drop | eng |  |  | dropped |
| CU-202 | create-user-hybrid/backend/services/cloudService.js:1124 | `isAlreadyMemberError`: reconoce "ya era miembro", falta de permisos en Exchange (RBAC) y errores temporales o permanentes de Exchange | improve | eng | modules/provisioning/src/service.ts:82 |  | implemented |
| CU-203 | create-user-hybrid/backend/services/cloudService.js:1127 | `isExchangeRoleError`: reconoce "ya era miembro", falta de permisos en Exchange (RBAC) y errores temporales o permanentes de Exchange | improve | eng | modules/provisioning/src/service.ts:82 |  | implemented |
| CU-204 | create-user-hybrid/backend/services/cloudService.js:1130 | `classifyExchangeError`: reconoce "ya era miembro", falta de permisos en Exchange (RBAC) y errores temporales o permanentes de Exchange | improve | eng | modules/provisioning/src/service.ts:82 |  | implemented |
| CU-205 | create-user-hybrid/backend/services/cloudService.js:1133 | `isExchangeTransientError`: reconoce "ya era miembro", falta de permisos en Exchange (RBAC) y errores temporales o permanentes de Exchange | improve | eng | modules/provisioning/src/service.ts:82 |  | implemented |
| CU-206 | create-user-hybrid/backend/services/cloudService.js:1136 | `queue`: encola los elementos esperando que la cuenta llegue a la nube | improve | eng | modules/provisioning/src/tasks.ts:11 |  | implemented |
| CU-207 | create-user-hybrid/backend/services/cloudService.js:1139 | `createPendingTask`: encola los elementos esperando que la cuenta llegue a la nube | improve | eng | modules/provisioning/src/tasks.ts:11 |  | implemented |
| CU-208 | create-user-hybrid/backend/services/cloudService.js:1148 | `retryPending`: un reintento a mano por tarea sin correr dos veces; "usuario aún no está en Entra" vuelve a esperar | improve | eng | modules/provisioning/src/api.ts:472 |  | implemented |
| CU-209 | create-user-hybrid/backend/services/cloudService.js:1157 | `retryPendingClaimed`: un reintento a mano por tarea sin correr dos veces; "usuario aún no está en Entra" vuelve a esperar | improve | eng | modules/provisioning/src/api.ts:472 |  | implemented |
| CU-210 | create-user-hybrid/backend/services/cloudService.js:1167 | `isUserNotFound`: "el usuario no existe aún" se trata como esperar | improve | eng | packages/directory/src/graph.ts:208 |  | implemented |
| CU-211 | create-user-hybrid/backend/services/cloudService.js:1178 | `nextRetryAt`: reintentos a los 30 s, 1, 2, 5 y 10 minutos; V8 hasta 12 intentos desde 5 minutos duplicando hasta 6 horas | improve | eng | modules/provisioning/src/job.ts:128 |  | implemented |
| CU-212 | create-user-hybrid/backend/services/cloudService.js:1183 | `applyMemberships`: aplicar membresías encola una tarea de espera | improve | eng | modules/provisioning/src/tasks.ts:11 |  | implemented |
| CU-213 | create-user-hybrid/backend/services/cloudWorkerService.js:7 | `status`: estado del trabajador V7; V8 usa colas y tareas programadas | drop | eng |  |  | dropped |
| CU-214 | create-user-hybrid/backend/services/exchangeMembershipAdapter.js:37 | `featureFlags`: Exchange siempre solo lectura en la revisión; las escrituras de Exchange solo las hace la creación de cuentas y solo con el interruptor encendido en Ajustes | improve | eng | modules/provisioning/src/job.ts:153 |  | implemented |
| CU-215 | create-user-hybrid/backend/services/exchangeMembershipAdapter.js:50 | `exchangeConfiguration`: configuración de Exchange: inquilino, aplicación, certificado y organización; V8 la guarda en Ajustes (sin identidad aparte para la revisión, porque la revisión no escribe en Exchange) | improve | eng | modules/provisioning/src/api.ts:145 |  | implemented |
| CU-216 | create-user-hybrid/backend/services/exchangeMembershipAdapter.js:74 | `requireManualConfiguration`: configuración de Exchange: inquilino, aplicación, certificado y organización; V8 la guarda en Ajustes (sin identidad aparte para la revisión, porque la revisión no escribe en Exchange) | improve | eng | modules/provisioning/src/api.ts:145 |  | implemented |
| CU-217 | create-user-hybrid/backend/services/exchangeMembershipAdapter.js:87 | `requireWorkerConfiguration`: configuración de Exchange: inquilino, aplicación, certificado y organización; V8 la guarda en Ajustes (sin identidad aparte para la revisión, porque la revisión no escribe en Exchange) | improve | eng | modules/provisioning/src/api.ts:145 |  | implemented |
| CU-218 | create-user-hybrid/backend/services/exchangeMembershipAdapter.js:99 | `exoArgs`: argumentos de la conexión de Exchange y clave del certificado por entrada estándar; V8 usa certificado del almacén de la cuenta del servicio y no guarda su clave | improve | eng | packages/directory/src/exchange.ts:40 |  | implemented |
| CU-219 | create-user-hybrid/backend/services/exchangeMembershipAdapter.js:107 | `exoStdinOptions`: argumentos de la conexión de Exchange y clave del certificado por entrada estándar; V8 usa certificado del almacén de la cuenta del servicio y no guarda su clave | improve | eng | packages/directory/src/exchange.ts:40 |  | implemented |
| CU-220 | create-user-hybrid/backend/services/exchangeMembershipAdapter.js:114 | `powerShellOptions`: ubicación de PowerShell 7 para Exchange; V8 la busca en el servidor y la configura una vez | improve | eng | modules/provisioning/src/health.ts:20 |  | implemented |
| CU-221 | create-user-hybrid/backend/services/exchangeMembershipAdapter.js:124 | `discoverOrganization`: descubre la organización de Exchange; V8 la pide en Ajustes | improve | eng | modules/provisioning/src/api.ts:145 |  | implemented |
| CU-222 | create-user-hybrid/backend/services/exchangeMembershipAdapter.js:136 | `permissionFor`: permisos de buzones (acceso total, enviar como, enviar en nombre) y miembro de lista, con validación del tipo | improve | eng | packages/directory/src/exchange.ts:9 |  | implemented |
| CU-223 | create-user-hybrid/backend/services/exchangeMembershipAdapter.js:145 | `normalizeContext`: permisos de buzones (acceso total, enviar como, enviar en nombre) y miembro de lista, con validación del tipo | improve | eng | packages/directory/src/exchange.ts:9 |  | implemented |
| CU-224 | create-user-hybrid/backend/services/exchangeMembershipAdapter.js:186 | `classifyAuthority`: rechaza lo sincronizado desde AD, dinámico, heredado, por grupo, propio, con denegación o sin metadatos; V8 no cambia Exchange fuera de las listas y buzones nuevos de una cuenta | improve | eng | packages/directory/src/exchange.ts:20 |  | implemented |
| CU-225 | create-user-hybrid/backend/services/exchangeMembershipAdapter.js:199 | `flagAllows`: permiso de escritura manual de Exchange por interruptor; las escrituras manuales de Exchange no están permitidas | drop | eng |  |  | dropped |
| CU-226 | create-user-hybrid/backend/services/exchangeMembershipAdapter.js:207 | `canApply`: permiso de escritura manual de Exchange por interruptor; las escrituras manuales de Exchange no están permitidas | drop | eng |  |  | dropped |
| CU-227 | create-user-hybrid/backend/services/exchangeMembershipAdapter.js:214 | `canonicalState`: huella del estado de Exchange para cambios manuales; V8 no cambia Exchange a mano | drop | eng |  |  | dropped |
| CU-228 | create-user-hybrid/backend/services/exchangeMembershipAdapter.js:233 | `computeFingerprint`: huella del estado de Exchange para cambios manuales; V8 no cambia Exchange a mano | drop | eng |  |  | dropped |
| CU-229 | create-user-hybrid/backend/services/exchangeMembershipAdapter.js:238 | `safePreview`: recorta y oculta los datos del error de Exchange antes de mostrarlo | improve | eng | packages/directory/src/exchange.ts:53 |  | implemented |
| CU-230 | create-user-hybrid/backend/services/exchangeMembershipAdapter.js:242 | `technicalError`: recorta y oculta los datos del error de Exchange antes de mostrarlo | improve | eng | packages/directory/src/exchange.ts:53 |  | implemented |
| CU-231 | create-user-hybrid/backend/services/exchangeMembershipAdapter.js:246 | `messageOf`: recorta y oculta los datos del error de Exchange antes de mostrarlo | improve | eng | packages/directory/src/exchange.ts:53 |  | implemented |
| CU-232 | create-user-hybrid/backend/services/exchangeMembershipAdapter.js:250 | `isAlreadyDesiredError`: reconoce "ya era miembro" y falta de rol de la aplicación (RBAC) | improve | eng | modules/provisioning/src/service.ts:82 |  | implemented |
| CU-233 | create-user-hybrid/backend/services/exchangeMembershipAdapter.js:259 | `isRoleError`: reconoce "ya era miembro" y falta de rol de la aplicación (RBAC) | improve | eng | modules/provisioning/src/service.ts:82 |  | implemented |
| CU-234 | create-user-hybrid/backend/services/exchangeMembershipAdapter.js:285 | `authorityRejectionReason`: motivos por los que un permiso de Exchange no se cambia, con su descripción | improve | eng | modules/provisioning/src/service.ts:82 |  | implemented |
| CU-235 | create-user-hybrid/backend/services/exchangeMembershipAdapter.js:293 | `classifyError`: clasifica el error de Exchange (ya existe, administrador del grupo, temporal, no encontrado, comando no permitido, desconocido) | improve | eng | modules/provisioning/src/service.ts:82 |  | implemented |
| CU-236 | create-user-hybrid/backend/services/exchangeMembershipAdapter.js:307 | `structuredOutput`: lee la última línea de la salida como JSON; V8 igual | improve | eng | packages/directory/src/exchange.ts:54 |  | implemented |
| CU-237 | create-user-hybrid/backend/services/exchangeMembershipAdapter.js:322 | `getRecipientReadiness`: prepara y lee si el destinatario ya existe en Exchange; V8 lo trata como "esperar" cuando la cuenta aún no llegó | improve | eng | modules/provisioning/src/job.ts:153 |  | implemented |
| CU-238 | create-user-hybrid/backend/services/exchangeMembershipAdapter.js:332 | `getRecipientReadinessUncached`: prepara y lee si el destinatario ya existe en Exchange; V8 lo trata como "esperar" cuando la cuenta aún no llegó | improve | eng | modules/provisioning/src/job.ts:153 |  | implemented |
| CU-239 | create-user-hybrid/backend/services/exchangeMembershipAdapter.js:367 | `readinessSnapshot`: prueba de preparación de Exchange sin escribir (certificado, lecturas, comandos ofrecidos) con su estado; V8 la tiene en Salud | improve | eng | modules/provisioning/src/health-api.ts:100 |  | implemented |
| CU-240 | create-user-hybrid/backend/services/exchangeMembershipAdapter.js:387 | `probeReadiness`: prueba de preparación de Exchange sin escribir (certificado, lecturas, comandos ofrecidos) con su estado; V8 la tiene en Salud | improve | eng | modules/provisioning/src/health-api.ts:100 |  | implemented |
| CU-241 | create-user-hybrid/backend/services/exchangeMembershipAdapter.js:412 | `resetReadinessForTests`: prueba de preparación de Exchange sin escribir (certificado, lecturas, comandos ofrecidos) con su estado; V8 la tiene en Salud | improve | eng | modules/provisioning/src/health-api.ts:100 |  | implemented |
| CU-242 | create-user-hybrid/backend/services/exchangeMembershipAdapter.js:417 | `itemFor`: arma el elemento y ejecuta el script con tiempo de 5 minutos; V8 usa un script fijo con base64 en la entrada | improve | eng | packages/directory/src/exchange.ts:54 |  | implemented |
| CU-243 | create-user-hybrid/backend/services/exchangeMembershipAdapter.js:428 | `run`: arma el elemento y ejecuta el script con tiempo de 5 minutos; V8 usa un script fijo con base64 en la entrada | improve | eng | packages/directory/src/exchange.ts:54 |  | implemented |
| CU-244 | create-user-hybrid/backend/services/exchangeMembershipAdapter.js:455 | `sanitizeResult`: quita datos internos del resultado | improve | eng | packages/directory/src/exchange.ts:81 |  | implemented |
| CU-245 | create-user-hybrid/backend/services/exchangeMembershipAdapter.js:462 | `getCurrentState`: lee y compara estado de Exchange para cambios manuales; V8 solo escribe lo de una cuenta nueva y confirma por la respuesta del script | drop | eng |  |  | dropped |
| CU-246 | create-user-hybrid/backend/services/exchangeMembershipAdapter.js:477 | `execute`: lee y compara estado de Exchange para cambios manuales; V8 solo escribe lo de una cuenta nueva y confirma por la respuesta del script | drop | eng |  |  | dropped |
| CU-247 | create-user-hybrid/backend/services/exchangeMembershipAdapter.js:527 | `add`: agrega o quita en Exchange con resultado verificado, pendiente o incierto; V8 devuelve hecho, esperar o rechazado y reintenta | improve | eng | packages/directory/src/exchange.ts:81 |  | implemented |
| CU-248 | create-user-hybrid/backend/services/exchangeMembershipAdapter.js:528 | `remove`: agrega o quita en Exchange con resultado verificado, pendiente o incierto; V8 devuelve hecho, esperar o rechazado y reintenta | improve | eng | packages/directory/src/exchange.ts:81 |  | implemented |
| CU-249 | create-user-hybrid/backend/services/exchangeMembershipAdapter.js:529 | `verifyDesiredState`: agrega o quita en Exchange con resultado verificado, pendiente o incierto; V8 devuelve hecho, esperar o rechazado y reintenta | improve | eng | packages/directory/src/exchange.ts:81 |  | implemented |
| CU-250 | create-user-hybrid/backend/services/exchangeMembershipAdapter.js:536 | `commandFor`: agrega o quita en Exchange con resultado verificado, pendiente o incierto; V8 devuelve hecho, esperar o rechazado y reintenta | improve | eng | packages/directory/src/exchange.ts:81 |  | implemented |
| CU-251 | create-user-hybrid/backend/services/exchangeOnlineService.js:4 | `isExchangeManaged`: decide si un objeto pertenece a Exchange | improve | eng | modules/provisioning/src/model.ts:67 |  | implemented |
| CU-252 | create-user-hybrid/backend/services/graphService.js:6 | `graph`: llamada a Microsoft Graph con tiempo límite, error con código y mensaje sin secretos, y simulación que no escribe; V8 usa un cliente con token de aplicación | improve | eng | packages/directory/src/graph.ts:73 |  | implemented |
| CU-253 | create-user-hybrid/backend/services/graphService.js:37 | `appOnlyGraph`: llamada a Microsoft Graph con tiempo límite, error con código y mensaje sin secretos, y simulación que no escribe; V8 usa un cliente con token de aplicación | improve | eng | packages/directory/src/graph.ts:73 |  | implemented |
| CU-254 | create-user-hybrid/backend/services/graphService.js:46 | `collectPages`: lee todas las páginas de una lista con tope de 25 páginas y falla si hay más, para no mostrar una lista incompleta; V8 junta las páginas con su propio tope | improve | eng | packages/directory/src/graph.ts:125 |  | implemented |
| CU-255 | create-user-hybrid/backend/services/graphService.js:60 | `graphPages`: lee todas las páginas de una lista con tope de 25 páginas y falla si hay más, para no mostrar una lista incompleta; V8 junta las páginas con su propio tope | improve | eng | packages/directory/src/graph.ts:125 |  | implemented |
| CU-256 | create-user-hybrid/backend/services/graphService.js:63 | `appOnlyGraphPages`: lee todas las páginas de una lista con tope de 25 páginas y falla si hay más, para no mostrar una lista incompleta; V8 junta las páginas con su propio tope | improve | eng | packages/directory/src/graph.ts:125 |  | implemented |
| CU-257 | create-user-hybrid/backend/services/graphService.js:66 | `escapeId`: escapa un identificador para la dirección; V8 lo codifica y exige formato GUID | improve | eng | packages/directory/src/graph.ts:173 |  | implemented |
| CU-258 | create-user-hybrid/backend/services/graphService.js:69 | `classifyGroupType`: tipo de grupo: Microsoft 365, seguridad con correo, lista de distribución o seguridad | improve | eng | modules/provisioning/src/membership.ts:101 |  | implemented |
| CU-259 | create-user-hybrid/backend/services/graphService.js:77 | `classifyGraphError`: clasifica el error de Graph: ya era miembro, permisos insuficientes, autorización, temporal (429/5xx) o rechazo; V8 distingue hecho, esperar y rechazado | improve | eng | packages/directory/src/graph.ts:194 |  | implemented |
| CU-260 | create-user-hybrid/backend/services/graphService.js:102 | `graphPathNode`: ruta de herencia de un grupo heredado hasta un grupo directo, con tope de nodos y profundidad; V8 pregunta por cada grupo directo (hasta 40, de 5 en 5, con límite de tiempo) y solo explica | improve | eng | packages/directory/src/graph.ts:125 |  | implemented |
| CU-261 | create-user-hybrid/backend/services/graphService.js:106 | `resolveGroupInheritancePaths`: ruta de herencia de un grupo heredado hasta un grupo directo, con tope de nodos y profundidad; V8 pregunta por cada grupo directo (hasta 40, de 5 en 5, con límite de tiempo) y solo explica | improve | eng | packages/directory/src/graph.ts:125 |  | implemented |
| CU-262 | create-user-hybrid/backend/services/graphService.js:163 | `userMemberships`: grupos de la nube del usuario para la plantilla de otro usuario (solo Microsoft 365 y con correo) | improve | eng | modules/provisioning/src/cloud-read.ts:35 |  | implemented |
| CU-263 | create-user-hybrid/backend/services/graphService.js:180 | `user`: lecturas de usuario, perfil propio, usuarios y grupos de prueba para comprobar la conexión; V8 la comprueba en Salud | improve | eng | modules/provisioning/src/health-api.ts:51 |  | implemented |
| CU-264 | create-user-hybrid/backend/services/graphService.js:183 | `me`: lecturas de usuario, perfil propio, usuarios y grupos de prueba para comprobar la conexión; V8 la comprueba en Salud | improve | eng | modules/provisioning/src/health-api.ts:51 |  | implemented |
| CU-265 | create-user-hybrid/backend/services/graphService.js:186 | `users`: lecturas de usuario, perfil propio, usuarios y grupos de prueba para comprobar la conexión; V8 la comprueba en Salud | improve | eng | modules/provisioning/src/health-api.ts:51 |  | implemented |
| CU-266 | create-user-hybrid/backend/services/graphService.js:189 | `groups`: lecturas de usuario, perfil propio, usuarios y grupos de prueba para comprobar la conexión; V8 la comprueba en Salud | improve | eng | modules/provisioning/src/health-api.ts:51 |  | implemented |
| CU-267 | create-user-hybrid/backend/services/graphService.js:192 | `searchGroups`: búsqueda de grupos por nombre (hasta 25) sin escribir; V8 pide al menos 2 letras | improve | eng | packages/directory/src/graph.ts:182 |  | implemented |
| CU-268 | create-user-hybrid/backend/services/graphService.js:195 | `searchGroupsAppOnly`: búsqueda de grupos por nombre (hasta 25) sin escribir; V8 pide al menos 2 letras | improve | eng | packages/directory/src/graph.ts:182 |  | implemented |
| CU-269 | create-user-hybrid/backend/services/graphService.js:198 | `searchGroupsWith`: búsqueda de grupos por nombre (hasta 25) sin escribir; V8 pide al menos 2 letras | improve | eng | packages/directory/src/graph.ts:182 |  | implemented |
| CU-270 | create-user-hybrid/backend/services/graphService.js:222 | `groupRefusal`: un grupo de la nube se rechaza si no se encuentra, es ambiguo, puede tener roles de directorio, es dinámico, está sincronizado desde AD o necesita Exchange | improve | eng | modules/provisioning/src/membership.ts:101 |  | implemented |
| CU-271 | create-user-hybrid/backend/services/graphService.js:228 | `writableGroup`: un grupo de la nube se rechaza si no se encuentra, es ambiguo, puede tener roles de directorio, es dinámico, está sincronizado desde AD o necesita Exchange | improve | eng | modules/provisioning/src/membership.ts:101 |  | implemented |
| CU-272 | create-user-hybrid/backend/services/graphService.js:250 | `addMember`: agrega al usuario a un grupo por referencia; el que ya era miembro cuenta como hecho | improve | eng | packages/directory/src/graph.ts:208 |  | implemented |
| CU-273 | create-user-hybrid/backend/services/graphService.js:257 | `addMemberReference`: agrega al usuario a un grupo por referencia; el que ya era miembro cuenta como hecho | improve | eng | packages/directory/src/graph.ts:208 |  | implemented |
| CU-274 | create-user-hybrid/backend/services/graphService.js:265 | `graphMembershipState`: lee si el usuario es miembro directo o heredado de un grupo antes y después de escribir | improve | eng | packages/directory/src/graph.ts:125 |  | implemented |
| CU-275 | create-user-hybrid/backend/services/graphService.js:268 | `referenceExists`: lee si el usuario es miembro directo o heredado de un grupo antes y después de escribir | improve | eng | packages/directory/src/graph.ts:125 |  | implemented |
| CU-276 | create-user-hybrid/backend/services/graphService.js:277 | `addMemberAppOnly`: lee si el usuario es miembro directo o heredado de un grupo antes y después de escribir | improve | eng | packages/directory/src/graph.ts:125 |  | implemented |
| CU-277 | create-user-hybrid/backend/services/graphService.js:281 | `removeMemberAppOnly`: quita al usuario del grupo; el que no era miembro cuenta como hecho | improve | eng | packages/directory/src/graph.ts:194 |  | implemented |
| CU-278 | create-user-hybrid/backend/services/membershipGuardService.js:40 | `normalizeMembership`: normaliza los datos de una membresía antes de decidir si se puede quitar | improve | eng | modules/provisioning/src/membership.ts:12 |  | implemented |
| CU-279 | create-user-hybrid/backend/services/membershipGuardService.js:60 | `computeFingerprint`: huella de la membresía; si cambió desde que se revisó, el cambio se rechaza y se pide revisar de nuevo | improve | eng | modules/provisioning/src/membership.ts:71 |  | implemented |
| CU-280 | create-user-hybrid/backend/services/membershipGuardService.js:78 | `compareExpectedFingerprint`: huella de la membresía; si cambió desde que se revisó, el cambio se rechaza y se pide revisar de nuevo | improve | eng | modules/provisioning/src/membership.ts:71 |  | implemented |
| CU-281 | create-user-hybrid/backend/services/membershipGuardService.js:89 | `assertMembershipType`: no se quita lo heredado, dinámico, el grupo primario, los protegidos ni lo que no se puede confirmar; cada motivo dice dónde hacerlo; V8 agrega sincronizado desde AD y tipo desconocido | improve | eng | modules/provisioning/src/membership.ts:8 |  | implemented |
| CU-282 | create-user-hybrid/backend/services/membershipGuardService.js:107 | `assertSourceAuthority`: no se quita lo heredado, dinámico, el grupo primario, los protegidos ni lo que no se puede confirmar; cada motivo dice dónde hacerlo; V8 agrega sincronizado desde AD y tipo desconocido | improve | eng | modules/provisioning/src/membership.ts:8 |  | implemented |
| CU-283 | create-user-hybrid/backend/services/membershipGuardService.js:125 | `assertStillRemovable`: no se quita lo heredado, dinámico, el grupo primario, los protegidos ni lo que no se puede confirmar; cada motivo dice dónde hacerlo; V8 agrega sincronizado desde AD y tipo desconocido | improve | eng | modules/provisioning/src/membership.ts:8 |  | implemented |
| CU-284 | create-user-hybrid/backend/services/membershipGuardService.js:148 | `describeRemovability`: no se quita lo heredado, dinámico, el grupo primario, los protegidos ni lo que no se puede confirmar; cada motivo dice dónde hacerlo; V8 agrega sincronizado desde AD y tipo desconocido | improve | eng | modules/provisioning/src/membership.ts:8 |  | implemented |
| CU-285 | create-user-hybrid/backend/services/membershipGuardService.js:160 | `revalidate`: no se quita lo heredado, dinámico, el grupo primario, los protegidos ni lo que no se puede confirmar; cada motivo dice dónde hacerlo; V8 agrega sincronizado desde AD y tipo desconocido | improve | eng | modules/provisioning/src/membership.ts:8 |  | implemented |
| CU-286 | create-user-hybrid/backend/services/membershipReadinessService.js:9 | `graphUserReadiness`: panel de preparación del usuario en la revisión: V7 muestra si existe en AD, en Entra y si tiene licencia de Microsoft 365 asignada (con los planes de servicio); V8 muestra habilitado en AD y en la nube y la cantidad de licencias, sin los planes de servicio. Propongo dejar V8 así | keep | ask | modules/provisioning/src/membership-api.ts:60 |  | read |
| CU-287 | create-user-hybrid/backend/services/membershipReadinessService.js:40 | `unavailableGraphReadiness`: panel de preparación del usuario en la revisión: V7 muestra si existe en AD, en Entra y si tiene licencia de Microsoft 365 asignada (con los planes de servicio); V8 muestra habilitado en AD y en la nube y la cantidad de licencias, sin los planes de servicio. Propongo dejar V8 así | keep | ask | modules/provisioning/src/membership-api.ts:60 |  | read |
| CU-288 | create-user-hybrid/backend/services/membershipReadinessService.js:49 | `adIdentityReadiness`: panel de preparación del usuario en la revisión: V7 muestra si existe en AD, en Entra y si tiene licencia de Microsoft 365 asignada (con los planes de servicio); V8 muestra habilitado en AD y en la nube y la cantidad de licencias, sin los planes de servicio. Propongo dejar V8 así | keep | ask | modules/provisioning/src/membership-api.ts:60 |  | read |
| CU-289 | create-user-hybrid/backend/services/membershipReadinessService.js:54 | `normalizeExchangeReadiness`: preparación de Exchange del usuario en la revisión: V7 lee de Exchange si el destinatario ya existe (buzón, apto para listas y permisos) para decir "Exchange aún no lo aprovisionó"; V8 solo comprueba la conexión de Exchange en Salud, no al usuario. Propongo agregar la lectura de solo lectura del destinatario del usuario en la revisión | improve | ask | modules/provisioning/src/health-api.ts:100 |  | read |
| CU-290 | create-user-hybrid/backend/services/membershipReadinessService.js:74 | `build`: arma el resumen de preparación de AD, Entra, licencia y Exchange | improve | eng | modules/provisioning/src/membership-api.ts:60 |  | implemented |
| CU-291 | create-user-hybrid/backend/services/membershipReviewService.js:40 | `ridOf`: reconoce grupos protegidos por sus identificadores conocidos (Domain Admins, Administrators, operadores…) | improve | eng | modules/provisioning/src/membership.ts:29 |  | implemented |
| CU-292 | create-user-hybrid/backend/services/membershipReviewService.js:48 | `isProtectedAdGroup`: un grupo es protegido si es objeto crítico, tiene adminCount=1 o es de un identificador conocido; V8 agrega la lista de la organización | improve | eng | modules/provisioning/src/membership.ts:41 |  | implemented |
| CU-293 | create-user-hybrid/backend/services/membershipReviewService.js:56 | `cnFromDn`: nombre del grupo desde su DN | improve | eng | modules/provisioning/src/membership.ts:1 |  | implemented |
| CU-294 | create-user-hybrid/backend/services/membershipReviewService.js:63 | `adGroupKind`: tipo de grupo de AD (seguridad o distribución) por el bit alto; 0 es desconocido | improve | eng | modules/provisioning/src/membership.ts:33 |  | implemented |
| CU-295 | create-user-hybrid/backend/services/membershipReviewService.js:70 | `canonicalInheritancePath`: ruta de herencia sin repetir nodos | improve | eng | modules/provisioning/src/membership.ts:49 |  | implemented |
| CU-296 | create-user-hybrid/backend/services/membershipReviewService.js:85 | `finalize`: arma cada membresía con su motivo de bloqueo, ruta de herencia y huella | improve | eng | modules/provisioning/src/membership.ts:12 |  | implemented |
| CU-297 | create-user-hybrid/backend/services/membershipReviewService.js:139 | `classifyAdMembership`: clasifica las membresías de AD: directa, heredada, grupo primario, protegida, tipo no soportado o sin metadatos completos | improve | eng | modules/provisioning/src/membership.ts:71 |  | implemented |
| CU-298 | create-user-hybrid/backend/services/membershipReviewService.js:229 | `classifyAdMemberships`: clasifica las membresías de AD: directa, heredada, grupo primario, protegida, tipo no soportado o sin metadatos completos | improve | eng | modules/provisioning/src/membership.ts:71 |  | implemented |
| CU-299 | create-user-hybrid/backend/services/membershipReviewService.js:235 | `graphGroupType`: tipo de grupo de la nube: Microsoft 365, seguridad de la nube, lista de distribución o seguridad con correo | improve | eng | modules/provisioning/src/membership.ts:101 |  | implemented |
| CU-300 | create-user-hybrid/backend/services/membershipReviewService.js:246 | `classifyGraphMembership`: clasifica las membresías de la nube: sincronizado desde AD, dinámico, desconocido y de Exchange quedan sin quitar | improve | eng | modules/provisioning/src/membership.ts:104 |  | implemented |
| CU-301 | create-user-hybrid/backend/services/membershipReviewService.js:327 | `classifyGraphMemberships`: clasifica las membresías de la nube: sincronizado desde AD, dinámico, desconocido y de Exchange quedan sin quitar | improve | eng | modules/provisioning/src/membership.ts:104 |  | implemented |
| CU-302 | create-user-hybrid/backend/services/membershipReviewService.js:338 | `buildExchangeSection`: permisos de buzones compartidos en la revisión, de solo lectura, con el estado de la lectura (lista, cargando, vieja, fallida) | improve | eng | modules/provisioning/src/membership-api.ts:60 |  | implemented |
| CU-303 | create-user-hybrid/backend/services/membershipReviewService.js:391 | `exchangeStateMessage`: permisos de buzones compartidos en la revisión, de solo lectura, con el estado de la lectura (lista, cargando, vieja, fallida) | improve | eng | modules/provisioning/src/membership-api.ts:60 |  | implemented |
| CU-304 | create-user-hybrid/backend/services/membershipReviewService.js:413 | `categoryFor`: agrupa la lista por categoría (AD seguridad, AD distribución, Microsoft 365, nube, listas, buzones, dinámicos, sincronizados) con paginación; V8 muestra una tabla de AD y una de la nube con el tipo en cada fila y un filtro por nombre | improve | eng | modules/provisioning/src/web/membership.tsx:116 |  | implemented |
| CU-305 | create-user-hybrid/backend/services/membershipReviewService.js:419 | `groupByCategory`: agrupa la lista por categoría (AD seguridad, AD distribución, Microsoft 365, nube, listas, buzones, dinámicos, sincronizados) con paginación; V8 muestra una tabla de AD y una de la nube con el tipo en cada fila y un filtro por nombre | improve | eng | modules/provisioning/src/web/membership.tsx:116 |  | implemented |
| CU-306 | create-user-hybrid/backend/services/membershipReviewService.js:429 | `summarize`: resumen con totales, directos, heredados, dinámicos y quitables | improve | eng | modules/provisioning/src/web/membership.tsx:114 |  | implemented |
| CU-307 | create-user-hybrid/backend/services/membershipWritePolicy.js:26 | `bool`: interruptor global de escrituras de membresía, apagado por defecto; V8 lo lleva en Ajustes, por directorio, apagado por defecto | improve | eng | modules/provisioning/src/membership-api.ts:122 |  | implemented |
| CU-308 | create-user-hybrid/backend/services/membershipWritePolicy.js:28 | `globalWritesEnabled`: interruptor global de escrituras de membresía, apagado por defecto; V8 lo lleva en Ajustes, por directorio, apagado por defecto | improve | eng | modules/provisioning/src/membership-api.ts:122 |  | implemented |
| CU-309 | create-user-hybrid/backend/services/membershipWritePolicy.js:32 | `providerFlagName`: interruptor por proveedor (AD, Graph); Exchange siempre solo lectura; V8 igual | improve | eng | modules/provisioning/src/membership-api.ts:122 |  | implemented |
| CU-310 | create-user-hybrid/backend/services/membershipWritePolicy.js:40 | `providerWritesEnabled`: interruptor por proveedor (AD, Graph); Exchange siempre solo lectura; V8 igual | improve | eng | modules/provisioning/src/membership-api.ts:122 |  | implemented |
| CU-311 | create-user-hybrid/backend/services/membershipWritePolicy.js:52 | `status`: estado de la política de escritura; V8 en Ajustes y en cada lectura de la revisión | improve | eng | modules/provisioning/src/membership-api.ts:80 |  | implemented |
| CU-312 | create-user-hybrid/backend/services/membershipWritePolicy.js:75 | `assertWritesAllowed`: rechaza una escritura con el motivo (apagada, proveedor apagado, Exchange solo lectura) | improve | eng | modules/provisioning/src/membership-api.ts:122 |  | implemented |
| CU-313 | create-user-hybrid/backend/services/membershipWriteService.js:22 | `wait`: espera simple de V7 | drop | eng |  |  | dropped |
| CU-314 | create-user-hybrid/backend/services/membershipWriteService.js:24 | `isDesiredState`: estado deseado: quitado o ya directo | improve | eng | modules/provisioning/src/membership.ts:120 |  | implemented |
| CU-315 | create-user-hybrid/backend/services/membershipWriteService.js:30 | `loadVerifiedState`: espera el estado deseado leyendo de nuevo: una vez en AD y varias veces en Microsoft hasta 4 segundos (0, 0,25, 0,75, 1,5, 2,5 y 4 s); V8 lee una sola vez después de escribir y lo deja "incierto" si la nube tarda. Se agregan lecturas repetidas para Microsoft | keep | eng | modules/provisioning/src/membership-api.ts:189 |  | decided |
| CU-316 | create-user-hybrid/backend/services/membershipWriteService.js:48 | `configuredCriticalAdGroups`: lista de grupos críticos de AD de la organización; V8 la guarda en Ajustes como grupos protegidos | improve | eng | modules/provisioning/src/membership.ts:41 |  | implemented |
| CU-317 | create-user-hybrid/backend/services/membershipWriteService.js:53 | `adStateToMembership`: convierte el estado leído de AD o de la nube en una membresía clasificada, con protegido por configuración | improve | eng | modules/provisioning/src/membership.ts:71 |  | implemented |
| CU-318 | create-user-hybrid/backend/services/membershipWriteService.js:89 | `graphStateToMembership`: convierte el estado leído de AD o de la nube en una membresía clasificada, con protegido por configuración | improve | eng | modules/provisioning/src/membership.ts:71 |  | implemented |
| CU-319 | create-user-hybrid/backend/services/membershipWriteService.js:104 | `exchangeStateToMembership`: traduce el estado de Exchange a membresía; Exchange manual no se permite | drop | eng |  |  | dropped |
| CU-320 | create-user-hybrid/backend/services/membershipWriteService.js:130 | `stale`: un cambio sobre algo que ya cambió se rechaza como "revisión vieja" y pide revisar de nuevo; V8 compara la huella | improve | eng | modules/provisioning/src/membership-api.ts:107 |  | implemented |
| CU-321 | create-user-hybrid/backend/services/membershipWriteService.js:136 | `assertExchangeRecipientReady`: comprueba que el destinatario de Exchange esté listo antes de escribir; Exchange manual no se permite | drop | eng |  |  | dropped |
| CU-322 | create-user-hybrid/backend/services/membershipWriteService.js:152 | `assertKnownResource`: rechaza agregar o quitar si el recurso es desconocido, protegido, dinámico, ya directo, ya heredado o sincronizado | improve | eng | modules/provisioning/src/membership-api.ts:133 |  | implemented |
| CU-323 | create-user-hybrid/backend/services/membershipWriteService.js:158 | `assertAddable`: rechaza agregar o quitar si el recurso es desconocido, protegido, dinámico, ya directo, ya heredado o sincronizado | improve | eng | modules/provisioning/src/membership-api.ts:133 |  | implemented |
| CU-324 | create-user-hybrid/backend/services/membershipWriteService.js:185 | `assertRemovable`: rechaza agregar o quitar si el recurso es desconocido, protegido, dinámico, ya directo, ya heredado o sincronizado | improve | eng | modules/provisioning/src/membership-api.ts:133 |  | implemented |
| CU-325 | create-user-hybrid/backend/services/membershipWriteService.js:201 | `load`: lee el estado de la membresía en AD o la nube | improve | eng | modules/provisioning/src/membership-api.ts:60 |  | implemented |
| CU-326 | create-user-hybrid/backend/services/membershipWriteService.js:213 | `preview`: vista previa de la operación: valida, lee y devuelve huella | improve | eng | modules/provisioning/src/membership-api.ts:107 |  | implemented |
| CU-327 | create-user-hybrid/backend/services/membershipWriteService.js:235 | `execute`: ejecuta el cambio, confirma leyendo de nuevo y distingue "aplicado y verificado" de "ya estaba en el estado deseado"; V8 los llama aplicado, ya en el estado, falló e incierto | improve | eng | modules/provisioning/src/membership-api.ts:189 |  | implemented |
| CU-328 | create-user-hybrid/backend/services/microsoftAuthService.js:11 | `base64url`: codificación base64url para PKCE; V8 no hace inicio de sesión de Microsoft por operador | drop | eng |  |  | dropped |
| CU-329 | create-user-hybrid/backend/services/microsoftAuthService.js:14 | `credentialConfig`: datos de la aplicación de Microsoft (inquilino, cliente, secreto); V8 los guarda en Ajustes y en secretos cifrados | improve | eng | modules/provisioning/src/api.ts:167 |  | implemented |
| CU-330 | create-user-hybrid/backend/services/microsoftAuthService.js:21 | `config`: datos de la aplicación de Microsoft (inquilino, cliente, secreto); V8 los guarda en Ajustes y en secretos cifrados | improve | eng | modules/provisioning/src/api.ts:167 |  | implemented |
| CU-331 | create-user-hybrid/backend/services/microsoftAuthService.js:45 | `configured`: datos de la aplicación de Microsoft (inquilino, cliente, secreto); V8 los guarda en Ajustes y en secretos cifrados | improve | eng | modules/provisioning/src/api.ts:167 |  | implemented |
| CU-332 | create-user-hybrid/backend/services/microsoftAuthService.js:53 | `safeLog`: registro de eventos de Microsoft con valores ocultos; V8 usa el registro de la plataforma | drop | eng |  |  | dropped |
| CU-333 | create-user-hybrid/backend/services/microsoftAuthService.js:63 | `microsoftErrorMessage`: mensaje de error de Microsoft legible (código AADSTS) | improve | eng | packages/directory/src/graph.ts:84 |  | implemented |
| CU-334 | create-user-hybrid/backend/services/microsoftAuthService.js:71 | `cacheKey`: caché del lado del servidor de la sesión de Microsoft de cada operador para el trabajador; V8 usa un token de aplicación, sin sesiones de operador (ADR 0010) | drop | eng |  |  | dropped |
| CU-335 | create-user-hybrid/backend/services/microsoftAuthService.js:74 | `cacheMicrosoftSession`: caché del lado del servidor de la sesión de Microsoft de cada operador para el trabajador; V8 usa un token de aplicación, sin sesiones de operador (ADR 0010) | drop | eng |  |  | dropped |
| CU-336 | create-user-hybrid/backend/services/microsoftAuthService.js:89 | `getCachedMicrosoftSession`: caché del lado del servidor de la sesión de Microsoft de cada operador para el trabajador; V8 usa un token de aplicación, sin sesiones de operador (ADR 0010) | drop | eng |  |  | dropped |
| CU-337 | create-user-hybrid/backend/services/microsoftAuthService.js:104 | `clearCachedMicrosoftSession`: caché del lado del servidor de la sesión de Microsoft de cada operador para el trabajador; V8 usa un token de aplicación, sin sesiones de operador (ADR 0010) | drop | eng |  |  | dropped |
| CU-338 | create-user-hybrid/backend/services/microsoftAuthService.js:110 | `start`: inicio de sesión de Microsoft del operador con PKCE, estado y validación de inquilino; V8 no inicia sesión por operador: las escrituras de nube usan el token de la aplicación y el cambio queda registrado con la persona de la plataforma (ADR 0010) | drop | eng |  |  | dropped |
| CU-339 | create-user-hybrid/backend/services/microsoftAuthService.js:145 | `decodeJwtClaims`: inicio de sesión de Microsoft del operador con PKCE, estado y validación de inquilino; V8 no inicia sesión por operador: las escrituras de nube usan el token de la aplicación y el cambio queda registrado con la persona de la plataforma (ADR 0010) | drop | eng |  |  | dropped |
| CU-340 | create-user-hybrid/backend/services/microsoftAuthService.js:160 | `isSpecificTenant`: inicio de sesión de Microsoft del operador con PKCE, estado y validación de inquilino; V8 no inicia sesión por operador: las escrituras de nube usan el token de la aplicación y el cambio queda registrado con la persona de la plataforma (ADR 0010) | drop | eng |  |  | dropped |
| CU-341 | create-user-hybrid/backend/services/microsoftAuthService.js:165 | `callback`: inicio de sesión de Microsoft del operador con PKCE, estado y validación de inquilino; V8 no inicia sesión por operador: las escrituras de nube usan el token de la aplicación y el cambio queda registrado con la persona de la plataforma (ADR 0010) | drop | eng |  |  | dropped |
| CU-342 | create-user-hybrid/backend/services/microsoftAuthService.js:262 | `appOnlyRequest`: identidad de aplicación sin sesión para el trabajador; V8 la usa siempre | improve | eng | packages/directory/src/graph.ts:73 |  | implemented |
| CU-343 | create-user-hybrid/backend/services/microsoftAuthService.js:265 | `isAppOnlyRequest`: identidad de aplicación sin sesión para el trabajador; V8 la usa siempre | improve | eng | packages/directory/src/graph.ts:73 |  | implemented |
| CU-344 | create-user-hybrid/backend/services/microsoftAuthService.js:272 | `appOnlyConfigured`: identidad de aplicación sin sesión para el trabajador; V8 la usa siempre | improve | eng | packages/directory/src/graph.ts:73 |  | implemented |
| CU-345 | create-user-hybrid/backend/services/microsoftAuthService.js:277 | `canUseGraph`: comprueba que haya conexión con Microsoft | improve | eng | modules/provisioning/src/health-api.ts:51 |  | implemented |
| CU-346 | create-user-hybrid/backend/services/microsoftAuthService.js:285 | `ensureAccessToken`: renueva la ficha del operador; V8 no la usa | drop | eng |  |  | dropped |
| CU-347 | create-user-hybrid/backend/services/microsoftAuthService.js:342 | `ensureAppAccessTokenForResource`: obtiene y guarda el token de aplicación por recurso con vencimiento; V8 lo pide y guarda un minuto antes de vencer | improve | eng | packages/directory/src/graph.ts:73 |  | implemented |
| CU-348 | create-user-hybrid/backend/services/microsoftAuthService.js:380 | `ensureAppAccessToken`: obtiene y guarda el token de aplicación por recurso con vencimiento; V8 lo pide y guarda un minuto antes de vencer | improve | eng | packages/directory/src/graph.ts:73 |  | implemented |
| CU-349 | create-user-hybrid/backend/services/microsoftAuthService.js:388 | `appAuthStatus`: estado de la conexión de aplicación | improve | eng | modules/provisioning/src/health-api.ts:51 |  | implemented |
| CU-350 | create-user-hybrid/backend/services/microsoftAuthService.js:395 | `ensureExchangeAccessToken`: token de Exchange del operador; V8 usa certificado de aplicación para Exchange | drop | eng |  |  | dropped |
| CU-351 | create-user-hybrid/backend/services/microsoftAuthService.js:425 | `status`: estado, requisito y cierre de la sesión de Microsoft del operador | drop | eng |  |  | dropped |
| CU-352 | create-user-hybrid/backend/services/microsoftAuthService.js:436 | `requireSession`: estado, requisito y cierre de la sesión de Microsoft del operador | drop | eng |  |  | dropped |
| CU-353 | create-user-hybrid/backend/services/microsoftAuthService.js:441 | `logout`: estado, requisito y cierre de la sesión de Microsoft del operador | drop | eng |  |  | dropped |
| CU-354 | create-user-hybrid/backend/services/msalScopes.js:27 | `graphScopeString`: permisos de Microsoft Graph pedidos: lectura de usuarios, directorio, grupos y escritura de miembros; V8 pide solo lo que usa con el token de aplicación | improve | eng | packages/directory/src/graph.ts:73 |  | implemented |
| CU-355 | create-user-hybrid/backend/services/msalScopes.js:31 | `loginScopeString`: permisos de Microsoft Graph pedidos: lectura de usuarios, directorio, grupos y escritura de miembros; V8 pide solo lo que usa con el token de aplicación | improve | eng | packages/directory/src/graph.ts:73 |  | implemented |
| CU-356 | create-user-hybrid/backend/services/msalScopes.js:35 | `safeScopeLog`: permisos de Microsoft Graph pedidos: lectura de usuarios, directorio, grupos y escritura de miembros; V8 pide solo lo que usa con el token de aplicación | improve | eng | packages/directory/src/graph.ts:73 |  | implemented |
| CU-357 | create-user-hybrid/backend/services/pendingCloudService.js:8 | `membershipKey`: un elemento de la tarea se identifica por tipo, destino, permiso y acción, sin repetir; V8 guarda una tarea por elemento | improve | eng | modules/provisioning/src/job.ts:128 |  | implemented |
| CU-358 | create-user-hybrid/backend/services/pendingCloudService.js:17 | `dedupeMemberships`: un elemento de la tarea se identifica por tipo, destino, permiso y acción, sin repetir; V8 guarda una tarea por elemento | improve | eng | modules/provisioning/src/job.ts:128 |  | implemented |
| CU-359 | create-user-hybrid/backend/services/pendingCloudService.js:27 | `progressFromResult`: avance de una tarea con total, hechos, fallidos, esperando y omitidos; V8 lo cuenta desde las filas de tareas | improve | eng | modules/provisioning/src/model.ts:166 |  | implemented |
| CU-360 | create-user-hybrid/backend/services/pendingCloudService.js:37 | `messageFor`: mensaje de la tarea según su estado (esperando licencia, reintento, esperando inicio de sesión); V8 muestra el estado y el motivo de cada una | improve | eng | modules/provisioning/src/model.ts:167 |  | implemented |
| CU-361 | create-user-hybrid/backend/services/pendingCloudService.js:51 | `parseTimestamp`: una tarea "en curso" sin señal de vida se reporta como atascada tras 10 minutos; V8 la deja a esperar tras 15 minutos | improve | eng | modules/provisioning/src/job.ts:190 |  | implemented |
| CU-362 | create-user-hybrid/backend/services/pendingCloudService.js:56 | `isStaleWorker`: una tarea "en curso" sin señal de vida se reporta como atascada tras 10 minutos; V8 la deja a esperar tras 15 minutos | improve | eng | modules/provisioning/src/job.ts:190 |  | implemented |
| CU-363 | create-user-hybrid/backend/services/pendingCloudService.js:64 | `fromRow`: convierte la fila a la vista de la tarea | improve | eng | modules/provisioning/src/model.ts:166 |  | implemented |
| CU-364 | create-user-hybrid/backend/services/pendingCloudService.js:94 | `create`: crea la tarea con los elementos sin repetir y sin los dinámicos | improve | eng | modules/provisioning/src/job.ts:18 |  | implemented |
| CU-365 | create-user-hybrid/backend/services/pendingCloudService.js:109 | `list`: lista y lee tareas; V8 las muestra dentro del detalle de la solicitud | improve | eng | modules/provisioning/src/api.ts:437 |  | implemented |
| CU-366 | create-user-hybrid/backend/services/pendingCloudService.js:113 | `get`: lista y lee tareas; V8 las muestra dentro del detalle de la solicitud | improve | eng | modules/provisioning/src/api.ts:437 |  | implemented |
| CU-367 | create-user-hybrid/backend/services/pendingCloudService.js:122 | `claim`: una tarea no corre dos veces a la vez (en memoria); V8 la reclama en la base de datos con conteo de intentos | improve | eng | modules/provisioning/src/job.ts:128 |  | implemented |
| CU-368 | create-user-hybrid/backend/services/pendingCloudService.js:128 | `release`: una tarea no corre dos veces a la vez (en memoria); V8 la reclama en la base de datos con conteo de intentos | improve | eng | modules/provisioning/src/job.ts:128 |  | implemented |
| CU-369 | create-user-hybrid/backend/services/pendingCloudService.js:130 | `update`: actualiza estado, motivo, intentos y último resultado limpiando secretos | improve | eng | modules/provisioning/src/job.ts:128 |  | implemented |
| CU-370 | create-user-hybrid/backend/services/pendingCloudService.js:149 | `cancel`: cancela una tarea no terminada | improve | eng | modules/provisioning/src/api.ts:485 |  | implemented |
| CU-371 | create-user-hybrid/backend/services/pendingCloudService.js:155 | `remove`: borra el registro de una tarea; V8 cancela y la limpieza por retención lo borra (CU-077) | drop | eng |  |  | dropped |
| CU-372 | create-user-hybrid/backend/services/powershellService.js:40 | `readsDirectory`: las lecturas de directorio siguen corriendo en simulación y nada se escribe; V8 igual | improve | eng | packages/directory/src/dry-run.ts:1 |  | implemented |
| CU-373 | create-user-hybrid/backend/services/powershellService.js:42 | `executable`: elige PowerShell 5.1 de Windows para el script de Exchange; V8 igual | improve | eng | packages/directory/src/powershell.ts:8 |  | implemented |
| CU-374 | create-user-hybrid/backend/services/powershellService.js:47 | `scriptPath`: solo corre scripts de una lista fija; V8 los lleva embebidos y no recibe nombres de archivo | improve | eng | packages/directory/src/scripts.ts:1 |  | implemented |
| CU-375 | create-user-hybrid/backend/services/powershellService.js:52 | `assertArgs`: los valores no pueden empezar por guion ni llevar NUL; V8 no pasa argumentos: manda JSON en base64 por la entrada estándar | improve | eng | packages/directory/src/powershell.ts:14 |  | implemented |
| CU-376 | create-user-hybrid/backend/services/powershellService.js:61 | `mask`: enmascara los secretos en la salida y quita colores | improve | eng | packages/directory/src/powershell.ts:89 |  | implemented |
| CU-377 | create-user-hybrid/backend/services/powershellService.js:66 | `killProcessTree`: mata el árbol de procesos al vencer el tiempo | improve | eng | packages/directory/src/powershell.ts:29 |  | implemented |
| CU-378 | create-user-hybrid/backend/services/powershellService.js:74 | `runScriptFile`: corre un script con tiempo máximo y devuelve estado, salida y errores sin secretos | improve | eng | packages/directory/src/powershell.ts:35 |  | implemented |
| CU-379 | create-user-hybrid/backend/services/powershellService.js:107 | `runScript`: ejecución de scripts en línea; V8 no permite scripts fuera de la lista | drop | eng |  |  | dropped |
| CU-380 | create-user-hybrid/backend/services/privilegedGroupService.js:31 | `key`: almacén propio de la lista autorizada en SQLite; V8 la guarda como ajuste de la organización | drop | eng |  |  | dropped |
| CU-381 | create-user-hybrid/backend/services/privilegedGroupService.js:33 | `table`: almacén propio de la lista autorizada en SQLite; V8 la guarda como ajuste de la organización | drop | eng |  |  | dropped |
| CU-382 | create-user-hybrid/backend/services/privilegedGroupService.js:46 | `allowList`: lista autorizada de grupos privilegiados (vacía por defecto) | improve | eng | modules/provisioning/src/api.ts:177 |  | implemented |
| CU-383 | create-user-hybrid/backend/services/privilegedGroupService.js:53 | `classify`: un grupo es privilegiado si es de sistema, tiene adminCount=1 o está en la lista; los que AD no confirma quedan "sin verificar" y se rechazan al crear de verdad | improve | eng | modules/provisioning/src/service.ts:44 |  | implemented |
| CU-384 | create-user-hybrid/backend/services/privilegedGroupService.js:75 | `canManage`: solo un Super Admin (rol admin y nombre en la variable SUPERADMIN_USERS) puede asignar o autorizar grupos privilegiados; V8 usa el permiso de administrar y de crear, asignables por grupo | improve | eng | modules/provisioning/src/manifest.ts:5 |  | implemented |
| CU-385 | create-user-hybrid/backend/services/privilegedGroupService.js:79 | `verifySecondFactor`: segundo factor para asignar un grupo privilegiado: V7 pide el código de dos pasos de la cuenta local del operador, con límite de 5 fallos en 5 minutos; V8 pide el motivo y la contraseña de la plataforma de nuevo, porque V8 aún no tiene código de dos pasos. Propongo dejarlo así hasta que la plataforma tenga dos pasos (TOTP), y entonces pedirlo aquí | improve | ask | modules/provisioning/src/reauth.ts:24 |  | read |
| CU-386 | create-user-hybrid/backend/services/privilegedGroupService.js:100 | `requireDeliberateSuperAdmin`: exige motivo de al menos 10 caracteres y confirmación deliberada | improve | eng | modules/provisioning/src/model.ts:110 |  | implemented |
| CU-387 | create-user-hybrid/backend/services/privilegedGroupService.js:110 | `authorize`: autoriza grupos privilegiados antes de escribir y audita rechazos y asignaciones; V8 igual con motivo y contraseña | improve | eng | modules/provisioning/src/api.ts:341 |  | implemented |
| CU-388 | create-user-hybrid/backend/services/privilegedGroupService.js:131 | `replaceAllowList`: reemplaza la lista autorizada con la misma confirmación, comprobando que existan en AD, y audita lo anterior y lo nuevo | improve | eng | modules/provisioning/src/api.ts:184 |  | implemented |
| CU-389 | create-user-hybrid/backend/services/privilegedGroupService.js:152 | `resetForTests`: limpieza para pruebas de V7 | drop | eng |  |  | dropped |
| CU-390 | create-user-hybrid/backend/services/provisioningService.js:14 | `cloudItemKey`: identifica un elemento de la nube por tipo, identidad y permiso para quitar repetidos | improve | eng | modules/provisioning/src/model.ts:82 |  | implemented |
| CU-391 | create-user-hybrid/backend/services/provisioningService.js:19 | `decisionForCoverage`: ≥90 % obligatorio, ≥50 % sugerido, menos se ignora | improve | eng | modules/provisioning/src/recommend.ts:11 |  | implemented |
| CU-392 | create-user-hybrid/backend/services/provisioningService.js:24 | `matchTier`: elige el grupo de personas parecidas: exacto, departamento y oficina, o departamento; V8 usa el más estrecho con gente y no compara con quien no tiene departamento | improve | eng | modules/provisioning/src/recommend.ts:39 |  | implemented |
| CU-393 | create-user-hybrid/backend/services/provisioningService.js:48 | `adGroupRecommendations`: recomienda grupos de AD según personas activas parecidas; ignora Domain Users; V8 igual | improve | eng | modules/provisioning/src/recommend.ts:39 |  | implemented |
| CU-394 | create-user-hybrid/backend/services/provisioningService.js:90 | `cloudRecommendationsFromSimilar`: recomendaciones de grupos de la nube y buzones según una muestra de 10 personas parecidas: V7 también muestra como "solo evidencia" lo que tiene poca cobertura (desde 10 % o 2 personas), con un contador de lo oculto; V8 solo muestra lo de 50 % o más. Propongo dejar V8, que no muestra ruido | keep | ask | modules/provisioning/src/cloud-read.ts:35 |  | read |
| CU-395 | create-user-hybrid/backend/services/provisioningService.js:202 | `buildPreview`: arma la vista previa: modo modelo (OU, atributos, alias, grupos sin protegidos) o manual (recomendaciones), usuario duplicado, avisos y huella del plan | improve | eng | modules/provisioning/src/api.ts:325 |  | implemented |
| CU-396 | create-user-hybrid/backend/services/provisioningService.js:324 | `keep`: filtro interno de grupos privilegiados | drop | eng |  |  | dropped |
| CU-397 | create-user-hybrid/backend/services/provisioningService.js:374 | `creationFailure`: mensaje de fallo diferenciado si AD no respondió a tiempo: comprobar si la cuenta existe antes de reintentar | improve | eng | modules/provisioning/src/service.ts:82 |  | implemented |
| CU-398 | create-user-hybrid/backend/services/provisioningService.js:382 | `create`: crea la cuenta: vuelve a calcular el plan y rechaza si cambió, autoriza privilegiados antes, crea en AD, agrega grupos, encola la nube, audita y entrega la contraseña una sola vez; V8 lo hace como solicitud con trabajo en cola y estado "creada/parcial" | improve | eng | modules/provisioning/src/api.ts:341 |  | implemented |
| CU-399 | create-user-hybrid/backend/services/provisioningService.js:421 | `recordPrivileged`: audita la asignación de grupos privilegiados antes y después | improve | eng | modules/provisioning/src/api.ts:341 |  | implemented |
| CU-400 | create-user-hybrid/backend/services/sharedMailboxCatalogService.js:9 | `rowToApi`: datos de cada buzón compartido (nombre, dirección, alias, identificador de directorio); V8 los guarda por empresa | improve | eng | modules/provisioning/src/mailbox-sync.ts:23 |  | implemented |
| CU-401 | create-user-hybrid/backend/services/sharedMailboxCatalogService.js:23 | `canonical`: datos de cada buzón compartido (nombre, dirección, alias, identificador de directorio); V8 los guarda por empresa | improve | eng | modules/provisioning/src/mailbox-sync.ts:23 |  | implemented |
| CU-402 | create-user-hybrid/backend/services/sharedMailboxCatalogService.js:37 | `upsert`: reemplaza el catálogo completo sin vaciarlo si la lectura vino vacía; V8 conserva lo anterior si la lectura falla | improve | eng | modules/provisioning/src/mailbox-sync.ts:46 |  | implemented |
| CU-403 | create-user-hybrid/backend/services/sharedMailboxCatalogService.js:74 | `replace`: reemplaza el catálogo completo sin vaciarlo si la lectura vino vacía; V8 conserva lo anterior si la lectura falla | improve | eng | modules/provisioning/src/mailbox-sync.ts:46 |  | implemented |
| CU-404 | create-user-hybrid/backend/services/sharedMailboxCatalogService.js:86 | `list`: reemplaza el catálogo completo sin vaciarlo si la lectura vino vacía; V8 conserva lo anterior si la lectura falla | improve | eng | modules/provisioning/src/mailbox-sync.ts:46 |  | implemented |
| CU-405 | create-user-hybrid/backend/services/sharedMailboxCatalogService.js:91 | `identities`: lista de identidades de buzones para la lectura de permisos; V8 lee buzones y permisos en una sola pasada | improve | eng | modules/provisioning/src/mailbox-sync.ts:46 |  | implemented |
| CU-406 | create-user-hybrid/backend/services/sharedMailboxCatalogService.js:103 | `search`: búsqueda de buzones compartidos por nombre o dirección para agregar a mano; V8 busca en la caché | improve | eng | modules/provisioning/src/api.ts:268 |  | implemented |
| CU-407 | create-user-hybrid/backend/services/sharedMailboxCatalogService.js:123 | `ensureState`: estado de la sincronización del catálogo (nunca, sincronizando, ok, falló) con hora y cuenta; V8 lo muestra en Ajustes y en la revisión | improve | eng | modules/provisioning/src/mailbox-sync.ts:30 |  | implemented |
| CU-408 | create-user-hybrid/backend/services/sharedMailboxCatalogService.js:132 | `status`: estado de la sincronización del catálogo (nunca, sincronizando, ok, falló) con hora y cuenta; V8 lo muestra en Ajustes y en la revisión | improve | eng | modules/provisioning/src/mailbox-sync.ts:30 |  | implemented |
| CU-409 | create-user-hybrid/backend/services/sharedMailboxCatalogService.js:146 | `updateState`: estado de la sincronización del catálogo (nunca, sincronizando, ok, falló) con hora y cuenta; V8 lo muestra en Ajustes y en la revisión | improve | eng | modules/provisioning/src/mailbox-sync.ts:30 |  | implemented |
| CU-410 | create-user-hybrid/backend/services/sharedMailboxCatalogService.js:166 | `isStale`: estado de la sincronización del catálogo (nunca, sincronizando, ok, falló) con hora y cuenta; V8 lo muestra en Ajustes y en la revisión | improve | eng | modules/provisioning/src/mailbox-sync.ts:30 |  | implemented |
| CU-411 | create-user-hybrid/backend/services/sharedMailboxPermissionCacheService.js:10 | `syncTimeoutMs`: tiempo máximo de una sincronización de permisos (10 minutos, hasta una hora); V8 la da por atascada a los 40 minutos | improve | eng | modules/provisioning/src/mailbox-sync.ts:14 |  | implemented |
| CU-412 | create-user-hybrid/backend/services/sharedMailboxPermissionCacheService.js:16 | `ensureState`: estado de la sincronización guardado por proveedor con detalles | improve | eng | modules/provisioning/src/mailbox-sync.ts:23 |  | implemented |
| CU-413 | create-user-hybrid/backend/services/sharedMailboxPermissionCacheService.js:25 | `parseMeta`: estado de la sincronización guardado por proveedor con detalles | improve | eng | modules/provisioning/src/mailbox-sync.ts:23 |  | implemented |
| CU-414 | create-user-hybrid/backend/services/sharedMailboxPermissionCacheService.js:34 | `normalizeIdentity`: claves de identidad del usuario (dirección, nombre sin dominio, DOMINIO\nombre) para reconocer a quién pertenece un permiso; V8 exige la dirección completa propia, porque el mismo nombre en otro dominio es otra persona | improve | eng | modules/provisioning/src/mailbox.ts:17 |  | implemented |
| CU-415 | create-user-hybrid/backend/services/sharedMailboxPermissionCacheService.js:38 | `identityKeys`: claves de identidad del usuario (dirección, nombre sin dominio, DOMINIO\nombre) para reconocer a quién pertenece un permiso; V8 exige la dirección completa propia, porque el mismo nombre en otro dominio es otra persona | improve | eng | modules/provisioning/src/mailbox.ts:17 |  | implemented |
| CU-416 | create-user-hybrid/backend/services/sharedMailboxPermissionCacheService.js:41 | `add`: claves de identidad del usuario (dirección, nombre sin dominio, DOMINIO\nombre) para reconocer a quién pertenece un permiso; V8 exige la dirección completa propia, porque el mismo nombre en otro dominio es otra persona | improve | eng | modules/provisioning/src/mailbox.ts:17 |  | implemented |
| CU-417 | create-user-hybrid/backend/services/sharedMailboxPermissionCacheService.js:60 | `rowTrusteeKeys`: claves de identidad del usuario (dirección, nombre sin dominio, DOMINIO\nombre) para reconocer a quién pertenece un permiso; V8 exige la dirección completa propia, porque el mismo nombre en otro dominio es otra persona | improve | eng | modules/provisioning/src/mailbox.ts:17 |  | implemented |
| CU-418 | create-user-hybrid/backend/services/sharedMailboxPermissionCacheService.js:67 | `status`: estado de la caché de permisos (vacía, sincronizando, atascada, vieja, fresca) con totales de acceso total, enviar como y enviar en nombre | improve | eng | modules/provisioning/src/mailbox-sync.ts:30 |  | implemented |
| CU-419 | create-user-hybrid/backend/services/sharedMailboxPermissionCacheService.js:123 | `clearStaleLock`: libera una sincronización atascada para permitir la siguiente; V8 la deja tomar si lleva más de 40 minutos | improve | eng | modules/provisioning/src/mailbox-sync.ts:60 |  | implemented |
| CU-420 | create-user-hybrid/backend/services/sharedMailboxPermissionCacheService.js:142 | `updateState`: guarda el estado y el último resultado bueno | improve | eng | modules/provisioning/src/mailbox-sync.ts:46 |  | implemented |
| CU-421 | create-user-hybrid/backend/services/sharedMailboxPermissionCacheService.js:176 | `canonical`: reemplaza los permisos sin perder los de buzones que no se pudieron leer esta vez | improve | eng | modules/provisioning/src/mailbox-sync.ts:46 |  | implemented |
| CU-422 | create-user-hybrid/backend/services/sharedMailboxPermissionCacheService.js:192 | `replace`: reemplaza los permisos sin perder los de buzones que no se pudieron leer esta vez | improve | eng | modules/provisioning/src/mailbox-sync.ts:46 |  | implemented |
| CU-423 | create-user-hybrid/backend/services/sharedMailboxPermissionCacheService.js:217 | `list`: lista de permisos de buzones | improve | eng | modules/provisioning/src/mailbox-sync.ts:23 |  | implemented |
| CU-424 | create-user-hybrid/backend/services/sharedMailboxPermissionCacheService.js:226 | `combinedIdentityKeys`: permisos de buzones de una persona por sus claves de identidad, con diagnóstico de por qué no hubo coincidencia; V8 los saca por la persona y no muestra el diagnóstico | improve | eng | modules/provisioning/src/mailbox.ts:27 |  | implemented |
| CU-425 | create-user-hybrid/backend/services/sharedMailboxPermissionCacheService.js:232 | `matchDiagnostics`: permisos de buzones de una persona por sus claves de identidad, con diagnóstico de por qué no hubo coincidencia; V8 los saca por la persona y no muestra el diagnóstico | improve | eng | modules/provisioning/src/mailbox.ts:27 |  | implemented |
| CU-426 | create-user-hybrid/backend/services/sharedMailboxPermissionCacheService.js:281 | `findForUser`: permisos de buzones de una persona por sus claves de identidad, con diagnóstico de por qué no hubo coincidencia; V8 los saca por la persona y no muestra el diagnóstico | improve | eng | modules/provisioning/src/mailbox.ts:27 |  | implemented |
| CU-427 | create-user-hybrid/backend/services/sharedMailboxPermissionCacheService.js:301 | `isStale`: la caché está vieja a las 12 horas | improve | eng | modules/provisioning/src/mailbox-sync.ts:12 |  | implemented |
| CU-428 | create-user-hybrid/backend/services/sharedMailboxPermissionCacheService.js:311 | `partialWarning`: avisa que los permisos de N buzones no se pudieron leer en la última sincronización | improve | eng | modules/provisioning/src/mailbox-sync.ts:30 |  | implemented |
| CU-429 | create-user-hybrid/backend/services/stepUpService.js:27 | `envMs`: tiempos, hora y aleatorios del servicio de concesiones de V7; V8 no tiene concesiones | drop | eng |  |  | dropped |
| CU-430 | create-user-hybrid/backend/services/stepUpService.js:41 | `nowIso`: tiempos, hora y aleatorios del servicio de concesiones de V7; V8 no tiene concesiones | drop | eng |  |  | dropped |
| CU-431 | create-user-hybrid/backend/services/stepUpService.js:42 | `clampTtl`: tiempos, hora y aleatorios del servicio de concesiones de V7; V8 no tiene concesiones | drop | eng |  |  | dropped |
| CU-432 | create-user-hybrid/backend/services/stepUpService.js:46 | `randomId`: tiempos, hora y aleatorios del servicio de concesiones de V7; V8 no tiene concesiones | drop | eng |  |  | dropped |
| CU-433 | create-user-hybrid/backend/services/stepUpService.js:50 | `sha256`: huella (hash) de lo revisado para que un cambio de estado se detecte; V8 compara la huella de la membresía y la versión del plan | improve | eng | modules/provisioning/src/model.ts:149 |  | implemented |
| CU-434 | create-user-hybrid/backend/services/stepUpService.js:56 | `canonicalize`: huella (hash) de lo revisado para que un cambio de estado se detecte; V8 compara la huella de la membresía y la versión del plan | improve | eng | modules/provisioning/src/model.ts:149 |  | implemented |
| CU-435 | create-user-hybrid/backend/services/stepUpService.js:61 | `fingerprint`: huella (hash) de lo revisado para que un cambio de estado se detecte; V8 compara la huella de la membresía y la versión del plan | improve | eng | modules/provisioning/src/model.ts:149 |  | implemented |
| CU-436 | create-user-hybrid/backend/services/stepUpService.js:65 | `sessionFingerprint`: huella de la sesión del navegador atada a la concesión; V8 pide la contraseña en cada cambio | drop | eng |  |  | dropped |
| CU-437 | create-user-hybrid/backend/services/stepUpService.js:70 | `ensureSchema`: tablas de concesiones, bloqueos y llaves de repetición, y su limpieza; V8 guarda cada cambio con su estado y limpia con la retención diaria | drop | eng |  |  | dropped |
| CU-438 | create-user-hybrid/backend/services/stepUpService.js:122 | `purgeExpired`: tablas de concesiones, bloqueos y llaves de repetición, y su limpieza; V8 guarda cada cambio con su estado y limpia con la retención diaria | drop | eng |  |  | dropped |
| CU-439 | create-user-hybrid/backend/services/stepUpService.js:138 | `rowToGrant`: conversión y vista pública de una concesión | drop | eng |  |  | dropped |
| CU-440 | create-user-hybrid/backend/services/stepUpService.js:164 | `publicGrant`: conversión y vista pública de una concesión | drop | eng |  |  | dropped |
| CU-441 | create-user-hybrid/backend/services/stepUpService.js:178 | `issueGrant`: concesión de un solo uso atada a persona, recurso, operación, huella y sesión, con vencimiento de 2 a 5 minutos; V8 pide la contraseña de la persona y compara huella y modo en cada cambio (ADR 0011) | improve | eng | modules/provisioning/src/membership-api.ts:107 |  | implemented |
| CU-442 | create-user-hybrid/backend/services/stepUpService.js:223 | `getGrant`: concesión de un solo uso atada a persona, recurso, operación, huella y sesión, con vencimiento de 2 a 5 minutos; V8 pide la contraseña de la persona y compara huella y modo en cada cambio (ADR 0011) | improve | eng | modules/provisioning/src/membership-api.ts:107 |  | implemented |
| CU-443 | create-user-hybrid/backend/services/stepUpService.js:231 | `assertGrantUsable`: concesión de un solo uso atada a persona, recurso, operación, huella y sesión, con vencimiento de 2 a 5 minutos; V8 pide la contraseña de la persona y compara huella y modo en cada cambio (ADR 0011) | improve | eng | modules/provisioning/src/membership-api.ts:107 |  | implemented |
| CU-444 | create-user-hybrid/backend/services/stepUpService.js:237 | `mismatch`: concesión de un solo uso atada a persona, recurso, operación, huella y sesión, con vencimiento de 2 a 5 minutos; V8 pide la contraseña de la persona y compara huella y modo en cada cambio (ADR 0011) | improve | eng | modules/provisioning/src/membership-api.ts:107 |  | implemented |
| CU-445 | create-user-hybrid/backend/services/stepUpService.js:248 | `bound`: concesión de un solo uso atada a persona, recurso, operación, huella y sesión, con vencimiento de 2 a 5 minutos; V8 pide la contraseña de la persona y compara huella y modo en cada cambio (ADR 0011) | improve | eng | modules/provisioning/src/membership-api.ts:107 |  | implemented |
| CU-446 | create-user-hybrid/backend/services/stepUpService.js:273 | `consumeGrant`: concesión de un solo uso atada a persona, recurso, operación, huella y sesión, con vencimiento de 2 a 5 minutos; V8 pide la contraseña de la persona y compara huella y modo en cada cambio (ADR 0011) | improve | eng | modules/provisioning/src/membership-api.ts:107 |  | implemented |
| CU-447 | create-user-hybrid/backend/services/stepUpService.js:284 | `revokeGrant`: concesión de un solo uso atada a persona, recurso, operación, huella y sesión, con vencimiento de 2 a 5 minutos; V8 pide la contraseña de la persona y compara huella y modo en cada cambio (ADR 0011) | improve | eng | modules/provisioning/src/membership-api.ts:107 |  | implemented |
| CU-448 | create-user-hybrid/backend/services/stepUpService.js:292 | `lockKey`: un solo cambio a la vez por membresía: V7 toma un bloqueo por usuario y recurso; V8 aún permite que dos cambios con identificadores distintos sobre la misma membresía corran a la vez. Se agrega un rechazo si ya hay un cambio "aplicando" sobre esa membresía | keep | eng | modules/provisioning/src/membership-api.ts:169 |  | decided |
| CU-449 | create-user-hybrid/backend/services/stepUpService.js:299 | `acquireLock`: un solo cambio a la vez por membresía: V7 toma un bloqueo por usuario y recurso; V8 aún permite que dos cambios con identificadores distintos sobre la misma membresía corran a la vez. Se agrega un rechazo si ya hay un cambio "aplicando" sobre esa membresía | keep | eng | modules/provisioning/src/membership-api.ts:169 |  | decided |
| CU-450 | create-user-hybrid/backend/services/stepUpService.js:318 | `releaseLock`: un solo cambio a la vez por membresía: V7 toma un bloqueo por usuario y recurso; V8 aún permite que dos cambios con identificadores distintos sobre la misma membresía corran a la vez. Se agrega un rechazo si ya hay un cambio "aplicando" sobre esa membresía | keep | eng | modules/provisioning/src/membership-api.ts:169 |  | decided |
| CU-451 | create-user-hybrid/backend/services/stepUpService.js:324 | `withLock`: un solo cambio a la vez por membresía: V7 toma un bloqueo por usuario y recurso; V8 aún permite que dos cambios con identificadores distintos sobre la misma membresía corran a la vez. Se agrega un rechazo si ya hay un cambio "aplicando" sobre esa membresía | keep | eng | modules/provisioning/src/membership-api.ts:169 |  | decided |
| CU-452 | create-user-hybrid/backend/services/stepUpService.js:337 | `beginIdempotent`: repetir la misma petición con la misma llave devuelve el mismo resultado y otra petición con la misma llave se rechaza; V8 usa el identificador del cambio | improve | eng | modules/provisioning/src/membership-api.ts:169 |  | implemented |
| CU-453 | create-user-hybrid/backend/services/stepUpService.js:384 | `completeIdempotent`: repetir la misma petición con la misma llave devuelve el mismo resultado y otra petición con la misma llave se rechaza; V8 usa el identificador del cambio | improve | eng | modules/provisioning/src/membership-api.ts:169 |  | implemented |
| CU-454 | create-user-hybrid/backend/services/stepUpService.js:393 | `failIdempotent`: repetir la misma petición con la misma llave devuelve el mismo resultado y otra petición con la misma llave se rechaza; V8 usa el identificador del cambio | improve | eng | modules/provisioning/src/membership-api.ts:169 |  | implemented |
| CU-455 | create-user-hybrid/backend/services/stepUpService.js:399 | `resetForTests`: limpieza de pruebas de V7 | drop | eng |  |  | dropped |
| CU-456 | create-user-hybrid/backend/services/validationService.js:20 | `stripAnsi`: quita códigos de color del texto | improve | eng | modules/provisioning/src/model.ts:16 |  | implemented |
| CU-457 | create-user-hybrid/backend/services/validationService.js:25 | `clean`: limpia espacios y mayúsculas del texto | improve | eng | modules/provisioning/src/model.ts:16 |  | implemented |
| CU-458 | create-user-hybrid/backend/services/validationService.js:26 | `norm`: limpia espacios y mayúsculas del texto | improve | eng | modules/provisioning/src/model.ts:16 |  | implemented |
| CU-459 | create-user-hybrid/backend/services/validationService.js:27 | `httpError`: error HTTP de V7; V8 usa excepciones de Nest con códigos | drop | eng |  |  | dropped |
| CU-460 | create-user-hybrid/backend/services/validationService.js:28 | `boolEnv`: lectura de variables de entorno; V8 usa Ajustes y secretos | drop | eng |  |  | dropped |
| CU-461 | create-user-hybrid/backend/services/validationService.js:33 | `moduleEnabled`: módulo habilitado; V8 lo activa o desactiva por configuración de módulos | improve | eng | modules/provisioning/src/manifest.ts:3 |  | implemented |
| CU-462 | create-user-hybrid/backend/services/validationService.js:34 | `dryRun`: simulación por defecto | improve | eng | modules/provisioning/src/model.ts:22 |  | implemented |
| CU-463 | create-user-hybrid/backend/services/validationService.js:38 | `requiredText`: texto libre con letras, números y signos permitidos | improve | eng | modules/provisioning/src/model.ts:16 |  | implemented |
| CU-464 | create-user-hybrid/backend/services/validationService.js:44 | `optionalText`: texto libre con letras, números y signos permitidos | improve | eng | modules/provisioning/src/model.ts:16 |  | implemented |
| CU-465 | create-user-hybrid/backend/services/validationService.js:50 | `username`: usuario de 2 a 20 caracteres | improve | eng | modules/provisioning/src/model.ts:84 |  | implemented |
| CU-466 | create-user-hybrid/backend/services/validationService.js:57 | `dn`: nombre distinguido que empiece por CN, OU o DC y sin caracteres peligrosos | improve | eng | modules/provisioning/src/model.ts:104 |  | implemented |
| CU-467 | create-user-hybrid/backend/services/validationService.js:63 | `identity`: identidad sin caracteres peligrosos | improve | eng | modules/provisioning/src/model.ts:84 |  | implemented |
| CU-468 | create-user-hybrid/backend/services/validationService.js:68 | `cloudType`: tipos de objeto de la nube permitidos; V8: seguridad, Microsoft 365, listas de distribución y buzones | improve | eng | modules/provisioning/src/model.ts:62 |  | implemented |
| CU-469 | create-user-hybrid/backend/services/validationService.js:74 | `cloudObject`: tipos de objeto de la nube permitidos; V8: seguridad, Microsoft 365, listas de distribución y buzones | improve | eng | modules/provisioning/src/model.ts:62 |  | implemented |
| CU-470 | create-user-hybrid/backend/services/validationService.js:100 | `asciiName`: transcribe letras (ß, æ, ø, ł…) y quita acentos | improve | eng | packages/directory/src/naming.ts:5 |  | implemented |
| CU-471 | create-user-hybrid/backend/services/validationService.js:103 | `generateSam`: sugiere usuario y cuenta de administrador con sufijo admin | improve | eng | packages/directory/src/naming.ts:14 |  | implemented |
| CU-472 | create-user-hybrid/backend/services/validationService.js:110 | `generatePassword`: contraseña generada de 12 bytes aleatorios y !; V8 la genera, la guarda cifrada y la muestra una vez | improve | eng | modules/provisioning/src/api.ts:398 |  | implemented |
| CU-473 | create-user-hybrid/backend/services/validationService.js:125 | `isSensitiveKey`: nombre y apellido solo con letras; UPN con sufijo; departamento, oficina y cargo opcionales en modo modelo o manual; contraseña tecleada vale | improve | eng | modules/provisioning/src/model.ts:84 |  | implemented |
| CU-474 | create-user-hybrid/backend/services/validationService.js:134 | `consumeSensitiveInput`: nombre y apellido solo con letras; UPN con sufijo; departamento, oficina y cargo opcionales en modo modelo o manual; contraseña tecleada vale | improve | eng | modules/provisioning/src/model.ts:84 |  | implemented |
| CU-475 | create-user-hybrid/backend/services/validationService.js:144 | `clearSensitiveObject`: nombre y apellido solo con letras; UPN con sufijo; departamento, oficina y cargo opcionales en modo modelo o manual; contraseña tecleada vale | improve | eng | modules/provisioning/src/model.ts:84 |  | implemented |
| CU-476 | create-user-hybrid/backend/services/validationService.js:153 | `userPayload`: nombre y apellido solo con letras; UPN con sufijo; departamento, oficina y cargo opcionales en modo modelo o manual; contraseña tecleada vale | improve | eng | modules/provisioning/src/model.ts:84 |  | implemented |
| CU-477 | create-user-hybrid/backend/services/validationService.js:183 | `redact`: nunca guarda ni registra contraseñas, claves o tokens; las enmascara en la salida de PowerShell | improve | eng | packages/directory/src/powershell.ts:89 |  | implemented |
| CU-478 | create-user-hybrid/backend/services/validationService.js:203 | `collectSensitiveValues`: nunca guarda ni registra contraseñas, claves o tokens; las enmascara en la salida de PowerShell | improve | eng | packages/directory/src/powershell.ts:89 |  | implemented |
| CU-479 | create-user-hybrid/backend/services/validationService.js:219 | `discoveredSecrets`: nunca guarda ni registra contraseñas, claves o tokens; las enmascara en la salida de PowerShell | improve | eng | packages/directory/src/powershell.ts:89 |  | implemented |
| CU-480 | create-user-hybrid/backend/services/validationService.js:232 | `sanitizeValueForPersistence`: nunca guarda ni registra contraseñas, claves o tokens; las enmascara en la salida de PowerShell | improve | eng | packages/directory/src/powershell.ts:89 |  | implemented |
| CU-481 | create-user-hybrid/backend/services/validationService.js:244 | `sanitizeForPersistence`: nunca guarda ni registra contraseñas, claves o tokens; las enmascara en la salida de PowerShell | improve | eng | packages/directory/src/powershell.ts:89 |  | implemented |
| CU-482 | create-user-hybrid/backend/worker.js:23 | `isCloudReady`: espera de la licencia: V7 no aplica los grupos de la nube hasta que la cuenta tenga una licencia de Microsoft 365 (se puede apagar) y dice "esperando la licencia"; V8 aplica en cuanto la cuenta existe en Microsoft y espera solo si Microsoft o Exchange responden que aún no. Propongo agregar el ajuste "esperar la licencia antes de los grupos", encendido por defecto | improve | ask | modules/provisioning/src/job.ts:128 |  | read |
| CU-483 | create-user-hybrid/backend/worker.js:43 | `taskNeedsGraphSession`: qué tareas necesitan una sesión de Microsoft y cuáles esperan a la nube; V8 usa siempre el token de aplicación, sin sesión de operador | improve | eng | modules/provisioning/src/job.ts:128 |  | implemented |
| CU-484 | create-user-hybrid/backend/worker.js:48 | `taskNeedsCloudReadiness`: qué tareas necesitan una sesión de Microsoft y cuáles esperan a la nube; V8 usa siempre el token de aplicación, sin sesión de operador | improve | eng | modules/provisioning/src/job.ts:128 |  | implemented |
| CU-485 | create-user-hybrid/backend/worker.js:66 | `workerAppOnlyPreferred`: sesión de Microsoft del operador para el trabajador o aplicación sola; V8 usa solo la aplicación (ADR 0010) | drop | eng |  |  | dropped |
| CU-486 | create-user-hybrid/backend/worker.js:87 | `workerReqForTask`: sesión de Microsoft del operador para el trabajador o aplicación sola; V8 usa solo la aplicación (ADR 0010) | drop | eng |  |  | dropped |
| CU-487 | create-user-hybrid/backend/worker.js:108 | `retryDue`: un reintento programado no corre antes de su hora | improve | eng | modules/provisioning/src/job.ts:128 |  | implemented |
| CU-488 | create-user-hybrid/backend/worker.js:114 | `processTask`: una tarea con demasiados intentos (20) pasa a revisión; V8 falla tras 12 intentos con espera creciente | improve | eng | modules/provisioning/src/job.ts:119 |  | implemented |
| CU-489 | create-user-hybrid/backend/worker.js:198 | `isUserNotFound`: "usuario aún no existe en la nube" vuelve a esperar | improve | eng | modules/provisioning/src/job.ts:128 |  | implemented |
| CU-490 | create-user-hybrid/backend/worker.js:237 | `runOnce`: cada vuelta toma 5 tareas esperando o con reintento; V8 toma 25 de la nube y 40 de Exchange y recupera lo atascado | improve | eng | modules/provisioning/src/job.ts:128 |  | implemented |
| CU-491 | create-user-hybrid/backend/worker.js:238 | `shouldRetryPartial`: cada vuelta toma 5 tareas esperando o con reintento; V8 toma 25 de la nube y 40 de Exchange y recupera lo atascado | improve | eng | modules/provisioning/src/job.ts:128 |  | implemented |
| CU-492 | create-user-hybrid/backend/worker.js:302 | `normalizeAuthBlockedTasks`: devuelve a la cola automática las tareas que esperaban una sesión de Microsoft; V8 no necesita sesión | drop | eng |  |  | dropped |
| CU-493 | create-user-hybrid/backend/worker.js:356 | `start`: el trabajador arranca solo, cada 5 minutos, y muestra su estado; V8 usa la tarea frecuente de la plataforma y su estado en Salud | improve | eng | modules/provisioning/src/tasks.ts:11 |  | implemented |
| CU-494 | create-user-hybrid/backend/worker.js:385 | `stop`: el trabajador arranca solo, cada 5 minutos, y muestra su estado; V8 usa la tarea frecuente de la plataforma y su estado en Salud | improve | eng | modules/provisioning/src/tasks.ts:11 |  | implemented |
| CU-495 | create-user-hybrid/backend/worker.js:391 | `status`: el trabajador arranca solo, cada 5 minutos, y muestra su estado; V8 usa la tarea frecuente de la plataforma y su estado en Salud | improve | eng | modules/provisioning/src/tasks.ts:11 |  | implemented |
| CU-496 | public/create-user-hybrid/js/create-user-hybrid.js:51 | `$` | | | | | unread |
| CU-497 | public/create-user-hybrid/js/create-user-hybrid.js:52 | `$$` | | | | | unread |
| CU-498 | public/create-user-hybrid/js/create-user-hybrid.js:54 | `toast` | | | | | unread |
| CU-499 | public/create-user-hybrid/js/create-user-hybrid.js:62 | `setButtonLoading` | | | | | unread |
| CU-500 | public/create-user-hybrid/js/create-user-hybrid.js:82 | `statusTarget` | | | | | unread |
| CU-501 | public/create-user-hybrid/js/create-user-hybrid.js:95 | `setActionStatus` | | | | | unread |
| CU-502 | public/create-user-hybrid/js/create-user-hybrid.js:105 | `withButtonLoading` | | | | | unread |
| CU-503 | public/create-user-hybrid/js/create-user-hybrid.js:118 | `api` | | | | | unread |
| CU-504 | public/create-user-hybrid/js/create-user-hybrid.js:135 | `esc` | | | | | unread |
| CU-505 | public/create-user-hybrid/js/create-user-hybrid.js:139 | `table` | | | | | unread |
| CU-506 | public/create-user-hybrid/js/create-user-hybrid.js:144 | `setView` | | | | | unread |
| CU-507 | public/create-user-hybrid/js/create-user-hybrid.js:163 | `formJson` | | | | | unread |
| CU-508 | public/create-user-hybrid/js/create-user-hybrid.js:165 | `healthItems` | | | | | unread |
| CU-509 | public/create-user-hybrid/js/create-user-hybrid.js:179 | `exchangeReadinessItems` | | | | | unread |
| CU-510 | public/create-user-hybrid/js/create-user-hybrid.js:199 | `loadHealth` | | | | | unread |
| CU-511 | public/create-user-hybrid/js/create-user-hybrid.js:220 | `reconcileStepUpIdentity` | | | | | unread |
| CU-512 | public/create-user-hybrid/js/create-user-hybrid.js:231 | `showLogin` | | | | | unread |
| CU-513 | public/create-user-hybrid/js/create-user-hybrid.js:238 | `showApp` | | | | | unread |
| CU-514 | public/create-user-hybrid/js/create-user-hybrid.js:244 | `adLogin` | | | | | unread |
| CU-515 | public/create-user-hybrid/js/create-user-hybrid.js:269 | `microsoftLogin` | | | | | unread |
| CU-516 | public/create-user-hybrid/js/create-user-hybrid.js:289 | `onConnected` | | | | | unread |
| CU-517 | public/create-user-hybrid/js/create-user-hybrid.js:297 | `finalCheck` | | | | | unread |
| CU-518 | public/create-user-hybrid/js/create-user-hybrid.js:338 | `microsoftPopupProgress` | | | | | unread |
| CU-519 | public/create-user-hybrid/js/create-user-hybrid.js:345 | `logout` | | | | | unread |
| CU-520 | public/create-user-hybrid/js/create-user-hybrid.js:354 | `adLogout` | | | | | unread |
| CU-521 | public/create-user-hybrid/js/create-user-hybrid.js:364 | `progressiveUsers` | | | | | unread |
| CU-522 | public/create-user-hybrid/js/create-user-hybrid.js:371 | `loadScopes` | | | | | unread |
| CU-523 | public/create-user-hybrid/js/create-user-hybrid.js:378 | `loadOUs` | | | | | unread |
| CU-524 | public/create-user-hybrid/js/create-user-hybrid.js:385 | `refreshScopeLists` | | | | | unread |
| CU-525 | public/create-user-hybrid/js/create-user-hybrid.js:395 | `copyText` | | | | | unread |
| CU-526 | public/create-user-hybrid/js/create-user-hybrid.js:404 | `showCredentialModal` | | | | | unread |
| CU-527 | public/create-user-hybrid/js/create-user-hybrid.js:424 | `cleanupAndReset` | | | | | unread |
| CU-528 | public/create-user-hybrid/js/create-user-hybrid.js:441 | `handleBackdrop` | | | | | unread |
| CU-529 | public/create-user-hybrid/js/create-user-hybrid.js:445 | `handleKeydown` | | | | | unread |
| CU-530 | public/create-user-hybrid/js/create-user-hybrid.js:467 | `showAdPasswordModal` | | | | | unread |
| CU-531 | public/create-user-hybrid/js/create-user-hybrid.js:494 | `clearAndClose` | | | | | unread |
| CU-532 | public/create-user-hybrid/js/create-user-hybrid.js:501 | `handleConfirm` | | | | | unread |
| CU-533 | public/create-user-hybrid/js/create-user-hybrid.js:514 | `handleCancel` | | | | | unread |
| CU-534 | public/create-user-hybrid/js/create-user-hybrid.js:516 | `handleKeydown` | | | | | unread |
| CU-535 | public/create-user-hybrid/js/create-user-hybrid.js:524 | `handleBackdrop` | | | | | unread |
| CU-536 | public/create-user-hybrid/js/create-user-hybrid.js:528 | `handleToggle` | | | | | unread |
| CU-537 | public/create-user-hybrid/js/create-user-hybrid.js:535 | `cleanup` | | | | | unread |
| CU-538 | public/create-user-hybrid/js/create-user-hybrid.js:560 | `resetAdAttributeState` | | | | | unread |
| CU-539 | public/create-user-hybrid/js/create-user-hybrid.js:576 | `handleTemplateSelected` | | | | | unread |
| CU-540 | public/create-user-hybrid/js/create-user-hybrid.js:598 | `handleIdentityChanged` | | | | | unread |
| CU-541 | public/create-user-hybrid/js/create-user-hybrid.js:604 | `handleAttributeChanged` | | | | | unread |
| CU-542 | public/create-user-hybrid/js/create-user-hybrid.js:617 | `resolveProvisioningValues` | | | | | unread |
| CU-543 | public/create-user-hybrid/js/create-user-hybrid.js:620 | `resolve` | | | | | unread |
| CU-544 | public/create-user-hybrid/js/create-user-hybrid.js:637 | `updateFieldBadge` | | | | | unread |
| CU-545 | public/create-user-hybrid/js/create-user-hybrid.js:656 | `updateFieldBadges` | | | | | unread |
| CU-546 | public/create-user-hybrid/js/create-user-hybrid.js:660 | `canResolveAdAttributes` | | | | | unread |
| CU-547 | public/create-user-hybrid/js/create-user-hybrid.js:667 | `updateAdAttributesSummary` | | | | | unread |
| CU-548 | public/create-user-hybrid/js/create-user-hybrid.js:679 | `shouldAutoExpandAdAttributes` | | | | | unread |
| CU-549 | public/create-user-hybrid/js/create-user-hybrid.js:687 | `setAdAttributesOpen` | | | | | unread |
| CU-550 | public/create-user-hybrid/js/create-user-hybrid.js:696 | `updateAdAttributesDisclosure` | | | | | unread |
| CU-551 | public/create-user-hybrid/js/create-user-hybrid.js:703 | `resolveAdAttributesFromTemplateIfReady` | | | | | unread |
| CU-552 | public/create-user-hybrid/js/create-user-hybrid.js:722 | `updateGeneratedAccountPreview` | | | | | unread |
| CU-553 | public/create-user-hybrid/js/create-user-hybrid.js:728 | `set` | | | | | unread |
| CU-554 | public/create-user-hybrid/js/create-user-hybrid.js:770 | `resetGeneratedAccountPreview` | | | | | unread |
| CU-555 | public/create-user-hybrid/js/create-user-hybrid.js:790 | `buildPreviewPayload` | | | | | unread |
| CU-556 | public/create-user-hybrid/js/create-user-hybrid.js:810 | `buildCreatePayload` | | | | | unread |
| CU-557 | public/create-user-hybrid/js/create-user-hybrid.js:819 | `requiredMissing` | | | | | unread |
| CU-558 | public/create-user-hybrid/js/create-user-hybrid.js:830 | `requiredForCreate` | | | | | unread |
| CU-559 | public/create-user-hybrid/js/create-user-hybrid.js:837 | `setPlanStatus` | | | | | unread |
| CU-560 | public/create-user-hybrid/js/create-user-hybrid.js:845 | `schedulePreview` | | | | | unread |
| CU-561 | public/create-user-hybrid/js/create-user-hybrid.js:873 | `manualCloudStatusText` | | | | | unread |
| CU-562 | public/create-user-hybrid/js/create-user-hybrid.js:889 | `runProvisioningPreview` | | | | | unread |
| CU-563 | public/create-user-hybrid/js/create-user-hybrid.js:978 | `cloudKey` | | | | | unread |
| CU-564 | public/create-user-hybrid/js/create-user-hybrid.js:982 | `planEdits` | | | | | unread |
| CU-565 | public/create-user-hybrid/js/create-user-hybrid.js:988 | `createBlocked` | | | | | unread |
| CU-566 | public/create-user-hybrid/js/create-user-hybrid.js:994 | `updateCreateGate` | | | | | unread |
| CU-567 | public/create-user-hybrid/js/create-user-hybrid.js:1001 | `privilegedConfirmation` | | | | | unread |
| CU-568 | public/create-user-hybrid/js/create-user-hybrid.js:1008 | `privilegedBlocked` | | | | | unread |
| CU-569 | public/create-user-hybrid/js/create-user-hybrid.js:1018 | `clearPrivilegedInputs` | | | | | unread |
| CU-570 | public/create-user-hybrid/js/create-user-hybrid.js:1023 | `renderPrivilegedBox` | | | | | unread |
| CU-571 | public/create-user-hybrid/js/create-user-hybrid.js:1030 | `names` | | | | | unread |
| CU-572 | public/create-user-hybrid/js/create-user-hybrid.js:1043 | `refreshPrivileged` | | | | | unread |
| CU-573 | public/create-user-hybrid/js/create-user-hybrid.js:1070 | `sharedMailboxGroupKey` | | | | | unread |
| CU-574 | public/create-user-hybrid/js/create-user-hybrid.js:1074 | `isSharedMailboxWarning` | | | | | unread |
| CU-575 | public/create-user-hybrid/js/create-user-hybrid.js:1079 | `warningText` | | | | | unread |
| CU-576 | public/create-user-hybrid/js/create-user-hybrid.js:1083 | `mergeWarnings` | | | | | unread |
| CU-577 | public/create-user-hybrid/js/create-user-hybrid.js:1094 | `templateIdentityHints` | | | | | unread |
| CU-578 | public/create-user-hybrid/js/create-user-hybrid.js:1104 | `loadSharedMailboxPreview` | | | | | unread |
| CU-579 | public/create-user-hybrid/js/create-user-hybrid.js:1138 | `stopSharedMailboxPolling` | | | | | unread |
| CU-580 | public/create-user-hybrid/js/create-user-hybrid.js:1144 | `shouldPollSharedMailbox` | | | | | unread |
| CU-581 | public/create-user-hybrid/js/create-user-hybrid.js:1150 | `updateSharedMailboxPolling` | | | | | unread |
| CU-582 | public/create-user-hybrid/js/create-user-hybrid.js:1159 | `sharedMailboxStatusHtml` | | | | | unread |
| CU-583 | public/create-user-hybrid/js/create-user-hybrid.js:1212 | `compactDecisionBadges` | | | | | unread |
| CU-584 | public/create-user-hybrid/js/create-user-hybrid.js:1226 | `compactAdItem` | | | | | unread |
| CU-585 | public/create-user-hybrid/js/create-user-hybrid.js:1235 | `compactCloudItem` | | | | | unread |
| CU-586 | public/create-user-hybrid/js/create-user-hybrid.js:1245 | `compactSharedMailboxGroup` | | | | | unread |
| CU-587 | public/create-user-hybrid/js/create-user-hybrid.js:1256 | `buildCollapsibleSection` | | | | | unread |
| CU-588 | public/create-user-hybrid/js/create-user-hybrid.js:1262 | `buildCloudSectionsByType` | | | | | unread |
| CU-589 | public/create-user-hybrid/js/create-user-hybrid.js:1267 | `isShared` | | | | | unread |
| CU-590 | public/create-user-hybrid/js/create-user-hybrid.js:1296 | `bindCollapsibles` | | | | | unread |
| CU-591 | public/create-user-hybrid/js/create-user-hybrid.js:1311 | `bindRemoveButtons` | | | | | unread |
| CU-592 | public/create-user-hybrid/js/create-user-hybrid.js:1332 | `bindAdAddControls` | | | | | unread |
| CU-593 | public/create-user-hybrid/js/create-user-hybrid.js:1368 | `bindCloudAddControls` | | | | | unread |
| CU-594 | public/create-user-hybrid/js/create-user-hybrid.js:1412 | `renderPlan` | | | | | unread |
| CU-595 | public/create-user-hybrid/js/create-user-hybrid.js:1476 | `initCreateUserWorkflow` | | | | | unread |
| CU-596 | public/create-user-hybrid/js/create-user-hybrid.js:1539 | `createUser` | | | | | unread |
| CU-597 | public/create-user-hybrid/js/create-user-hybrid.js:1565 | `resetAfterSuccess` | | | | | unread |
| CU-598 | public/create-user-hybrid/js/create-user-hybrid.js:1608 | `renderPrivilegedList` | | | | | unread |
| CU-599 | public/create-user-hybrid/js/create-user-hybrid.js:1626 | `loadPrivilegedList` | | | | | unread |
| CU-600 | public/create-user-hybrid/js/create-user-hybrid.js:1636 | `bindPrivilegedList` | | | | | unread |
| CU-601 | public/create-user-hybrid/js/create-user-hybrid.js:1676 | `cloudTypeLabel` | | | | | unread |
| CU-602 | public/create-user-hybrid/js/create-user-hybrid.js:1681 | `permissionLabel` | | | | | unread |
| CU-603 | public/create-user-hybrid/js/create-user-hybrid.js:1690 | `renderTaskView` | | | | | unread |
| CU-604 | public/create-user-hybrid/js/create-user-hybrid.js:1698 | `memberRow` | | | | | unread |
| CU-605 | public/create-user-hybrid/js/create-user-hybrid.js:1765 | `pendingBlockingCondition` | | | | | unread |
| CU-606 | public/create-user-hybrid/js/create-user-hybrid.js:1784 | `pendingDiagnostics` | | | | | unread |
| CU-607 | public/create-user-hybrid/js/create-user-hybrid.js:1804 | `isPendingActive` | | | | | unread |
| CU-608 | public/create-user-hybrid/js/create-user-hybrid.js:1805 | `isPendingCompleted` | | | | | unread |
| CU-609 | public/create-user-hybrid/js/create-user-hybrid.js:1806 | `isPendingFailed` | | | | | unread |
| CU-610 | public/create-user-hybrid/js/create-user-hybrid.js:1808 | `pendingTasksHaveActiveStatus` | | | | | unread |
| CU-611 | public/create-user-hybrid/js/create-user-hybrid.js:1815 | `stopPendingPolling` | | | | | unread |
| CU-612 | public/create-user-hybrid/js/create-user-hybrid.js:1820 | `updatePendingPolling` | | | | | unread |
| CU-613 | public/create-user-hybrid/js/create-user-hybrid.js:1847 | `pendingActionButtons` | | | | | unread |
| CU-614 | public/create-user-hybrid/js/create-user-hybrid.js:1877 | `clearStepUpPassword` | | | | | unread |
| CU-615 | public/create-user-hybrid/js/create-user-hybrid.js:1883 | `discardStepUpGrant` | | | | | unread |
| CU-616 | public/create-user-hybrid/js/create-user-hybrid.js:1887 | `setStepUpError` | | | | | unread |
| CU-617 | public/create-user-hybrid/js/create-user-hybrid.js:1894 | `closeStepUp` | | | | | unread |
| CU-618 | public/create-user-hybrid/js/create-user-hybrid.js:1912 | `requestStepUp` | | | | | unread |
| CU-619 | public/create-user-hybrid/js/create-user-hybrid.js:1947 | `applyGrant` | | | | | unread |
| CU-620 | public/create-user-hybrid/js/create-user-hybrid.js:1953 | `submitAdStepUp` | | | | | unread |
| CU-621 | public/create-user-hybrid/js/create-user-hybrid.js:1979 | `requestAdStepUpDirect` | | | | | unread |
| CU-622 | public/create-user-hybrid/js/create-user-hybrid.js:1999 | `startMicrosoftStepUp` | | | | | unread |
| CU-623 | public/create-user-hybrid/js/create-user-hybrid.js:2035 | `wireStepUp` | | | | | unread |
| CU-624 | public/create-user-hybrid/js/create-user-hybrid.js:2063 | `initMembershipReview` | | | | | unread |
| CU-625 | public/create-user-hybrid/js/create-user-hybrid.js:2096 | `pendingDrawerEls` | | | | | unread |
| CU-626 | public/create-user-hybrid/js/create-user-hybrid.js:2104 | `renderPendingDetail` | | | | | unread |
| CU-627 | public/create-user-hybrid/js/create-user-hybrid.js:2130 | `openPendingDetail` | | | | | unread |
| CU-628 | public/create-user-hybrid/js/create-user-hybrid.js:2153 | `closePendingDetail` | | | | | unread |
| CU-629 | public/create-user-hybrid/js/create-user-hybrid.js:2165 | `wirePendingDrawer` | | | | | unread |
| CU-630 | public/create-user-hybrid/js/create-user-hybrid.js:2177 | `renderPendingList` | | | | | unread |
| CU-631 | public/create-user-hybrid/js/create-user-hybrid.js:2188 | `fBtn` | | | | | unread |
| CU-632 | public/create-user-hybrid/js/create-user-hybrid.js:2192 | `taskBadge` | | | | | unread |
| CU-633 | public/create-user-hybrid/js/create-user-hybrid.js:2196 | `taskProgress` | | | | | unread |
| CU-634 | public/create-user-hybrid/js/create-user-hybrid.js:2203 | `taskDetail` | | | | | unread |
| CU-635 | public/create-user-hybrid/js/create-user-hybrid.js:2251 | `loadPendingCloudTasks` | | | | | unread |
| CU-636 | public/create-user-hybrid/js/create-user-hybrid.js:2264 | `activityLabel` | | | | | unread |
| CU-637 | public/create-user-hybrid/js/create-user-hybrid.js:2268 | `resultBadgeClass` | | | | | unread |
| CU-638 | public/create-user-hybrid/js/create-user-hybrid.js:2276 | `normalizeActor` | | | | | unread |
| CU-639 | public/create-user-hybrid/js/create-user-hybrid.js:2281 | `activityDetailHtml` | | | | | unread |
| CU-640 | public/create-user-hybrid/js/create-user-hybrid.js:2309 | `renderOperatorActivity` | | | | | unread |
| CU-641 | public/create-user-hybrid/js/create-user-hybrid.js:2323 | `renderSessionTimeline` | | | | | unread |
| CU-642 | public/create-user-hybrid/js/create-user-hybrid.js:2345 | `renderCloudActions` | | | | | unread |
| CU-643 | public/create-user-hybrid/js/create-user-hybrid.js:2358 | `renderSystemTrace` | | | | | unread |
| CU-644 | public/create-user-hybrid/js/create-user-hybrid.js:2359 | `applyFilters` | | | | | unread |
| CU-645 | public/create-user-hybrid/js/create-user-hybrid.js:2384 | `loadActivitySummary` | | | | | unread |
| CU-646 | public/create-user-hybrid/js/create-user-hybrid.js:2389 | `fmtTime` | | | | | unread |
| CU-647 | public/create-user-hybrid/js/create-user-hybrid.js:2413 | `loadActivity` | | | | | unread |
| CU-648 | public/create-user-hybrid/js/create-user-hybrid.js:2468 | `bootstrap` | | | | | unread |
| CU-649 | public/create-user-hybrid/js/membership-review-workspace.js:8 | `$` | | | | | unread |
| CU-650 | public/create-user-hybrid/js/membership-review-workspace.js:9 | `$$` | | | | | unread |
| CU-651 | public/create-user-hybrid/js/membership-review-workspace.js:10 | `esc` | | | | | unread |
| CU-652 | public/create-user-hybrid/js/membership-review-workspace.js:42 | `setStatus` | | | | | unread |
| CU-653 | public/create-user-hybrid/js/membership-review-workspace.js:49 | `focusable` | | | | | unread |
| CU-654 | public/create-user-hybrid/js/membership-review-workspace.js:54 | `trapFocus` | | | | | unread |
| CU-655 | public/create-user-hybrid/js/membership-review-workspace.js:64 | `allMemberships` | | | | | unread |
| CU-656 | public/create-user-hybrid/js/membership-review-workspace.js:74 | `membershipTargetId` | | | | | unread |
| CU-657 | public/create-user-hybrid/js/membership-review-workspace.js:81 | `resourceTypeOf` | | | | | unread |
| CU-658 | public/create-user-hybrid/js/membership-review-workspace.js:82 | `discoverySourceOf` | | | | | unread |
| CU-659 | public/create-user-hybrid/js/membership-review-workspace.js:83 | `writeAuthorityOf` | | | | | unread |
| CU-660 | public/create-user-hybrid/js/membership-review-workspace.js:86 | `relationshipOf` | | | | | unread |
| CU-661 | public/create-user-hybrid/js/membership-review-workspace.js:96 | `manualWritesAllowed` | | | | | unread |
| CU-662 | public/create-user-hybrid/js/membership-review-workspace.js:100 | `actionReadinessExplanation` | | | | | unread |
| CU-663 | public/create-user-hybrid/js/membership-review-workspace.js:121 | `canOfferRemove` | | | | | unread |
| CU-664 | public/create-user-hybrid/js/membership-review-workspace.js:133 | `readOnlyReason` | | | | | unread |
| CU-665 | public/create-user-hybrid/js/membership-review-workspace.js:160 | `renderPolicyStatus` | | | | | unread |
| CU-666 | public/create-user-hybrid/js/membership-review-workspace.js:179 | `sourceCounts` | | | | | unread |
| CU-667 | public/create-user-hybrid/js/membership-review-workspace.js:188 | `renderUser` | | | | | unread |
| CU-668 | public/create-user-hybrid/js/membership-review-workspace.js:230 | `renderSourceWarnings` | | | | | unread |
| CU-669 | public/create-user-hybrid/js/membership-review-workspace.js:242 | `renderSummary` | | | | | unread |
| CU-670 | public/create-user-hybrid/js/membership-review-workspace.js:258 | `tabMatches` | | | | | unread |
| CU-671 | public/create-user-hybrid/js/membership-review-workspace.js:264 | `filteredMemberships` | | | | | unread |
| CU-672 | public/create-user-hybrid/js/membership-review-workspace.js:281 | `compactStatus` | | | | | unread |
| CU-673 | public/create-user-hybrid/js/membership-review-workspace.js:288 | `categoryPagination` | | | | | unread |
| CU-674 | public/create-user-hybrid/js/membership-review-workspace.js:300 | `membershipRow` | | | | | unread |
| CU-675 | public/create-user-hybrid/js/membership-review-workspace.js:312 | `sharedMailboxRow` | | | | | unread |
| CU-676 | public/create-user-hybrid/js/membership-review-workspace.js:323 | `renderMemberships` | | | | | unread |
| CU-677 | public/create-user-hybrid/js/membership-review-workspace.js:352 | `open` | | | | | unread |
| CU-678 | public/create-user-hybrid/js/membership-review-workspace.js:385 | `renderWorkspace` | | | | | unread |
| CU-679 | public/create-user-hybrid/js/membership-review-workspace.js:400 | `findMembership` | | | | | unread |
| CU-680 | public/create-user-hybrid/js/membership-review-workspace.js:404 | `selectUser` | | | | | unread |
| CU-681 | public/create-user-hybrid/js/membership-review-workspace.js:433 | `changeUser` | | | | | unread |
| CU-682 | public/create-user-hybrid/js/membership-review-workspace.js:447 | `searchUsers` | | | | | unread |
| CU-683 | public/create-user-hybrid/js/membership-review-workspace.js:463 | `detailRows` | | | | | unread |
| CU-684 | public/create-user-hybrid/js/membership-review-workspace.js:468 | `renderDetail` | | | | | unread |
| CU-685 | public/create-user-hybrid/js/membership-review-workspace.js:518 | `openDetail` | | | | | unread |
| CU-686 | public/create-user-hybrid/js/membership-review-workspace.js:529 | `openUserDetail` | | | | | unread |
| CU-687 | public/create-user-hybrid/js/membership-review-workspace.js:555 | `closeDetail` | | | | | unread |
| CU-688 | public/create-user-hybrid/js/membership-review-workspace.js:563 | `operationContext` | | | | | unread |
| CU-689 | public/create-user-hybrid/js/membership-review-workspace.js:578 | `previewUrl` | | | | | unread |
| CU-690 | public/create-user-hybrid/js/membership-review-workspace.js:584 | `authorizeAndExecute` | | | | | unread |
| CU-691 | public/create-user-hybrid/js/membership-review-workspace.js:661 | `removeContextHtml` | | | | | unread |
| CU-692 | public/create-user-hybrid/js/membership-review-workspace.js:673 | `clearRemoveCredentials` | | | | | unread |
| CU-693 | public/create-user-hybrid/js/membership-review-workspace.js:680 | `resetRemoveForm` | | | | | unread |
| CU-694 | public/create-user-hybrid/js/membership-review-workspace.js:693 | `syncRemoveAdCredentialGate` | | | | | unread |
| CU-695 | public/create-user-hybrid/js/membership-review-workspace.js:700 | `openRemove` | | | | | unread |
| CU-696 | public/create-user-hybrid/js/membership-review-workspace.js:715 | `removeFocusFallback` | | | | | unread |
| CU-697 | public/create-user-hybrid/js/membership-review-workspace.js:721 | `closeRemove` | | | | | unread |
| CU-698 | public/create-user-hybrid/js/membership-review-workspace.js:733 | `refreshSelectedMembershipContext` | | | | | unread |
| CU-699 | public/create-user-hybrid/js/membership-review-workspace.js:751 | `confirmRemove` | | | | | unread |
| CU-700 | public/create-user-hybrid/js/membership-review-workspace.js:818 | `configureExchangeAdd` | | | | | unread |
| CU-701 | public/create-user-hybrid/js/membership-review-workspace.js:826 | `configureAdGraphSourceAvailability` | | | | | unread |
| CU-702 | public/create-user-hybrid/js/membership-review-workspace.js:835 | `selectEnabledAddSource` | | | | | unread |
| CU-703 | public/create-user-hybrid/js/membership-review-workspace.js:844 | `openAdd` | | | | | unread |
| CU-704 | public/create-user-hybrid/js/membership-review-workspace.js:864 | `closeAdd` | | | | | unread |
| CU-705 | public/create-user-hybrid/js/membership-review-workspace.js:874 | `updateAddPermission` | | | | | unread |
| CU-706 | public/create-user-hybrid/js/membership-review-workspace.js:880 | `clearAddCredentials` | | | | | unread |
| CU-707 | public/create-user-hybrid/js/membership-review-workspace.js:887 | `searchResources` | | | | | unread |
| CU-708 | public/create-user-hybrid/js/membership-review-workspace.js:919 | `confirmAdd` | | | | | unread |
| CU-709 | public/create-user-hybrid/js/membership-review-workspace.js:973 | `wireDialog` | | | | | unread |
| CU-710 | public/create-user-hybrid/js/membership-review-workspace.js:982 | `init` | | | | | unread |
| CU-711 | public/create-user-hybrid/js/provisioning-plan-model.js:19 | `escapeHtml` | | | | | unread |
| CU-712 | public/create-user-hybrid/js/provisioning-plan-model.js:25 | `sharedMailboxKey` | | | | | unread |
| CU-713 | public/create-user-hybrid/js/provisioning-plan-model.js:30 | `membershipKey` | | | | | unread |
| CU-714 | public/create-user-hybrid/js/provisioning-plan-model.js:40 | `createPlanEdits` | | | | | unread |
| CU-715 | public/create-user-hybrid/js/provisioning-plan-model.js:47 | `isMailbox` | | | | | unread |
| CU-716 | public/create-user-hybrid/js/provisioning-plan-model.js:49 | `add` | | | | | unread |
| CU-717 | public/create-user-hybrid/js/provisioning-plan-model.js:55 | `remove` | | | | | unread |
| CU-718 | public/create-user-hybrid/js/provisioning-plan-model.js:60 | `removeMailbox` | | | | | unread |
| CU-719 | public/create-user-hybrid/js/provisioning-plan-model.js:64 | `clearRemovals` | | | | | unread |
| CU-720 | public/create-user-hybrid/js/provisioning-plan-model.js:67 | `apply` | | | | | unread |
| CU-721 | public/create-user-hybrid/js/provisioning-plan-model.js:81 | `permissionLabel` | | | | | unread |
| CU-722 | public/create-user-hybrid/js/provisioning-plan-model.js:89 | `permissionBadges` | | | | | unread |
| CU-723 | public/create-user-hybrid/js/provisioning-plan-model.js:94 | `categoryForMembership` | | | | | unread |
| CU-724 | public/create-user-hybrid/js/provisioning-plan-model.js:109 | `tabForMembership` | | | | | unread |
| CU-725 | public/create-user-hybrid/js/provisioning-plan-model.js:116 | `groupMemberships` | | | | | unread |
| CU-726 | public/create-user-hybrid/js/provisioning-plan-model.js:126 | `groupSharedMailboxes` | | | | | unread |
| CU-727 | public/create-user-hybrid/js/provisioning-plan-model.js:136 | `categoryForPlanItem` | | | | | unread |
| CU-728 | public/create-user-hybrid/js/provisioning-plan-model.js:147 | `consistencyCounts` | | | | | unread |
| CU-729 | public/create-user-hybrid/js/provisioning-plan-model.js:148 | `countRows` | | | | | unread |
| CU-730 | public/create-user-hybrid/js/provisioning-plan-model.js:173 | `buildAccordion` | | | | | unread |
| CU-731 | test/create-user-hybrid/apply-cloud-item-boolean-state.test.js:19 | `psLiteral` | | | | | unread |
| CU-732 | test/create-user-hybrid/apply-cloud-item-boolean-state.test.js:23 | `fullAccessRow` | | | | | unread |
| CU-733 | test/create-user-hybrid/apply-cloud-item-boolean-state.test.js:33 | `runFullAccessFixture` | | | | | unread |
| CU-734 | test/create-user-hybrid/apply-cloud-item-boolean-state.test.js:80 | `workerContext` | | | | | unread |
| CU-735 | test/create-user-hybrid/apply-cloud-item-boolean-state.test.js:91 | `psResultFromFixture` | | | | | unread |
| CU-736 | test/create-user-hybrid/credential-reset-behaviour.test.js:44 | `extractFunction` | | | | | unread |
| CU-737 | test/create-user-hybrid/credential-reset-behaviour.test.js:57 | `makeElement` | | | | | unread |
| CU-738 | test/create-user-hybrid/credential-reset-behaviour.test.js:74 | `addEventListener` | | | | | unread |
| CU-739 | test/create-user-hybrid/credential-reset-behaviour.test.js:81 | `__dispatch` | | | | | unread |
| CU-740 | test/create-user-hybrid/credential-reset-behaviour.test.js:87 | `makeDom` | | | | | unread |
| CU-741 | test/create-user-hybrid/credential-reset-behaviour.test.js:96 | `addEventListener` | | | | | unread |
| CU-742 | test/create-user-hybrid/credential-reset-behaviour.test.js:101 | `__dispatch` | | | | | unread |
| CU-743 | test/create-user-hybrid/credential-reset-behaviour.test.js:115 | `loadCredentialModal` | | | | | unread |
| CU-744 | test/create-user-hybrid/credential-reset-behaviour.test.js:246 | `loadResolveProvisioningValues` | | | | | unread |
| CU-745 | test/create-user-hybrid/enterprise-contract.test.js:22 | `app` | | | | | unread |
| CU-746 | test/create-user-hybrid/enterprise-contract.test.js:35 | `withServer` | | | | | unread |
| CU-747 | test/create-user-hybrid/exchange-legacy-characterization.test.js:31 | `makeTask` | | | | | unread |
| CU-748 | test/create-user-hybrid/exchange-legacy-characterization.test.js:35 | `withPowerShell` | | | | | unread |
| CU-749 | test/create-user-hybrid/exchange-membership-adapter.test.js:31 | `setFlags` | | | | | unread |
| CU-750 | test/create-user-hybrid/exchange-membership-adapter.test.js:32 | `setManualIdentity` | | | | | unread |
| CU-751 | test/create-user-hybrid/exchange-membership-adapter.test.js:33 | `setWorkerIdentity` | | | | | unread |
| CU-752 | test/create-user-hybrid/exchange-membership-adapter.test.js:39 | `context` | | | | | unread |
| CU-753 | test/create-user-hybrid/exchange-membership-adapter.test.js:43 | `state` | | | | | unread |
| CU-754 | test/create-user-hybrid/exchange-readiness-production-gates.test.js:10 | `read` | | | | | unread |
| CU-755 | test/create-user-hybrid/lot1-writes-and-privileges.test.js:32 | `setup` | | | | | unread |
| CU-756 | test/create-user-hybrid/lot1-writes-and-privileges.test.js:57 | `request` | | | | | unread |
| CU-757 | test/create-user-hybrid/lot1-writes-and-privileges.test.js:58 | `account` | | | | | unread |
| CU-758 | test/create-user-hybrid/lot1-writes-and-privileges.test.js:62 | `confirmation` | | | | | unread |
| CU-759 | test/create-user-hybrid/lot1-writes-and-privileges.test.js:64 | `authorizeGroups` | | | | | unread |
| CU-760 | test/create-user-hybrid/lot1-writes-and-privileges.test.js:70 | `attempt` | | | | | unread |
| CU-761 | test/create-user-hybrid/lot1-writes-and-privileges.test.js:176 | `failOn` | | | | | unread |
| CU-762 | test/create-user-hybrid/lot1-writes-and-privileges.test.js:177 | `attempt` | | | | | unread |
| CU-763 | test/create-user-hybrid/lot8-queue-identity-and-sync.test.js:31 | `read` | | | | | unread |
| CU-764 | test/create-user-hybrid/lot8-queue-identity-and-sync.test.js:33 | `withEnv` | | | | | unread |
| CU-765 | test/create-user-hybrid/lot8-queue-identity-and-sync.test.js:35 | `apply` | | | | | unread |
| CU-766 | test/create-user-hybrid/lot8-queue-identity-and-sync.test.js:44 | `replace` | | | | | unread |
| CU-767 | test/create-user-hybrid/lot8-queue-identity-and-sync.test.js:52 | `newAccount` | | | | | unread |
| CU-768 | test/create-user-hybrid/lot8-queue-identity-and-sync.test.js:127 | `url` | | | | | unread |
| CU-769 | test/create-user-hybrid/lot8-queue-identity-and-sync.test.js:148 | `row` | | | | | unread |
| CU-770 | test/create-user-hybrid/lot8-queue-identity-and-sync.test.js:176 | `warned` | | | | | unread |
| CU-771 | test/create-user-hybrid/membership-review-classification.test.js:25 | `adCtx` | | | | | unread |
| CU-772 | test/create-user-hybrid/membership-review-classification.test.js:107 | `graphCtx` | | | | | unread |
| CU-773 | test/create-user-hybrid/membership-review-license-readiness.test.js:10 | `read` | | | | | unread |
| CU-774 | test/create-user-hybrid/membership-review-mount.test.js:34 | `makeApp` | | | | | unread |
| CU-775 | test/create-user-hybrid/membership-review-mount.test.js:48 | `withServer` | | | | | unread |
| CU-776 | test/create-user-hybrid/membership-review-mount.test.js:55 | `get` | | | | | unread |
| CU-777 | test/create-user-hybrid/membership-review-phase8c.test.js:11 | `read` | | | | | unread |
| CU-778 | test/create-user-hybrid/membership-review-phase8c.test.js:24 | `loadModel` | | | | | unread |
| CU-779 | test/create-user-hybrid/membership-review-phase8d.test.js:11 | `read` | | | | | unread |
| CU-780 | test/create-user-hybrid/membership-review-phase8d.test.js:16 | `group` | | | | | unread |
| CU-781 | test/create-user-hybrid/membership-review-phase8d.test.js:121 | `makeWorkspaceHarness` | | | | | unread |
| CU-782 | test/create-user-hybrid/membership-review-phase8d.test.js:168 | `submit` | | | | | unread |
| CU-783 | test/create-user-hybrid/membership-review-phase8e.test.js:11 | `read` | | | | | unread |
| CU-784 | test/create-user-hybrid/membership-review-phase8e.test.js:17 | `directContext` | | | | | unread |
| CU-785 | test/create-user-hybrid/membership-review-phase8e.test.js:18 | `richAd` | | | | | unread |
| CU-786 | test/create-user-hybrid/membership-review-phase8e.test.js:24 | `graphGroup` | | | | | unread |
| CU-787 | test/create-user-hybrid/membership-review-phase8f.test.js:10 | `read` | | | | | unread |
| CU-788 | test/create-user-hybrid/membership-review-phasea-semantics.test.js:12 | `read` | | | | | unread |
| CU-789 | test/create-user-hybrid/membership-review-release-scope.test.js:12 | `read` | | | | | unread |
| CU-790 | test/create-user-hybrid/membership-review-release-scope.test.js:33 | `app` | | | | | unread |
| CU-791 | test/create-user-hybrid/membership-review-release-scope.test.js:41 | `asyncRoute` | | | | | unread |
| CU-792 | test/create-user-hybrid/membership-review-release-scope.test.js:47 | `withServer` | | | | | unread |
| CU-793 | test/create-user-hybrid/membership-review-routes.test.js:22 | `asyncRoute` | | | | | unread |
| CU-794 | test/create-user-hybrid/membership-review-routes.test.js:24 | `buildApp` | | | | | unread |
| CU-795 | test/create-user-hybrid/membership-review-routes.test.js:28 | `requireAdmin` | | | | | unread |
| CU-796 | test/create-user-hybrid/membership-review-routes.test.js:34 | `withServer` | | | | | unread |
| CU-797 | test/create-user-hybrid/membership-review-routes.test.js:41 | `get` | | | | | unread |
| CU-798 | test/create-user-hybrid/membership-review-write-readiness-ui.test.js:26 | `read` | | | | | unread |
| CU-799 | test/create-user-hybrid/membership-review-write-readiness-ui.test.js:30 | `directContext` | | | | | unread |
| CU-800 | test/create-user-hybrid/membership-review-write-readiness-ui.test.js:31 | `richAd` | | | | | unread |
| CU-801 | test/create-user-hybrid/membership-review-write-readiness-ui.test.js:37 | `graphGroup` | | | | | unread |
| CU-802 | test/create-user-hybrid/membership-review-write-readiness-ui.test.js:43 | `loadWorkspace` | | | | | unread |
| CU-803 | test/create-user-hybrid/membership-review-write-readiness-ui.test.js:55 | `uiElement` | | | | | unread |
| CU-804 | test/create-user-hybrid/membership-review-write-readiness-ui.test.js:62 | `adMembership` | | | | | unread |
| CU-805 | test/create-user-hybrid/membership-review-write-readiness-ui.test.js:66 | `graphMembership` | | | | | unread |
| CU-806 | test/create-user-hybrid/membership-review-write-readiness-ui.test.js:70 | `exchangeDlMembership` | | | | | unread |
| CU-807 | test/create-user-hybrid/membership-review-write-readiness-ui.test.js:74 | `readyExchangeReadiness` | | | | | unread |
| CU-808 | test/create-user-hybrid/membership-write-policy.test.js:31 | `restoreEnv` | | | | | unread |
| CU-809 | test/create-user-hybrid/membership-write-policy.test.js:37 | `clearAll` | | | | | unread |
| CU-810 | test/create-user-hybrid/membership-write-policy.test.js:38 | `set` | | | | | unread |
| CU-811 | test/create-user-hybrid/membership-write-policy.test.js:42 | `deniedReason` | | | | | unread |
| CU-812 | test/create-user-hybrid/membership-write-policy.test.js:290 | `makeApp` | | | | | unread |
| CU-813 | test/create-user-hybrid/membership-write-policy.test.js:298 | `withServer` | | | | | unread |
| CU-814 | test/create-user-hybrid/membership-writes.test.js:25 | `makeApp` | | | | | unread |
| CU-815 | test/create-user-hybrid/membership-writes.test.js:34 | `withServer` | | | | | unread |
| CU-816 | test/create-user-hybrid/membership-writes.test.js:41 | `issueAdGrant` | | | | | unread |
| CU-817 | test/create-user-hybrid/membership-writes.test.js:50 | `writeBody` | | | | | unread |
| CU-818 | test/create-user-hybrid/microsoft-reauth.test.js:26 | `makeApp` | | | | | unread |
| CU-819 | test/create-user-hybrid/microsoft-reauth.test.js:43 | `withServer` | | | | | unread |
| CU-820 | test/create-user-hybrid/microsoft-reauth.test.js:50 | `request` | | | | | unread |
| CU-821 | test/create-user-hybrid/microsoft-reauth.test.js:71 | `jwt` | | | | | unread |
| CU-822 | test/create-user-hybrid/microsoft-reauth.test.js:75 | `oauthFetch` | | | | | unread |
| CU-823 | test/create-user-hybrid/microsoft-reauth.test.js:90 | `countGrants` | | | | | unread |
| CU-824 | test/create-user-hybrid/pending-detail-persistence.test.js:30 | `extractFunction` | | | | | unread |
| CU-825 | test/create-user-hybrid/pending-detail-persistence.test.js:48 | `makeEl` | | | | | unread |
| CU-826 | test/create-user-hybrid/pending-detail-persistence.test.js:64 | `querySelector` | | | | | unread |
| CU-827 | test/create-user-hybrid/pending-detail-persistence.test.js:83 | `makeSandbox` | | | | | unread |
| CU-828 | test/create-user-hybrid/phase8f2-production-audit.test.js:10 | `read` | | | | | unread |
| CU-829 | test/create-user-hybrid/review-fixes-round3.test.js:9 | `svc` | | | | | unread |
| CU-830 | test/create-user-hybrid/review-fixes-round3.test.js:28 | `attempt` | | | | | unread |
| CU-831 | test/create-user-hybrid/review-fixes.test.js:13 | `fmt` | | | | | unread |
| CU-832 | test/create-user-hybrid/review-fixes.test.js:52 | `fail` | | | | | unread |
| CU-833 | test/create-user-hybrid/routes-audit.test.js:51 | `makeApp` | | | | | unread |
| CU-834 | test/create-user-hybrid/routes-audit.test.js:62 | `GET /create-user-hybrid/api/csrf` | | | | | unread |
| CU-835 | test/create-user-hybrid/routes-audit.test.js:76 | `withServer` | | | | | unread |
| CU-836 | test/create-user-hybrid/routes-audit.test.js:83 | `cookieFrom` | | | | | unread |
| CU-837 | test/create-user-hybrid/routes-audit.test.js:87 | `csrf` | | | | | unread |
| CU-838 | test/create-user-hybrid/routes-audit.test.js:122 | `GET /session-dump` | | | | | unread |
| CU-839 | test/create-user-hybrid/routes-audit.test.js:1790 | `attempt` | | | | | unread |
| CU-840 | test/create-user-hybrid/routes-audit.test.js:1816 | `peer` | | | | | unread |
| CU-841 | test/create-user-hybrid/security-reset.test.js:15 | `readSource` | | | | | unread |
| CU-842 | test/create-user-hybrid/stepup-foundation.test.js:19 | `reqFor` | | | | | unread |
| CU-843 | test/create-user-hybrid/stepup-foundation.test.js:23 | `baseGrantInput` | | | | | unread |
| CU-844 | test/create-user-hybrid/stepup-foundation.test.js:36 | `expectationFor` | | | | | unread |
| CU-845 | test/create-user-hybrid/stepup-middleware.test.js:22 | `buildApp` | | | | | unread |
| CU-846 | test/create-user-hybrid/stepup-middleware.test.js:28 | `POST /sensitive` | | | | | unread |
| CU-847 | test/create-user-hybrid/stepup-middleware.test.js:33 | `POST /locked` | | | | | unread |
| CU-848 | test/create-user-hybrid/stepup-middleware.test.js:37 | `POST /idempotent` | | | | | unread |
| CU-849 | test/create-user-hybrid/stepup-middleware.test.js:45 | `withServer` | | | | | unread |
| CU-850 | test/create-user-hybrid/stepup-middleware.test.js:52 | `post` | | | | | unread |
| CU-851 | test/create-user-hybrid/stepup-middleware.test.js:57 | `grantFor` | | | | | unread |
| CU-852 | test/create-user-hybrid/stepup-mount.test.js:39 | `grantCount` | | | | | unread |
| CU-853 | test/create-user-hybrid/stepup-mount.test.js:43 | `makeApp` | | | | | unread |
| CU-854 | test/create-user-hybrid/stepup-mount.test.js:59 | `withServer` | | | | | unread |
| CU-855 | test/create-user-hybrid/stepup-mount.test.js:66 | `post` | | | | | unread |
| CU-856 | test/create-user-hybrid/stepup-mount.test.js:69 | `get` | | | | | unread |
| CU-857 | test/create-user-hybrid/worker-app-only.test.js:39 | `makeGraphTask` | | | | | unread |
| CU-858 | test/create-user-hybrid/worker-app-only.test.js:61 | `withAppOnlyConfigured` | | | | | unread |
| CU-859 | test/create-user-hybrid/worker-app-only.test.js:67 | `withAppOnlyUnavailable` | | | | | unread |
| CU-860 | test/create-user-hybrid/worker-auth-classification.test.js:48 | `makeGraphTask` | | | | | unread |
| CU-861 | test/create-user-hybrid/worker-auth-classification.test.js:58 | `signedInAdmin` | | | | | unread |
| CU-862 | test/create-user-hybrid/worker-auth-classification.test.js:62 | `withLicensedGraphUser` | | | | | unread |
| CU-863 | test/create-user-hybrid/worker-exchange-authority-regression.test.js:60 | `makeExchangeTask` | | | | | unread |
| CU-864 | test/create-user-hybrid/worker-exchange-authority-regression.test.js:72 | `mockAuthorityRejection` | | | | | unread |
| CU-865 | test/create-user-hybrid/worker-exchange-authority-regression.test.js:81 | `runWorkerAgainstAuthorityRejection` | | | | | unread |
| CU-866 | test/create-user-hybrid/worker-recommendations-scopes.test.js:30 | `app` | | | | | unread |
| CU-867 | test/create-user-hybrid/worker-recommendations-scopes.test.js:43 | `withServer` | | | | | unread |
| CU-868 | test/create-user-hybrid/worker-recommendations-scopes.test.js:1005 | `clearRedirectEnv` | | | | | unread |
