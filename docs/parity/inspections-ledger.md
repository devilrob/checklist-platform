# Function ledger: IN

Process: docs/process/PORTING.md. Verify with `node tools/ledger.mjs check <this file>`.

## Files

| File | Lines | Read ranges | State |
|---|---|---|---|
| inspect-idf/backend/auth.js | 71 | 1-71 | read |
| inspect-idf/backend/db.js | 320 | 1-320 | read |
| inspect-idf/backend/inspectionSubmissionStore.js | 303 | 1-303 | read |
| inspect-idf/backend/module.js | 126 | 1-126 | read |
| inspect-idf/backend/rotation.js | 120 | 1-120 | read |
| inspect-idf/backend/routes/idfs.js | 237 | 1-237 | read |
| inspect-idf/backend/routes/inspections-quick.js | 44 | 1-44 | read |
| inspect-idf/backend/routes/inspections.js | 1406 | 1-1406 | read |
| inspect-idf/backend/routes/librenms-env.js | 252 | 1-252 | read |
| inspect-idf/backend/routes/options.js | 293 | 1-293 | read |
| inspect-idf/backend/routes/reports.js | 720 | 1-720 | read |
| inspect-idf/backend/routes/settings.js | 100 | 1-100 | read |
| inspect-idf/backend/utils/configAudit.js | 22 | 1-22 | read |
| inspect-idf/backend/utils/emailAttachmentPolicy.js | 1 | 1-1 | read |
| inspect-idf/backend/utils/inspectionTime.js | 25 | 1-25 | read |
| inspect-idf/backend/utils/mediaTtl.js | 35 | 1-35 | read |
| inspect-idf/backend/utils/requiredFields.js | 56 | 1-56 | read |
| inspect-idf/frontend/admin.html | 247 | 1-247 | read |
| public/inspect-idf/css/gallery-addon.css | 45 | 1-45 | read |
| public/inspect-idf/css/lightbox.css | 10 | 1-10 | read |
| public/inspect-idf/css/styles.css | 988 | 1-988 | read |
| public/inspect-idf/dashboard.html | 77 | 1-77 | read |
| public/inspect-idf/inspection.html | 38 | 1-38 | read |
| public/inspect-idf/inspections.html | 85 | 1-85 | read |
| public/inspect-idf/js/admin-required-manager.js | 147 | 1-147 | read |
| public/inspect-idf/js/admin-values-dnd.js | 249 | 1-249 | read |
| public/inspect-idf/js/admin.js | 627 | 1-627 | read |
| public/inspect-idf/js/busy-overlay.js | 25 | 1-25 | read |
| public/inspect-idf/js/feedback.js | 39 | 1-39 | read |
| public/inspect-idf/js/inspection-lightbox-addon.js | 76 | 1-76 | read |
| public/inspect-idf/js/inspection.js | 76 | 1-76 | read |
| public/inspect-idf/js/inspections.js | 393 | 1-393 | read |
| public/inspect-idf/js/inspector.js | 893 | 1-893 | read |
| public/inspect-idf/js/reports-charts.js | 27 | 1-27 | read |
| public/inspect-idf/js/reports-trend.js | 11 | 1-11 | read |
| public/inspect-idf/js/reports.js | 625 | 1-625 | read |
| public/inspect-idf/js/safe-render.js | 15 | 1-15 | read |
| public/inspect-idf/reports.html | 188 | 1-188 | read |
| test/inspect-idf-idempotency.test.js | 605 | 1-605 | read |
| test/inspect-idf-option-values.test.js | 30 | 1-30 | read |
| test/inspect-idf-reports.test.js | 118 | 1-118 | read |
| test/inspect-idf-required-fields.test.js | 30 | 1-30 | read |
| test/inspect-idf-rereview.test.js | 307 | 1-307 | read |
| test/inspect-idf-review-remediation.test.js | 122 | 1-122 | read |
| test/inspect-idf-rotation-media.test.js | 117 | 1-117 | read |
| test/inspect-idf-storage-cache.test.js | 173 | 1-173 | read |

## Functions

| ID | V7 (file:line) | What it does | Decision | Approved | V8 | Test | Status |
|---|---|---|---|---|---|---|---|
| IN-001 | inspect-idf/backend/auth.js:7 | `getUser`: lee la persona y su rol desde la sesión; V8 lo hace con permisos por acción que la plataforma comprueba | improve | eng | modules/inspections/src/manifest.ts:5 |  | implemented |
| IN-002 | inspect-idf/backend/auth.js:11 | `hasRole`: lee la persona y su rol desde la sesión; V8 lo hace con permisos por acción que la plataforma comprueba | improve | eng | modules/inspections/src/manifest.ts:5 |  | implemented |
| IN-003 | inspect-idf/backend/auth.js:37 | `recordDenied`: anota y cuenta los accesos negados; V8 los niega y los audita en la plataforma | improve | eng | modules/inspections/src/manifest.ts:5 |  | implemented |
| IN-004 | inspect-idf/backend/auth.js:47 | `requireAuth`: exige sesión y rol (ver, rellenar, administrar); V8: leer, inspeccionar y administrar, asignables a grupos | improve | eng | modules/inspections/src/manifest.ts:5 |  | implemented |
| IN-005 | inspect-idf/backend/auth.js:56 | `requireRole`: exige sesión y rol (ver, rellenar, administrar); V8: leer, inspeccionar y administrar, asignables a grupos | improve | eng | modules/inspections/src/manifest.ts:5 |  | implemented |
| IN-006 | inspect-idf/backend/db.js:13 | `normalizeRunInfo`: envoltorios de SQLite; V8 usa Drizzle sobre PostgreSQL | drop | eng |  |  | dropped |
| IN-007 | inspect-idf/backend/db.js:20 | `run`: envoltorios de SQLite; V8 usa Drizzle sobre PostgreSQL | drop | eng |  |  | dropped |
| IN-008 | inspect-idf/backend/db.js:23 | `get`: envoltorios de SQLite; V8 usa Drizzle sobre PostgreSQL | drop | eng |  |  | dropped |
| IN-009 | inspect-idf/backend/db.js:26 | `all`: envoltorios de SQLite; V8 usa Drizzle sobre PostgreSQL | drop | eng |  |  | dropped |
| IN-010 | inspect-idf/backend/db.js:31 | `run`: envoltorios de SQLite; V8 usa Drizzle sobre PostgreSQL | drop | eng |  |  | dropped |
| IN-011 | inspect-idf/backend/db.js:32 | `get`: envoltorios de SQLite; V8 usa Drizzle sobre PostgreSQL | drop | eng |  |  | dropped |
| IN-012 | inspect-idf/backend/db.js:77 | `seed`: carga las listas de valores de fábrica de la empresa anterior (estado de UPS, temperatura, humedad, puerta, luz, limpieza, moho...); V8 empieza vacío y trae esos campos solo al importar de V7. Propongo ofrecer a una empresa nueva un juego inicial genérico (temperatura, humedad, batería del UPS, puerta, limpieza) sin nombres de empresa | keep | yes | modules/inspections/src/web/fields.tsx:85 |  | implemented |
| IN-013 | inspect-idf/backend/db.js:242 | `init`: crea y actualiza las tablas al arrancar; V8 usa migraciones versionadas | improve | eng | modules/inspections/src/migrations.ts:5 |  | implemented |
| IN-014 | inspect-idf/backend/db.js:248 | `isInitialized`: crea y actualiza las tablas al arrancar; V8 usa migraciones versionadas | improve | eng | modules/inspections/src/migrations.ts:5 |  | implemented |
| IN-015 | inspect-idf/backend/db.js:252 | `tableColumns`: crea y actualiza las tablas al arrancar; V8 usa migraciones versionadas | improve | eng | modules/inspections/src/migrations.ts:5 |  | implemented |
| IN-016 | inspect-idf/backend/db.js:256 | `addColumns`: crea y actualiza las tablas al arrancar; V8 usa migraciones versionadas | improve | eng | modules/inspections/src/migrations.ts:5 |  | implemented |
| IN-017 | inspect-idf/backend/db.js:264 | `migrateOptionSchema`: crea y actualiza las tablas al arrancar; V8 usa migraciones versionadas | improve | eng | modules/inspections/src/migrations.ts:5 |  | implemented |
| IN-018 | inspect-idf/backend/db.js:281 | `reactivateOptionValues`: reactiva una vez los valores que Admin dejó inactivos por un error de V7; el importador conserva el estado activo de cada valor | drop | eng |  |  | dropped |
| IN-019 | inspect-idf/backend/db.js:287 | `migrateInspectionSchema`: crea y actualiza las tablas al arrancar; V8 usa migraciones versionadas | improve | eng | modules/inspections/src/migrations.ts:5 |  | implemented |
| IN-020 | inspect-idf/backend/db.js:311 | `audit`: registra cambios de configuración; V8 audita cada guardado de casillero, campo y ajustes | improve | eng | modules/inspections/src/api.ts:78 |  | implemented |
| IN-021 | inspect-idf/backend/db.js:316 | `close`: cierra la base de V7 | drop | eng |  |  | dropped |
| IN-022 | inspect-idf/backend/inspectionSubmissionStore.js:9 | `parseJson`: ayudas del almacén de envíos (leer JSON, conflicto, registro público) | drop | eng |  |  | dropped |
| IN-023 | inspect-idf/backend/inspectionSubmissionStore.js:13 | `makeConflict`: ayudas del almacén de envíos (leer JSON, conflicto, registro público) | drop | eng |  |  | dropped |
| IN-024 | inspect-idf/backend/inspectionSubmissionStore.js:20 | `publicRecord`: ayudas del almacén de envíos (leer JSON, conflicto, registro público) | drop | eng |  |  | dropped |
| IN-025 | inspect-idf/backend/inspectionSubmissionStore.js:39 | `createInspectionSubmissionStore`: almacén de envíos con fases (reclamado, fotos, creado, informe, correo, historial); V8 guarda el envío en una sola transacción con huella y deja informe y correo a un trabajo aparte con reintento | improve | eng | modules/inspections/src/api.ts:278 |  | implemented |
| IN-026 | inspect-idf/backend/inspectionSubmissionStore.js:109 | `archiveOldResponses`: archiva a los 30 días las respuestas guardadas del envío; V8 no guarda respuestas aparte y borra por retención | drop | eng |  |  | dropped |
| IN-027 | inspect-idf/backend/inspectionSubmissionStore.js:121 | `checkedRow`: al reiniciar reconcilia envíos interrumpidos y no repite lo dudoso; V8: el correo en "enviando" nunca se repite solo y el informe pendiente lo termina la tarea de recuperación | improve | eng | modules/inspections/src/job.ts:62 |  | implemented |
| IN-028 | inspect-idf/backend/inspectionSubmissionStore.js:270 | `claimAndCreate`: reclama el envío y crea la inspección una sola vez; V8 bloquea por casillero y día y reencuentra el envío por su id | improve | eng | modules/inspections/src/api.ts:323 |  | implemented |
| IN-029 | inspect-idf/backend/inspectionSubmissionStore.js:274 | `get`: consulta de un envío por id; V8 devuelve el envío ya guardado si llega el mismo | improve | eng | modules/inspections/src/api.ts:282 |  | implemented |
| IN-030 | inspect-idf/backend/inspectionSubmissionStore.js:278 | `transition`: avanza o reanuda la fase de un envío; V8 no tiene fases en el envío | drop | eng |  |  | dropped |
| IN-031 | inspect-idf/backend/inspectionSubmissionStore.js:282 | `resume`: avanza o reanuda la fase de un envío; V8 no tiene fases en el envío | drop | eng |  |  | dropped |
| IN-032 | inspect-idf/backend/inspectionSubmissionStore.js:286 | `reviseRecoverableAttachment`: permite corregir el envío cuando el adjunto excedía el límite; V8 deja el ZIP fuera del correo y el PDF se envía igual | drop | eng |  |  | dropped |
| IN-033 | inspect-idf/backend/inspectionSubmissionStore.js:290 | `complete`: marca el envío completado o fallido; V8 guarda el estado del informe y del correo en la inspección | drop | eng |  |  | dropped |
| IN-034 | inspect-idf/backend/inspectionSubmissionStore.js:296 | `fail`: marca el envío completado o fallido; V8 guarda el estado del informe y del correo en la inspección | drop | eng |  |  | dropped |
| IN-035 | inspect-idf/backend/module.js:15 | `buildApiRouter`: arma el módulo y su API; V8 declara el módulo con permisos y menú | improve | eng | modules/inspections/src/manifest.ts:3 |  | implemented |
| IN-036 | inspect-idf/backend/module.js:34 | `createInspectIdfModule`: arma el módulo y su API; V8 declara el módulo con permisos y menú | improve | eng | modules/inspections/src/manifest.ts:3 |  | implemented |
| IN-037 | inspect-idf/backend/module.js:45 | `GET /`: páginas estáticas y rutas cortas del módulo; V8 son pantallas dentro de la aplicación | drop | eng |  |  | dropped |
| IN-038 | inspect-idf/backend/module.js:46 | `GET /dashboard.html`: páginas estáticas y rutas cortas del módulo; V8 son pantallas dentro de la aplicación | drop | eng |  |  | dropped |
| IN-039 | inspect-idf/backend/module.js:47 | `GET /inspections.html`: páginas estáticas y rutas cortas del módulo; V8 son pantallas dentro de la aplicación | drop | eng |  |  | dropped |
| IN-040 | inspect-idf/backend/module.js:48 | `GET /inspection.html`: páginas estáticas y rutas cortas del módulo; V8 son pantallas dentro de la aplicación | drop | eng |  |  | dropped |
| IN-041 | inspect-idf/backend/module.js:49 | `GET /reports.html`: páginas estáticas y rutas cortas del módulo; V8 son pantallas dentro de la aplicación | drop | eng |  |  | dropped |
| IN-042 | inspect-idf/backend/module.js:50 | `GET /dashboard`: páginas estáticas y rutas cortas del módulo; V8 son pantallas dentro de la aplicación | drop | eng |  |  | dropped |
| IN-043 | inspect-idf/backend/module.js:55 | `GET /inspections`: páginas estáticas y rutas cortas del módulo; V8 son pantallas dentro de la aplicación | drop | eng |  |  | dropped |
| IN-044 | inspect-idf/backend/module.js:56 | `GET /inspection`: páginas estáticas y rutas cortas del módulo; V8 son pantallas dentro de la aplicación | drop | eng |  |  | dropped |
| IN-045 | inspect-idf/backend/module.js:57 | `GET /reports`: páginas estáticas y rutas cortas del módulo; V8 son pantallas dentro de la aplicación | drop | eng |  |  | dropped |
| IN-046 | inspect-idf/backend/module.js:79 | `attachTo`: monta el módulo; V8 lo monta la plataforma con su bandera | improve | eng | modules/inspections/src/manifest.ts:3 |  | implemented |
| IN-047 | inspect-idf/backend/module.js:87 | `health`: salud, arranque y parada del módulo V7 (no tiene tareas de fondo); V8 tiene tareas programadas propias | drop | eng |  |  | dropped |
| IN-048 | inspect-idf/backend/module.js:118 | `start`: salud, arranque y parada del módulo V7 (no tiene tareas de fondo); V8 tiene tareas programadas propias | drop | eng |  |  | dropped |
| IN-049 | inspect-idf/backend/module.js:122 | `stop`: salud, arranque y parada del módulo V7 (no tiene tareas de fondo); V8 tiene tareas programadas propias | drop | eng |  |  | dropped |
| IN-050 | inspect-idf/backend/rotation.js:8 | `todayKey`: fecha del día y lectura de fechas; V8 usa el día local de la empresa | improve | eng | modules/inspections/src/schedule.ts:4 |  | implemented |
| IN-051 | inspect-idf/backend/rotation.js:13 | `dateKey`: fecha del día y lectura de fechas; V8 usa el día local de la empresa | improve | eng | modules/inspections/src/schedule.ts:4 |  | implemented |
| IN-052 | inspect-idf/backend/rotation.js:17 | `parseDate`: fecha del día y lectura de fechas; V8 usa el día local de la empresa | improve | eng | modules/inspections/src/schedule.ts:4 |  | implemented |
| IN-053 | inspect-idf/backend/rotation.js:23 | `boundedInt`: acota enteros de la ventana; V8 rechaza rangos lejanos con invalid_range | improve | eng | modules/inspections/src/api.ts:162 |  | implemented |
| IN-054 | inspect-idf/backend/rotation.js:28 | `allowedWeekdays`: días de la semana permitidos en español e inglés; V8 los guarda como números y el importador entiende ambos idiomas | improve | eng | modules/inspections/src/import.ts:37 |  | implemented |
| IN-055 | inspect-idf/backend/rotation.js:36 | `compare`: orden de la rotación: más tiempo sin inspección, menos inspecciones, prioridad y código | improve | eng | modules/inspections/src/rotation.ts:19 |  | implemented |
| IN-056 | inspect-idf/backend/rotation.js:45 | `loadRotation`: propone los casilleros de cada día y excluye las inspecciones planificadas del conteo; V8 simula la rotación sobre lo realmente inspeccionado | improve | eng | modules/inspections/src/plan.ts:28 |  | implemented |
| IN-057 | inspect-idf/backend/routes/idfs.js:9 | `readPriority`: lee la prioridad de un casillero; V8 la valida de 0 a 1000 | improve | eng | modules/inspections/src/model.ts:16 |  | implemented |
| IN-058 | inspect-idf/backend/routes/idfs.js:15 | `normalizeAllowedDays`: normaliza los días permitidos; V8 los guarda sin repetir y ordenados | improve | eng | modules/inspections/src/model.ts:14 |  | implemented |
| IN-059 | inspect-idf/backend/routes/idfs.js:21 | `GET /`: lista los casilleros, solo los activos si se pide | keep | eng | modules/inspections/src/api.ts:66 |  | implemented |
| IN-060 | inspect-idf/backend/routes/idfs.js:35 | `POST /`: crea un casillero con código único; V8 avisa code_in_use | improve | eng | modules/inspections/src/api.ts:73 |  | implemented |
| IN-061 | inspect-idf/backend/routes/idfs.js:63 | `PUT /: edita un casillero y audita el cambio | improve | eng | modules/inspections/src/api.ts:86 |  | implemented |
| IN-062 | inspect-idf/backend/routes/idfs.js:95 | `DELETE /: borra un casillero sin inspecciones o, si las tiene, ofrece desactivarlo; V8 solo lo desactiva y el historial conserva su código; lo mismo con los campos (borrar un conjunto de opciones en V7). Propongo conservar V8: desactivar, que se puede deshacer | keep | yes | modules/inspections/src/api.ts:86 |  | implemented |
| IN-063 | inspect-idf/backend/routes/idfs.js:117 | `GET /export/json`: exporta e importa los casilleros como JSON y descarga un ejemplo; V8 los crea a mano o al importar de V7. Propongo no portarlo: la carga masiva se cubre con el importador | drop | yes | modules/inspections/src/api.ts:73 |  | dropped |
| IN-064 | inspect-idf/backend/routes/idfs.js:171 | `exportIdfsPayload`: exporta e importa los casilleros como JSON y descarga un ejemplo; V8 los crea a mano o al importar de V7. Propongo no portarlo: la carga masiva se cubre con el importador | drop | yes | modules/inspections/src/api.ts:73 |  | dropped |
| IN-065 | inspect-idf/backend/routes/idfs.js:177 | `GET /export`: exporta e importa los casilleros como JSON y descarga un ejemplo; V8 los crea a mano o al importar de V7. Propongo no portarlo: la carga masiva se cubre con el importador | drop | yes | modules/inspections/src/api.ts:73 |  | dropped |
| IN-066 | inspect-idf/backend/routes/idfs.js:189 | `GET /export-example`: exporta e importa los casilleros como JSON y descarga un ejemplo; V8 los crea a mano o al importar de V7. Propongo no portarlo: la carga masiva se cubre con el importador | drop | yes | modules/inspections/src/api.ts:73 |  | dropped |
| IN-067 | inspect-idf/backend/routes/idfs.js:220 | `GET /next`: el casillero que toca hoy; V8 lo calcula con el plan y la pantalla lo preselecciona | improve | eng | modules/inspections/src/api.ts:156 |  | implemented |
| IN-068 | inspect-idf/backend/routes/inspections-quick.js:13 | `POST /quick`: crea una inspección rápida desde el panel con valores por defecto sin preguntar nada; V8 exige las respuestas obligatorias en la pantalla de inspeccionar | drop | eng |  |  | dropped |
| IN-069 | inspect-idf/backend/routes/inspections.js:34 | `escapeEmailText`: escapa el texto del correo; V8 envía texto plano | improve | eng | modules/inspections/src/job.ts:69 |  | implemented |
| IN-070 | inspect-idf/backend/routes/inspections.js:42 | `getMediaSecret`: firma con clave y caducidad los enlaces a las fotos; V8 sirve las fotos solo a quien tiene sesión (sigue lo que se decida en IN-189) | drop | eng |  |  | dropped |
| IN-071 | inspect-idf/backend/routes/inspections.js:52 | `signPath`: firma con clave y caducidad los enlaces a las fotos; V8 sirve las fotos solo a quien tiene sesión (sigue lo que se decida en IN-189) | drop | eng |  |  | dropped |
| IN-072 | inspect-idf/backend/routes/inspections.js:53 | `signedUrl`: firma con clave y caducidad los enlaces a las fotos; V8 sirve las fotos solo a quien tiene sesión (sigue lo que se decida en IN-189) | drop | eng |  |  | dropped |
| IN-073 | inspect-idf/backend/routes/inspections.js:69 | `matchesPhotoSignature`: comprueba que la foto sea imagen por su contenido; V8 lo comprueba en el núcleo antes de guardarla | improve | eng | modules/inspections/src/api.ts:230 |  | implemented |
| IN-074 | inspect-idf/backend/routes/inspections.js:81 | `destination`: carpeta y nombre en disco de las fotos y su limpieza; V8 guarda la foto en la base ligada al envío | drop | eng |  |  | dropped |
| IN-075 | inspect-idf/backend/routes/inspections.js:92 | `filename`: carpeta y nombre en disco de las fotos y su limpieza; V8 guarda la foto en la base ligada al envío | drop | eng |  |  | dropped |
| IN-076 | inspect-idf/backend/routes/inspections.js:127 | `cleanupUploadedPhotoFiles`: carpeta y nombre en disco de las fotos y su limpieza; V8 guarda la foto en la base ligada al envío | drop | eng |  |  | dropped |
| IN-077 | inspect-idf/backend/routes/inspections.js:135 | `cleanupRecoverableRevisionFiles`: carpeta y nombre en disco de las fotos y su limpieza; V8 guarda la foto en la base ligada al envío | drop | eng |  |  | dropped |
| IN-078 | inspect-idf/backend/routes/inspections.js:163 | `setInspectionInspectedState`: marca una inspección planificada como realizada; V8 no crea inspecciones planificadas | drop | eng |  |  | dropped |
| IN-079 | inspect-idf/backend/routes/inspections.js:167 | `finalizeInspectionDelivery`: termina el envío: informe y correo; V8 los hace un trabajo aparte con reintento | improve | eng | modules/inspections/src/job.ts:99 |  | implemented |
| IN-080 | inspect-idf/backend/routes/inspections.js:173 | `statExistingFile`: ayudas de archivos y fechas de V7 | drop | eng |  |  | dropped |
| IN-081 | inspect-idf/backend/routes/inspections.js:188 | `tsNow`: ayudas de archivos y fechas de V7 | drop | eng |  |  | dropped |
| IN-082 | inspect-idf/backend/routes/inspections.js:190 | `pad`: ayudas de archivos y fechas de V7 | drop | eng |  |  | dropped |
| IN-083 | inspect-idf/backend/routes/inspections.js:201 | `summarizeFields`: resumen de respuestas para el historial; V8 guarda cada respuesta con su nombre, etiqueta y color | improve | eng | modules/inspections/src/api.ts:310 |  | implemented |
| IN-084 | inspect-idf/backend/routes/inspections.js:208 | `resolveLogoPathIdf`: busca el logo de la empresa para el PDF; V8 no lo dibuja y el PDF queda sin marca (sigue lo que se decida en CL-103) | improve | eng | modules/inspections/src/report.ts:43 |  | decided |
| IN-085 | inspect-idf/backend/routes/inspections.js:221 | `buildPdfAndZipPathsForInspection`: rutas en disco del PDF y del ZIP; V8 los guarda en la base ligados a la inspección | improve | eng | modules/inspections/src/job.ts:40 |  | implemented |
| IN-086 | inspect-idf/backend/routes/inspections.js:236 | `toSmtpConfig`: SMTP propio, dirección pública y enlaces a las evidencias en el correo; V8 usa el correo común y, si el ZIP no cabe, dice que se descargue de la aplicación | drop | eng |  |  | dropped |
| IN-087 | inspect-idf/backend/routes/inspections.js:251 | `safeBaseURL`: SMTP propio, dirección pública y enlaces a las evidencias en el correo; V8 usa el correo común y, si el ZIP no cabe, dice que se descargue de la aplicación | drop | eng |  |  | dropped |
| IN-088 | inspect-idf/backend/routes/inspections.js:261 | `buildPublicUrls`: SMTP propio, dirección pública y enlaces a las evidencias en el correo; V8 usa el correo común y, si el ZIP no cabe, dice que se descargue de la aplicación | drop | eng |  |  | dropped |
| IN-089 | inspect-idf/backend/routes/inspections.js:272 | `buildPdfZipAndEmailForInspection`: arma PDF y ZIP y envía un correo; V8 lo separa en informe y correo, cada uno con su estado | improve | eng | modules/inspections/src/job.ts:16 |  | implemented |
| IN-090 | inspect-idf/backend/routes/inspections.js:618 | `getSubmissionOwner`: id de envío, dueño, huella y respuesta repetida del envío; V8 usa un id que elige la pantalla y una huella con persona, casillero, respuestas, notas y fotos | improve | eng | modules/inspections/src/api.ts:278 |  | implemented |
| IN-091 | inspect-idf/backend/routes/inspections.js:623 | `readSubmissionId`: id de envío, dueño, huella y respuesta repetida del envío; V8 usa un id que elige la pantalla y una huella con persona, casillero, respuestas, notas y fotos | improve | eng | modules/inspections/src/api.ts:278 |  | implemented |
| IN-092 | inspect-idf/backend/routes/inspections.js:637 | `stableValue`: id de envío, dueño, huella y respuesta repetida del envío; V8 usa un id que elige la pantalla y una huella con persona, casillero, respuestas, notas y fotos | improve | eng | modules/inspections/src/api.ts:278 |  | implemented |
| IN-093 | inspect-idf/backend/routes/inspections.js:648 | `inspectionRequestHash`: id de envío, dueño, huella y respuesta repetida del envío; V8 usa un id que elige la pantalla y una huella con persona, casillero, respuestas, notas y fotos | improve | eng | modules/inspections/src/api.ts:278 |  | implemented |
| IN-094 | inspect-idf/backend/routes/inspections.js:652 | `replayRecord`: id de envío, dueño, huella y respuesta repetida del envío; V8 usa un id que elige la pantalla y una huella con persona, casillero, respuestas, notas y fotos | improve | eng | modules/inspections/src/api.ts:278 |  | implemented |
| IN-095 | inspect-idf/backend/routes/inspections.js:680 | `failureResumePoint`: id de envío, dueño, huella y respuesta repetida del envío; V8 usa un id que elige la pantalla y una huella con persona, casillero, respuestas, notas y fotos | improve | eng | modules/inspections/src/api.ts:278 |  | implemented |
| IN-096 | inspect-idf/backend/routes/inspections.js:688 | `failurePayload`: id de envío, dueño, huella y respuesta repetida del envío; V8 usa un id que elige la pantalla y una huella con persona, casillero, respuestas, notas y fotos | improve | eng | modules/inspections/src/api.ts:278 |  | implemented |
| IN-097 | inspect-idf/backend/routes/inspections.js:703 | `GET /`: lista las inspecciones (últimos 30 días, tope 200); V8 pagina de 25 en 25 con filtros y búsqueda | improve | eng | modules/inspections/src/api.ts:379 |  | implemented |
| IN-098 | inspect-idf/backend/routes/inspections.js:712 | `pad`: rellena con ceros | drop | eng |  |  | dropped |
| IN-099 | inspect-idf/backend/routes/inspections.js:737 | `GET /calendar`: calendario del mes con realizadas y planificadas; V8 marca cada día completo, parcial, perdido o pendiente | improve | eng | modules/inspections/src/api.ts:430 |  | implemented |
| IN-100 | inspect-idf/backend/routes/inspections.js:768 | `GET /submissions/: estado de un envío por id; V8 devuelve la inspección ya guardada | improve | eng | modules/inspections/src/api.ts:282 |  | implemented |
| IN-101 | inspect-idf/backend/routes/inspections.js:784 | `assertRepeatConfirmed`: pide confirmar una segunda inspección del mismo casillero en el día | improve | eng | modules/inspections/src/api.ts:321 |  | implemented |
| IN-102 | inspect-idf/backend/routes/inspections.js:797 | `POST /`: guarda una inspección: persona de la sesión, obligatorios, lectura de LibreNMS, fotos, informe y correo; V8 lo hace en un envío con id propio | improve | eng | modules/inspections/src/api.ts:273 |  | implemented |
| IN-103 | inspect-idf/backend/routes/inspections.js:860 | `applyRevision`: corrige un envío cuyos adjuntos pasaban el límite; V8 envía el PDF y deja el ZIP fuera | drop | eng |  |  | dropped |
| IN-104 | inspect-idf/backend/routes/inspections.js:889 | `createInspection`: crea la inspección con sus campos fijos y datos adicionales; V8 guarda las respuestas como lista con nombre y etiqueta | improve | eng | modules/inspections/src/api.ts:328 |  | implemented |
| IN-105 | inspect-idf/backend/routes/inspections.js:1003 | `POST /: sube las fotos de una inspección con tope por cantidad y tamaño; V8 las sube antes de enviar, por persona (30 y 100 MB) y las une al enviar | improve | eng | modules/inspections/src/api.ts:220 |  | implemented |
| IN-106 | inspect-idf/backend/routes/inspections.js:1191 | `POST /purge`: borra todas las inspecciones tras escribir DELETE (solo administrador); V8 solo borra por retención (igual que CL-058). Propongo no portarlo | drop | yes | modules/inspections/src/api.ts:379 |  | dropped |
| IN-107 | inspect-idf/backend/routes/inspections.js:1212 | `remove`: borra una inspección y sus archivos (sigue lo que se decida en IN-106) | drop | eng |  |  | dropped |
| IN-108 | inspect-idf/backend/routes/inspections.js:1246 | `GET /rotation/plan`: plan de rotación de un rango; V8 lo calcula con el mismo cálculo que la sugerencia | improve | eng | modules/inspections/src/api.ts:156 |  | implemented |
| IN-109 | inspect-idf/backend/routes/inspections.js:1295 | `POST /rotation/apply`: crea las inspecciones planificadas a las 09:00 del día; V8 muestra el plan sin escribir filas falsas y el importador deja fuera las planificadas | drop | eng |  |  | dropped |
| IN-110 | inspect-idf/backend/routes/inspections.js:1310 | `GET /: foto firmada con caducidad; V8 la sirve a quien tiene sesión y permiso | improve | eng | modules/inspections/src/api.ts:246 |  | implemented |
| IN-111 | inspect-idf/backend/routes/inspections.js:1336 | `GET /rotation/next`: sugiere el próximo casillero y deja filtrar por piso; V8 sugiere el próximo pero no filtra por piso. Propongo agregar el filtro por piso | keep | yes | modules/inspections/src/web/run.tsx:241 | | implemented |
| IN-112 | inspect-idf/backend/routes/inspections.js:1361 | `GET /media-limits`: límites de fotos para la pantalla (sigue lo que se decida en IN-189) | drop | eng |  |  | dropped |
| IN-113 | inspect-idf/backend/routes/inspections.js:1366 | `GET /: detalle de una inspección con fotos y opciones | improve | eng | modules/inspections/src/api.ts:401 |  | implemented |
| IN-114 | inspect-idf/backend/routes/librenms-env.js:29 | `tempFToRangeKey`: convierte la temperatura, la humedad y la carga en un valor de la lista; V8 usa los rangos mínimo y máximo que cada valor guarda y el administrador puede cambiar | improve | eng | modules/inspections/src/model.ts:50 |  | implemented |
| IN-115 | inspect-idf/backend/routes/librenms-env.js:45 | `humidityToRangeKey`: convierte la temperatura, la humedad y la carga en un valor de la lista; V8 usa los rangos mínimo y máximo que cada valor guarda y el administrador puede cambiar | improve | eng | modules/inspections/src/model.ts:50 |  | implemented |
| IN-116 | inspect-idf/backend/routes/librenms-env.js:62 | `upsChargeToRangeKey`: convierte la temperatura, la humedad y la carga en un valor de la lista; V8 usa los rangos mínimo y máximo que cada valor guarda y el administrador puede cambiar | improve | eng | modules/inspections/src/model.ts:50 |  | implemented |
| IN-117 | inspect-idf/backend/routes/librenms-env.js:70 | `isCurrentReading`: solo cuenta una lectura vigente; V8 también | improve | eng | modules/network-watch/src/environment.ts:15 |  | implemented |
| IN-118 | inspect-idf/backend/routes/librenms-env.js:74 | `buildNumericField`: arma el campo con rango y estado para la pantalla; V8 devuelve temperatura, humedad y carga y la pantalla busca el valor | drop | eng |  |  | dropped |
| IN-119 | inspect-idf/backend/routes/librenms-env.js:89 | `buildUpsChargeField`: arma el campo con rango y estado para la pantalla; V8 devuelve temperatura, humedad y carga y la pantalla busca el valor | drop | eng |  |  | dropped |
| IN-120 | inspect-idf/backend/routes/librenms-env.js:106 | `getFetchPduEnvironment`: lee los PDU y UPS de LibreNMS con caché de 60 segundos; V8 reutiliza la última revisión de menos de un minuto | improve | eng | modules/network-watch/src/environment.ts:47 |  | implemented |
| IN-121 | inspect-idf/backend/routes/librenms-env.js:125 | `loadEnvironment`: lee los PDU y UPS de LibreNMS con caché de 60 segundos; V8 reutiliza la última revisión de menos de un minuto | improve | eng | modules/network-watch/src/environment.ts:47 |  | implemented |
| IN-122 | inspect-idf/backend/routes/librenms-env.js:148 | `normalize`: IDF 1, IDF01 e idf-01 son el mismo casillero | improve | eng | modules/network-watch/src/environment.ts:12 |  | implemented |
| IN-123 | inspect-idf/backend/routes/librenms-env.js:151 | `getIdfEnvironment`: lecturas de un casillero; V8 usa la peor entre todos sus dispositivos | improve | eng | modules/network-watch/src/environment.ts:23 |  | implemented |
| IN-124 | inspect-idf/backend/routes/librenms-env.js:172 | `availableSensors`: si un casillero tiene varios PDU o UPS deja elegir cuál leer; V8 toma la lectura más desfavorable de todos (la más caliente, la más húmeda, la carga más baja) sin elegir. Propongo conservar V8: nunca oculta un problema | keep | yes | modules/network-watch/src/environment.ts:29 |  | implemented |
| IN-125 | inspect-idf/backend/routes/librenms-env.js:199 | `getInspectionEnvironment`: guarda con la inspección lo que leyó y si la persona lo cambió | improve | eng | modules/inspections/src/api.ts:308 |  | implemented |
| IN-126 | inspect-idf/backend/routes/librenms-env.js:204 | `isDeviceId`: valida el id del dispositivo elegido | drop | eng |  |  | dropped |
| IN-127 | inspect-idf/backend/routes/librenms-env.js:212 | `measured`: compara la lectura con el valor elegido; V8 marca overridden si no coinciden | improve | eng | modules/inspections/src/api.ts:314 |  | implemented |
| IN-128 | inspect-idf/backend/routes/librenms-env.js:225 | `GET /`: lectura del casillero para la pantalla; V8 lo pide por POST porque consulta a LibreNMS | improve | eng | modules/inspections/src/api.ts:180 |  | implemented |
| IN-129 | inspect-idf/backend/routes/options.js:9 | `all`: envoltorios de SQLite | drop | eng |  |  | dropped |
| IN-130 | inspect-idf/backend/routes/options.js:10 | `get`: envoltorios de SQLite | drop | eng |  |  | dropped |
| IN-131 | inspect-idf/backend/routes/options.js:11 | `run`: envoltorios de SQLite | drop | eng |  |  | dropped |
| IN-132 | inspect-idf/backend/routes/options.js:13 | `normCode`: normaliza el código del conjunto; V8 identifica el campo por id | drop | eng |  |  | dropped |
| IN-133 | inspect-idf/backend/routes/options.js:15 | `normType`: normaliza el tipo del campo (lista o texto) (sigue lo que se decida en IN-136) | drop | eng | modules/inspections/src/model.ts:34 |  | dropped |
| IN-134 | inspect-idf/backend/routes/options.js:19 | `isOptionColor`: color #RRGGBB o vacío | improve | eng | modules/inspections/src/model.ts:7 |  | implemented |
| IN-135 | inspect-idf/backend/routes/options.js:26 | `GET /sets`: lista los campos | improve | eng | modules/inspections/src/api.ts:102 |  | implemented |
| IN-136 | inspect-idf/backend/routes/options.js:36 | `POST /sets`: crea un campo y deja elegir si es una lista o un texto libre; V8 solo tiene listas (las notas cubren el texto libre) y el importador no trae los campos de texto. Propongo no portar el campo de texto | drop | yes | modules/inspections/src/api.ts:108 |  | dropped |
| IN-137 | inspect-idf/backend/routes/options.js:66 | `PUT /sets/: renombra un campo y audita | improve | eng | modules/inspections/src/api.ts:126 |  | implemented |
| IN-138 | inspect-idf/backend/routes/options.js:93 | `DELETE /sets/: borra un campo con sus valores y su obligatoriedad; V8 lo desactiva (sigue lo que se decida en IN-062) | keep | eng | modules/inspections/src/api.ts:128 |  | implemented |
| IN-139 | inspect-idf/backend/routes/options.js:119 | `insertOptionValue`: inserta un valor de la lista | improve | eng | modules/inspections/src/api.ts:115 |  | implemented |
| IN-140 | inspect-idf/backend/routes/options.js:166 | `GET /ui-fields`: lista los campos activos del formulario | improve | eng | modules/inspections/src/api.ts:102 |  | implemented |
| IN-141 | inspect-idf/backend/routes/options.js:179 | `GET /: valores de un campo; V8 los trae dentro del campo | improve | eng | modules/inspections/src/api.ts:102 |  | implemented |
| IN-142 | inspect-idf/backend/routes/options.js:203 | `POST /values`: agrega un valor a un campo | improve | eng | modules/inspections/src/api.ts:126 |  | implemented |
| IN-143 | inspect-idf/backend/routes/options.js:208 | `POST /: agrega un valor a un campo | improve | eng | modules/inspections/src/api.ts:126 |  | implemented |
| IN-144 | inspect-idf/backend/routes/options.js:213 | `PUT /: reordena los valores arrastrando; V8 guarda el orden pero la pantalla solo agrega y quita. Se agregarán botones para subir y bajar | keep | eng | modules/inspections/src/web/fields.tsx:29 |  | implemented |
| IN-145 | inspect-idf/backend/routes/options.js:239 | `PUT /values/: edita un valor (nombre, color, rango, activo) conservando su id | improve | eng | modules/inspections/src/api.ts:141 |  | implemented |
| IN-146 | inspect-idf/backend/routes/options.js:281 | `DELETE /values/: borra un valor; las inspecciones pasadas conservan su etiqueta | improve | eng | modules/inspections/src/api.ts:137 |  | implemented |
| IN-147 | inspect-idf/backend/routes/reports.js:25 | `reportRoute`: envoltorio de rutas de reportes | drop | eng |  |  | dropped |
| IN-148 | inspect-idf/backend/routes/reports.js:40 | `parseDay`: valida fechas y filtros de reportes; V8 valida desde, hasta, casillero y búsqueda | improve | eng | modules/inspections/src/api.ts:489 |  | implemented |
| IN-149 | inspect-idf/backend/routes/reports.js:51 | `validateDates`: valida fechas y filtros de reportes; V8 valida desde, hasta, casillero y búsqueda | improve | eng | modules/inspections/src/api.ts:489 |  | implemented |
| IN-150 | inspect-idf/backend/routes/reports.js:64 | `isRecord`: valida fechas y filtros de reportes; V8 valida desde, hasta, casillero y búsqueda | improve | eng | modules/inspections/src/api.ts:489 |  | implemented |
| IN-151 | inspect-idf/backend/routes/reports.js:68 | `isFilterText`: valida fechas y filtros de reportes; V8 valida desde, hasta, casillero y búsqueda | improve | eng | modules/inspections/src/api.ts:489 |  | implemented |
| IN-152 | inspect-idf/backend/routes/reports.js:72 | `validateFilters`: valida fechas y filtros de reportes; V8 valida desde, hasta, casillero y búsqueda | improve | eng | modules/inspections/src/api.ts:489 |  | implemented |
| IN-153 | inspect-idf/backend/routes/reports.js:95 | `readChoice`: valida fechas y filtros de reportes; V8 valida desde, hasta, casillero y búsqueda | improve | eng | modules/inspections/src/api.ts:489 |  | implemented |
| IN-154 | inspect-idf/backend/routes/reports.js:101 | `csvCell`: texto de celda CSV que no se ejecuta como fórmula | improve | eng | modules/inspections/src/model.ts:202 |  | implemented |
| IN-155 | inspect-idf/backend/routes/reports.js:108 | `getPresetUserId`: usuario dueño de los reportes guardados (sigue lo que se decida en IN-165) | drop | eng | modules/inspections/src/api.ts:489 |  | dropped |
| IN-156 | inspect-idf/backend/routes/reports.js:119 | `buildWhere`: arma el filtro de la consulta | improve | eng | modules/inspections/src/api.ts:489 |  | implemented |
| IN-157 | inspect-idf/backend/routes/reports.js:154 | `POST /query`: consulta las inspecciones con filtros por valor de cada campo, por día de la semana y agrupadas con gráficos; V8 filtra por fechas, casillero y texto. Propongo agregar filtro por valor de campo y un resumen agrupado con un gráfico | keep | yes | modules/inspections/src/api.ts:564 | apps/api/test/inspections.test.ts:491 | tested |
| IN-158 | inspect-idf/backend/routes/reports.js:173 | `POST /export`: exporta CSV, JSON y Excel con los colores de cada valor (límite 5000); V8 exporta solo CSV sin colores (error que ya reportaste: colores de Excel). Propongo agregar el Excel con colores y no portar el JSON | keep | yes | modules/inspections/src/api.ts:400 | apps/api/test/inspections.test.ts:491 | tested |
| IN-159 | inspect-idf/backend/routes/reports.js:188 | `normalizeSlug`: arma las columnas dinámicas de la exportación por campo (sigue lo que se decida en IN-158) | improve | eng | modules/inspections/src/workbook.ts:25 | apps/api/test/inspections.test.ts:491 | tested |
| IN-160 | inspect-idf/backend/routes/reports.js:199 | `toArgb`: color de celda de Excel, texto legible sobre el color y letra de columna (sigue lo que se decida en IN-158) | improve | eng | modules/inspections/src/workbook.ts:9 | apps/api/test/inspections.test.ts:491 | tested |
| IN-161 | inspect-idf/backend/routes/reports.js:209 | `contrastFontArgb`: color de celda de Excel, texto legible sobre el color y letra de columna (sigue lo que se decida en IN-158) | improve | eng | modules/inspections/src/workbook.ts:15 | apps/api/test/inspections.test.ts:491 | tested |
| IN-162 | inspect-idf/backend/routes/reports.js:222 | `colLetter`: color de celda de Excel, texto legible sobre el color y letra de columna (sigue lo que se decida en IN-158) | improve | eng | modules/inspections/src/workbook.ts:25 | apps/api/test/inspections.test.ts:491 | tested |
| IN-163 | inspect-idf/backend/routes/reports.js:271 | `canon`: arma las columnas dinámicas de la exportación por campo (sigue lo que se decida en IN-158) | improve | eng | modules/inspections/src/workbook.ts:25 | apps/api/test/inspections.test.ts:491 | tested |
| IN-164 | inspect-idf/backend/routes/reports.js:386 | `getDynValue`: arma las columnas dinámicas de la exportación por campo (sigue lo que se decida en IN-158) | improve | eng | modules/inspections/src/workbook.ts:25 | apps/api/test/inspections.test.ts:491 | tested |
| IN-165 | inspect-idf/backend/routes/reports.js:521 | `GET /presets`: guarda, aplica y borra reportes con nombre por persona (hasta 50) y copia la llamada a la API como cURL; V8 no los tiene. Propongo no portarlos | drop | yes | modules/inspections/src/api.ts:379 |  | dropped |
| IN-166 | inspect-idf/backend/routes/reports.js:530 | `POST /presets`: guarda, aplica y borra reportes con nombre por persona (hasta 50) y copia la llamada a la API como cURL; V8 no los tiene. Propongo no portarlos | drop | yes | modules/inspections/src/api.ts:379 |  | dropped |
| IN-167 | inspect-idf/backend/routes/reports.js:548 | `DELETE /presets/: guarda, aplica y borra reportes con nombre por persona (hasta 50) y copia la llamada a la API como cURL; V8 no los tiene. Propongo no portarlos | drop | yes | modules/inspections/src/api.ts:379 |  | dropped |
| IN-168 | inspect-idf/backend/routes/reports.js:555 | `datesBetween`: días entre dos fechas y cubeta semanal o mensual; V8 usa el día local | improve | eng | modules/inspections/src/schedule.ts:13 |  | implemented |
| IN-169 | inspect-idf/backend/routes/reports.js:561 | `dayKey`: días entre dos fechas y cubeta semanal o mensual; V8 usa el día local | improve | eng | modules/inspections/src/schedule.ts:13 |  | implemented |
| IN-170 | inspect-idf/backend/routes/reports.js:565 | `bucketKey`: días entre dos fechas y cubeta semanal o mensual; V8 usa el día local | improve | eng | modules/inspections/src/schedule.ts:13 |  | implemented |
| IN-171 | inspect-idf/backend/routes/reports.js:578 | `loadComplianceInputs`: lee los casilleros y los días realizados, contando desde el día en que se agregó el casillero (sigue lo que se decida en IN-176) | improve | eng | modules/inspections/src/api.ts:499 | apps/api/test/inspections.test.ts:599 | tested |
| IN-172 | inspect-idf/backend/routes/reports.js:611 | `isPlanned`: un día cuenta si el casillero admite ese día de la semana y ya existía | improve | eng | modules/inspections/src/rotation.ts:45 |  | implemented |
| IN-173 | inspect-idf/backend/routes/reports.js:615 | `percentage`: porcentaje de cumplimiento por casillero y su tendencia (sigue lo que se decida en IN-176) | improve | eng | modules/inspections/src/api.ts:499 | apps/api/test/inspections.test.ts:599 | tested |
| IN-174 | inspect-idf/backend/routes/reports.js:619 | `fetchComplianceRows`: porcentaje de cumplimiento por casillero y su tendencia (sigue lo que se decida en IN-176) | improve | eng | modules/inspections/src/api.ts:499 | apps/api/test/inspections.test.ts:599 | tested |
| IN-175 | inspect-idf/backend/routes/reports.js:632 | `fetchComplianceTrend`: porcentaje de cumplimiento por casillero y su tendencia (sigue lo que se decida en IN-176) | improve | eng | modules/inspections/src/api.ts:499 | apps/api/test/inspections.test.ts:599 | tested |
| IN-176 | inspect-idf/backend/routes/reports.js:665 | `POST /compliance`: calcula el cumplimiento por casillero en cualquier período (planificado contra realizado, porcentaje) y su tendencia por día, semana o mes con exportación; V8 muestra el calendario del mes, los últimos 30 días en total y los días sin inspección por casillero. Propongo agregar período libre, porcentaje por casillero, tendencia y CSV | keep | yes | modules/inspections/src/api.ts:499 | apps/api/test/inspections.test.ts:599 | tested |
| IN-177 | inspect-idf/backend/routes/reports.js:670 | `POST /compliance/export`: exporta el cumplimiento y su tendencia en CSV o JSON (sigue lo que se decida en IN-176) | improve | eng | modules/inspections/src/api.ts:499 | apps/api/test/inspections.test.ts:599 | tested |
| IN-178 | inspect-idf/backend/routes/reports.js:694 | `POST /compliance/trend`: exporta el cumplimiento y su tendencia en CSV o JSON (sigue lo que se decida en IN-176) | improve | eng | modules/inspections/src/api.ts:499 | apps/api/test/inspections.test.ts:599 | tested |
| IN-179 | inspect-idf/backend/routes/reports.js:699 | `POST /compliance/trend/export`: exporta el cumplimiento y su tendencia en CSV o JSON (sigue lo que se decida en IN-176) | improve | eng | modules/inspections/src/api.ts:499 | apps/api/test/inspections.test.ts:599 | tested |
| IN-180 | inspect-idf/backend/routes/settings.js:9 | `all`: envoltorios de SQLite | drop | eng |  |  | dropped |
| IN-181 | inspect-idf/backend/routes/settings.js:10 | `get`: envoltorios de SQLite | drop | eng |  |  | dropped |
| IN-182 | inspect-idf/backend/routes/settings.js:11 | `run`: envoltorios de SQLite | drop | eng |  |  | dropped |
| IN-183 | inspect-idf/backend/routes/settings.js:28 | `GET /required-sets`: lista los campos obligatorios; V8 lo guarda en cada campo | improve | eng | modules/inspections/src/model.ts:38 |  | implemented |
| IN-184 | inspect-idf/backend/routes/settings.js:35 | `saveRequiredSets`: guarda los campos obligatorios; V8 los marca en el campo y exige respuesta al enviar | improve | eng | modules/inspections/src/api.ts:126 |  | implemented |
| IN-185 | inspect-idf/backend/routes/settings.js:56 | `PUT /required-sets`: guarda los campos obligatorios; V8 los marca en el campo y exige respuesta al enviar | improve | eng | modules/inspections/src/api.ts:126 |  | implemented |
| IN-186 | inspect-idf/backend/routes/settings.js:58 | `POST /required-sets`: guarda los campos obligatorios; V8 los marca en el campo y exige respuesta al enviar | improve | eng | modules/inspections/src/api.ts:126 |  | implemented |
| IN-187 | inspect-idf/backend/routes/settings.js:61 | `GET /units`: unidad de temperatura F o C; V8 la guarda en los ajustes y la temperatura siempre se conserva en °F | improve | eng | modules/inspections/src/api.ts:171 |  | implemented |
| IN-188 | inspect-idf/backend/routes/settings.js:69 | `PUT /units`: cambia la unidad | improve | eng | modules/inspections/src/api.ts:475 |  | implemented |
| IN-189 | inspect-idf/backend/routes/settings.js:83 | `GET /media`: ajusta cuántas fotos (1 a 50, 8 por defecto), su tamaño máximo (100 KB a 50 MB, 5 por defecto) y cuánto duran los enlaces firmados; V8 ajusta solo cuántas fotos por inspección (0 a 20, 10 por defecto), el tamaño lo limita la plataforma (25 MB) y los enlaces no caducan porque exigen sesión. Propongo conservar V8 | keep | yes | modules/inspections/src/model.ts:124 |  | implemented |
| IN-190 | inspect-idf/backend/routes/settings.js:89 | `PUT /media`: ajusta cuántas fotos (1 a 50, 8 por defecto), su tamaño máximo (100 KB a 50 MB, 5 por defecto) y cuánto duran los enlaces firmados; V8 ajusta solo cuántas fotos por inspección (0 a 20, 10 por defecto), el tamaño lo limita la plataforma (25 MB) y los enlaces no caducan porque exigen sesión. Propongo conservar V8 | keep | yes | modules/inspections/src/model.ts:124 |  | implemented |
| IN-191 | inspect-idf/backend/utils/configAudit.js:9 | `auditConfig`: registra quién cambió qué | improve | eng | modules/inspections/src/api.ts:479 |  | implemented |
| IN-192 | inspect-idf/backend/utils/inspectionTime.js:6 | `parseStoredTime`: hora guardada en UTC a día local de la empresa; V8 guarda la hora y el día local | improve | eng | modules/inspections/src/schedule.ts:4 |  | implemented |
| IN-193 | inspect-idf/backend/utils/inspectionTime.js:12 | `pad`: hora guardada en UTC a día local de la empresa; V8 guarda la hora y el día local | improve | eng | modules/inspections/src/schedule.ts:4 |  | implemented |
| IN-194 | inspect-idf/backend/utils/inspectionTime.js:15 | `localDay`: hora guardada en UTC a día local de la empresa; V8 guarda la hora y el día local | improve | eng | modules/inspections/src/schedule.ts:4 |  | implemented |
| IN-195 | inspect-idf/backend/utils/inspectionTime.js:19 | `localStamp`: hora guardada en UTC a día local de la empresa; V8 guarda la hora y el día local | improve | eng | modules/inspections/src/schedule.ts:4 |  | implemented |
| IN-196 | inspect-idf/backend/utils/mediaTtl.js:3 | `normalizeMediaTtl`: caducidad y límites de las fotos de V7 (sigue lo que se decida en IN-189) | drop | eng |  |  | dropped |
| IN-197 | inspect-idf/backend/utils/mediaTtl.js:10 | `getMediaTtl`: caducidad y límites de las fotos de V7 (sigue lo que se decida en IN-189) | drop | eng |  |  | dropped |
| IN-198 | inspect-idf/backend/utils/mediaTtl.js:16 | `normalizeMediaLimits`: caducidad y límites de las fotos de V7 (sigue lo que se decida en IN-189) | drop | eng |  |  | dropped |
| IN-199 | inspect-idf/backend/utils/mediaTtl.js:17 | `limit`: caducidad y límites de las fotos de V7 (sigue lo que se decida en IN-189) | drop | eng |  |  | dropped |
| IN-200 | inspect-idf/backend/utils/mediaTtl.js:27 | `loadMediaSettings`: caducidad y límites de las fotos de V7 (sigue lo que se decida en IN-189) | drop | eng |  |  | dropped |
| IN-201 | inspect-idf/backend/utils/requiredFields.js:12 | `key`: alias y claves antiguas de los campos obligatorios; V8 los liga por id | drop | eng |  |  | dropped |
| IN-202 | inspect-idf/backend/utils/requiredFields.js:17 | `isAnswer`: alias y claves antiguas de los campos obligatorios; V8 los liga por id | drop | eng |  |  | dropped |
| IN-203 | inspect-idf/backend/utils/requiredFields.js:22 | `parseAdditional`: alias y claves antiguas de los campos obligatorios; V8 los liga por id | drop | eng |  |  | dropped |
| IN-204 | inspect-idf/backend/utils/requiredFields.js:29 | `assertRequiredFields`: rechaza guardar si falta un campo obligatorio y dice cuál | improve | eng | modules/inspections/src/model.ts:134 |  | implemented |
| IN-205 | public/inspect-idf/js/admin-required-manager.js:10 | `log`: administra qué campos son obligatorios; V8 es una casilla en cada campo | improve | eng | modules/inspections/src/web/fields.tsx:30 |  | implemented |
| IN-206 | public/inspect-idf/js/admin-required-manager.js:14 | `api`: administra qué campos son obligatorios; V8 es una casilla en cada campo | improve | eng | modules/inspections/src/web/fields.tsx:30 |  | implemented |
| IN-207 | public/inspect-idf/js/admin-required-manager.js:28 | `getOptionSets`: administra qué campos son obligatorios; V8 es una casilla en cada campo | improve | eng | modules/inspections/src/web/fields.tsx:30 |  | implemented |
| IN-208 | public/inspect-idf/js/admin-required-manager.js:38 | `getRequiredSets`: administra qué campos son obligatorios; V8 es una casilla en cada campo | improve | eng | modules/inspections/src/web/fields.tsx:30 |  | implemented |
| IN-209 | public/inspect-idf/js/admin-required-manager.js:49 | `saveRequiredSets`: administra qué campos son obligatorios; V8 es una casilla en cada campo | improve | eng | modules/inspections/src/web/fields.tsx:30 |  | implemented |
| IN-210 | public/inspect-idf/js/admin-required-manager.js:63 | `invalidateRequired`: administra qué campos son obligatorios; V8 es una casilla en cada campo | improve | eng | modules/inspections/src/web/fields.tsx:30 |  | implemented |
| IN-211 | public/inspect-idf/js/admin-required-manager.js:64 | `invalidateSets`: administra qué campos son obligatorios; V8 es una casilla en cada campo | improve | eng | modules/inspections/src/web/fields.tsx:30 |  | implemented |
| IN-212 | public/inspect-idf/js/admin-required-manager.js:72 | `currentCodeFromSelect`: administra qué campos son obligatorios; V8 es una casilla en cada campo | improve | eng | modules/inspections/src/web/fields.tsx:30 |  | implemented |
| IN-213 | public/inspect-idf/js/admin-required-manager.js:78 | `wire`: administra qué campos son obligatorios; V8 es una casilla en cada campo | improve | eng | modules/inspections/src/web/fields.tsx:30 |  | implemented |
| IN-214 | public/inspect-idf/js/admin-required-manager.js:88 | `syncCheckbox`: administra qué campos son obligatorios; V8 es una casilla en cada campo | improve | eng | modules/inspections/src/web/fields.tsx:30 |  | implemented |
| IN-215 | public/inspect-idf/js/admin-values-dnd.js:6 | `api`: cliente web de V7 | drop | eng |  |  | dropped |
| IN-216 | public/inspect-idf/js/admin-values-dnd.js:20 | `normalizeHex`: color #RRGGBB y paleta rápida; V8 usa un selector de color | improve | eng | modules/inspections/src/web/fields.tsx:46 |  | implemented |
| IN-217 | public/inspect-idf/js/admin-values-dnd.js:33 | `presetKeyForHex`: ayudas de la paleta rápida (verde, amarillo, rojo, gris) | drop | eng |  |  | dropped |
| IN-218 | public/inspect-idf/js/admin-values-dnd.js:38 | `presetSelectHtml`: color #RRGGBB y paleta rápida; V8 usa un selector de color | improve | eng | modules/inspections/src/web/fields.tsx:46 |  | implemented |
| IN-219 | public/inspect-idf/js/admin-values-dnd.js:46 | `h`: ayudas de la paleta rápida (verde, amarillo, rojo, gris) | drop | eng |  |  | dropped |
| IN-220 | public/inspect-idf/js/admin-values-dnd.js:48 | `render`: muestra y reordena los valores arrastrando; V8 los muestra y se agregan botones para subir y bajar | keep | eng | modules/inspections/src/web/fields.tsx:29 |  | implemented |
| IN-221 | public/inspect-idf/js/admin-values-dnd.js:227 | `loadValues`: muestra y reordena los valores arrastrando; V8 los muestra y se agregan botones para subir y bajar | keep | eng | modules/inspections/src/web/fields.tsx:29 |  | implemented |
| IN-222 | public/inspect-idf/js/admin.js:2 | `api`: cliente web de V7 | drop | eng |  |  | dropped |
| IN-223 | public/inspect-idf/js/admin.js:5 | `normalizeHex`: color #RRGGBB y paleta rápida | improve | eng | modules/inspections/src/web/fields.tsx:46 |  | implemented |
| IN-224 | public/inspect-idf/js/admin.js:12 | `presetValueForHex`: color #RRGGBB y paleta rápida | improve | eng | modules/inspections/src/web/fields.tsx:46 |  | implemented |
| IN-225 | public/inspect-idf/js/admin.js:18 | `getRequiredSets`: obligatorios por campo | improve | eng | modules/inspections/src/web/fields.tsx:30 |  | implemented |
| IN-226 | public/inspect-idf/js/admin.js:32 | `saveRequiredSets`: obligatorios por campo | improve | eng | modules/inspections/src/web/fields.tsx:30 |  | implemented |
| IN-227 | public/inspect-idf/js/admin.js:47 | `escapeAttribute`: escape de atributos HTML; React ya escapa | drop | eng |  |  | dropped |
| IN-228 | public/inspect-idf/js/admin.js:60 | `renderDaysCheckboxes`: casillas de los días permitidos de un casillero | improve | eng | modules/inspections/src/web/closets.tsx:24 |  | implemented |
| IN-229 | public/inspect-idf/js/admin.js:71 | `collectDaysFrom`: casillas de los días permitidos de un casillero | improve | eng | modules/inspections/src/web/closets.tsx:24 |  | implemented |
| IN-230 | public/inspect-idf/js/admin.js:76 | `loadUnits`: unidad de temperatura | improve | eng | modules/inspections/src/web/settings.tsx:38 |  | implemented |
| IN-231 | public/inspect-idf/js/admin.js:95 | `initAddDays`: casillas del casillero nuevo; V8 tiene un solo formulario | drop | eng |  |  | dropped |
| IN-232 | public/inspect-idf/js/admin.js:101 | `loadIDFs`: lista y edita los casilleros ordenados por ubicación y piso; V8 por prioridad y código | improve | eng | modules/inspections/src/web/closets.tsx:52 |  | implemented |
| IN-233 | public/inspect-idf/js/admin.js:179 | `loadSets`: lista, crea y edita campos y valores | improve | eng | modules/inspections/src/web/fields.tsx:74 |  | implemented |
| IN-234 | public/inspect-idf/js/admin.js:192 | `loadValuesFor`: lista, crea y edita campos y valores | improve | eng | modules/inspections/src/web/fields.tsx:74 |  | implemented |
| IN-235 | public/inspect-idf/js/admin.js:304 | `initNewValuePalette`: paleta de un valor nuevo | drop | eng |  |  | dropped |
| IN-236 | public/inspect-idf/js/admin.js:341 | `loadMedia`: carga los límites de fotos (sigue lo que se decida en IN-189) | drop | eng |  |  | dropped |
| IN-237 | public/inspect-idf/js/admin.js:353 | `collectAllowedDays`: casillas de los días permitidos de un casillero | improve | eng | modules/inspections/src/web/closets.tsx:24 |  | implemented |
| IN-238 | public/inspect-idf/js/admin.js:365 | `syncRequiredBadges`: insignia de obligatorio en la lista de conjuntos | drop | eng |  |  | dropped |
| IN-239 | public/inspect-idf/js/admin.js:386 | `api`: cliente web de V7 | drop | eng |  |  | dropped |
| IN-240 | public/inspect-idf/js/admin.js:425 | `applyTypeUi`: muestra el tipo (lista o texto) al crear o editar un campo (sigue lo que se decida en IN-136) | drop | eng |  |  | dropped |
| IN-241 | public/inspect-idf/js/admin.js:435 | `refreshTypeUi`: muestra el tipo (lista o texto) al crear o editar un campo (sigue lo que se decida en IN-136) | drop | eng |  |  | dropped |
| IN-242 | public/inspect-idf/js/admin.js:463 | `postNewSet`: lista, crea y edita campos y valores | improve | eng | modules/inspections/src/web/fields.tsx:74 |  | implemented |
| IN-243 | public/inspect-idf/js/admin.js:528 | `saveCurrentSetMeta`: lista, crea y edita campos y valores | improve | eng | modules/inspections/src/web/fields.tsx:74 |  | implemented |
| IN-244 | public/inspect-idf/js/admin.js:560 | `hookDeleteBtn`: botón de borrar un campo (sigue lo que se decida en IN-062) | drop | eng |  |  | dropped |
| IN-245 | public/inspect-idf/js/admin.js:584 | `hookValuesAddBtn`: lista, crea y edita campos y valores | improve | eng | modules/inspections/src/web/fields.tsx:74 |  | implemented |
| IN-246 | public/inspect-idf/js/feedback.js:20 | `notify`: aviso y confirmación; V8 usa avisos de la pantalla y confirmación del navegador | improve | eng | modules/inspections/src/web/detail.tsx:57 |  | implemented |
| IN-247 | public/inspect-idf/js/feedback.js:24 | `ask`: aviso y confirmación; V8 usa avisos de la pantalla y confirmación del navegador | improve | eng | modules/inspections/src/web/detail.tsx:57 |  | implemented |
| IN-248 | public/inspect-idf/js/inspection-lightbox-addon.js:21 | `refreshUrls`: visor de fotos con anterior y siguiente; V8 abre cada foto completa en una pestaña | improve | eng | modules/inspections/src/web/detail.tsx:100 |  | implemented |
| IN-249 | public/inspect-idf/js/inspection-lightbox-addon.js:36 | `showPhoto`: visor de fotos con anterior y siguiente; V8 abre cada foto completa en una pestaña | improve | eng | modules/inspections/src/web/detail.tsx:100 |  | implemented |
| IN-250 | public/inspect-idf/js/inspection.js:3 | `__parseSQLUTC`: muestra la hora del servidor en hora local de 12 horas; V8 muestra el día local y la hora | improve | eng | modules/inspections/src/web/detail.tsx:28 |  | implemented |
| IN-251 | public/inspect-idf/js/inspection.js:16 | `fmtLocal12Full`: muestra la hora del servidor en hora local de 12 horas; V8 muestra el día local y la hora | improve | eng | modules/inspections/src/web/detail.tsx:28 |  | implemented |
| IN-252 | public/inspect-idf/js/inspection.js:26 | `extraFields`: lee los campos antiguos de la inspección y el id de la dirección; V8 guarda las respuestas con nombre y etiqueta | drop | eng |  |  | dropped |
| IN-253 | public/inspect-idf/js/inspection.js:30 | `key`: lee los campos antiguos de la inspección y el id de la dirección; V8 guarda las respuestas con nombre y etiqueta | drop | eng |  |  | dropped |
| IN-254 | public/inspect-idf/js/inspection.js:47 | `q`: lee los campos antiguos de la inspección y el id de la dirección; V8 guarda las respuestas con nombre y etiqueta | drop | eng |  |  | dropped |
| IN-255 | public/inspect-idf/js/inspection.js:48 | `api`: lee los campos antiguos de la inspección y el id de la dirección; V8 guarda las respuestas con nombre y etiqueta | drop | eng |  |  | dropped |
| IN-256 | public/inspect-idf/js/inspection.js:50 | `loadDetail`: pantalla de detalle de la inspección con respuestas, lecturas, fotos y descargas | improve | eng | modules/inspections/src/web/detail.tsx:12 |  | implemented |
| IN-257 | public/inspect-idf/js/inspections.js:3 | `__parseSQLUTC`: copia del formateo de hora | drop | eng |  |  | dropped |
| IN-258 | public/inspect-idf/js/inspections.js:16 | `fmtLocal12Full`: copia del formateo de hora | drop | eng |  |  | dropped |
| IN-259 | public/inspect-idf/js/inspections.js:24 | `fetchCalendarCounts`: carga los conteos del calendario | improve | eng | modules/inspections/src/web/compliance.tsx:26 |  | implemented |
| IN-260 | public/inspect-idf/js/inspections.js:42 | `attachPullToRefresh`: gesto de deslizar para refrescar; V8 vuelve a pedir los datos al volver a la ventana | drop | eng |  |  | dropped |
| IN-261 | public/inspect-idf/js/inspections.js:64 | `api`: ayuda web de V7 | drop | eng |  |  | dropped |
| IN-262 | public/inspect-idf/js/inspections.js:70 | `currentInspectionRange`: rango de fechas y carga de la lista; V8 con paginación | improve | eng | modules/inspections/src/web/history.tsx:22 |  | implemented |
| IN-263 | public/inspect-idf/js/inspections.js:78 | `load`: rango de fechas y carga de la lista; V8 con paginación | improve | eng | modules/inspections/src/web/history.tsx:22 |  | implemented |
| IN-264 | public/inspect-idf/js/inspections.js:113 | `ymd`: ayuda web de V7 | drop | eng |  |  | dropped |
| IN-265 | public/inspect-idf/js/inspections.js:115 | `renderCalendar`: dibuja el mes con cada día; V8 marca el estado del día | improve | eng | modules/inspections/src/web/compliance.tsx:54 |  | implemented |
| IN-266 | public/inspect-idf/js/inspections.js:168 | `draw`: dibuja el mes con cada día; V8 marca el estado del día | improve | eng | modules/inspections/src/web/compliance.tsx:54 |  | implemented |
| IN-267 | public/inspect-idf/js/inspections.js:169 | `refresh`: dibuja el mes con cada día; V8 marca el estado del día | improve | eng | modules/inspections/src/web/compliance.tsx:54 |  | implemented |
| IN-268 | public/inspect-idf/js/inspections.js:172 | `ymd`: ayuda web de V7 | drop | eng |  |  | dropped |
| IN-269 | public/inspect-idf/js/inspections.js:228 | `onCalendarClick`: al tocar un día del calendario filtra el historial por ese día; V8 muestra el calendario sin enlazar los días. Se enlazará cada día con el historial de ese día | keep | eng | modules/inspections/src/web/compliance.tsx:101 |  | implemented |
| IN-270 | public/inspect-idf/js/inspections.js:252 | `showInspectionMessage`: mensaje de resultado de la lista | improve | eng | modules/inspections/src/web/history.tsx:52 |  | implemented |
| IN-271 | public/inspect-idf/js/inspections.js:256 | `exportCurrentToCSV`: exporta el historial filtrado a CSV | improve | eng | modules/inspections/src/web/history.tsx:52 |  | implemented |
| IN-272 | public/inspect-idf/js/inspections.js:285 | `applyRangeFromInputs`: aplica las fechas escritas (sigue lo que se decida en IN-273) | improve | eng | modules/inspections/src/web/history.tsx:12 |  | implemented |
| IN-273 | public/inspect-idf/js/inspections.js:301 | `applyRangePreset`: atajos de fechas del historial (día, últimos 7 días, últimos 30 días, todo); V8 tiene desde y hasta. Propongo agregar los atajos | keep | yes | modules/inspections/src/web/history.tsx:12 |  | implemented |
| IN-274 | public/inspect-idf/js/inspections.js:303 | `pad`: ayudas y etiqueta del atajo de fechas (sigue lo que se decida en IN-273) | improve | eng | modules/inspections/src/web/history.tsx:12 |  | implemented |
| IN-275 | public/inspect-idf/js/inspections.js:304 | `ymd`: ayudas y etiqueta del atajo de fechas (sigue lo que se decida en IN-273) | improve | eng | modules/inspections/src/web/history.tsx:12 |  | implemented |
| IN-276 | public/inspect-idf/js/inspections.js:361 | `updateExportButtonLabel`: ayudas y etiqueta del atajo de fechas (sigue lo que se decida en IN-273) | improve | eng | modules/inspections/src/web/history.tsx:12 |  | implemented |
| IN-277 | public/inspect-idf/js/inspector.js:34 | `formatAttachmentError`: arma el mensaje cuando los adjuntos pasan el límite; V8 envía el PDF y deja el ZIP fuera | drop | eng |  |  | dropped |
| IN-278 | public/inspect-idf/js/inspector.js:38 | `mb`: arma el mensaje cuando los adjuntos pasan el límite; V8 envía el PDF y deja el ZIP fuera | drop | eng |  |  | dropped |
| IN-279 | public/inspect-idf/js/inspector.js:49 | `bytesHuman`: ayudas de formato y de escape de la pantalla de V7 | drop | eng |  |  | dropped |
| IN-280 | public/inspect-idf/js/inspector.js:57 | `escapeHtml`: ayudas de formato y de escape de la pantalla de V7 | drop | eng |  |  | dropped |
| IN-281 | public/inspect-idf/js/inspector.js:66 | `fileKey`: ayudas de formato y de escape de la pantalla de V7 | drop | eng |  |  | dropped |
| IN-282 | public/inspect-idf/js/inspector.js:71 | `loadPhotoLimits`: lee los límites de fotos (sigue lo que se decida en IN-189) | drop | eng |  |  | dropped |
| IN-283 | public/inspect-idf/js/inspector.js:81 | `__syncPhotoInputFiles`: sincroniza la lista de archivos con el campo; V8 sube cada foto al elegirla | drop | eng |  |  | dropped |
| IN-284 | public/inspect-idf/js/inspector.js:93 | `__clearSelectedPhotos`: sincroniza la lista de archivos con el campo; V8 sube cada foto al elegirla | drop | eng |  |  | dropped |
| IN-285 | public/inspect-idf/js/inspector.js:101 | `__addSelectedPhotos`: acepta fotos y rechaza las que no son imagen o pasan el límite; V8 acepta imágenes y respeta el máximo de fotos | improve | eng | modules/inspections/src/web/run.tsx:199 |  | implemented |
| IN-286 | public/inspect-idf/js/inspector.js:135 | `requiredFieldKey`: marca los campos obligatorios; V8 los marca en el formulario y el servidor los exige | improve | eng | modules/inspections/src/web/run.tsx:145 |  | implemented |
| IN-287 | public/inspect-idf/js/inspector.js:140 | `markRequiredFields`: marca los campos obligatorios; V8 los marca en el formulario y el servidor los exige | improve | eng | modules/inspections/src/web/run.tsx:145 |  | implemented |
| IN-288 | public/inspect-idf/js/inspector.js:164 | `loadRequiredFieldMarkers`: marca los campos obligatorios; V8 los marca en el formulario y el servidor los exige | improve | eng | modules/inspections/src/web/run.tsx:145 |  | implemented |
| IN-289 | public/inspect-idf/js/inspector.js:175 | `renderDynamicSets`: dibuja los campos y llena sus listas; V8 los lee de los campos activos | improve | eng | modules/inspections/src/web/run.tsx:229 |  | implemented |
| IN-290 | public/inspect-idf/js/inspector.js:204 | `renderExtraFields`: dibuja los campos y llena sus listas; V8 los lee de los campos activos | improve | eng | modules/inspections/src/web/run.tsx:229 |  | implemented |
| IN-291 | public/inspect-idf/js/inspector.js:215 | `fillSelect`: dibuja los campos y llena sus listas; V8 los lee de los campos activos | improve | eng | modules/inspections/src/web/run.tsx:229 |  | implemented |
| IN-292 | public/inspect-idf/js/inspector.js:231 | `api`: cliente web de V7 | drop | eng |  |  | dropped |
| IN-293 | public/inspect-idf/js/inspector.js:240 | `loadIDFsSelect`: lista de casilleros activos para elegir | improve | eng | modules/inspections/src/web/run.tsx:258 |  | implemented |
| IN-294 | public/inspect-idf/js/inspector.js:247 | `loadNextIDF`: sugiere el próximo casillero y trae las lecturas | improve | eng | modules/inspections/src/web/run.tsx:241 |  | implemented |
| IN-295 | public/inspect-idf/js/inspector.js:268 | `loadNextIDFAndEnvironment`: sugiere el próximo casillero y trae las lecturas | improve | eng | modules/inspections/src/web/run.tsx:241 |  | implemented |
| IN-296 | public/inspect-idf/js/inspector.js:283 | `newInspectionSubmissionId`: id del envío que se conserva hasta que sale bien, guardado en la sesión del navegador | improve | eng | modules/inspections/src/web/run.tsx:15 |  | implemented |
| IN-297 | public/inspect-idf/js/inspector.js:288 | `readPendingInspection`: id del envío que se conserva hasta que sale bien, guardado en la sesión del navegador | improve | eng | modules/inspections/src/web/run.tsx:15 |  | implemented |
| IN-298 | public/inspect-idf/js/inspector.js:295 | `writePendingInspection`: id del envío que se conserva hasta que sale bien, guardado en la sesión del navegador | improve | eng | modules/inspections/src/web/run.tsx:15 |  | implemented |
| IN-299 | public/inspect-idf/js/inspector.js:299 | `clearPendingInspection`: id del envío que se conserva hasta que sale bien, guardado en la sesión del navegador | improve | eng | modules/inspections/src/web/run.tsx:15 |  | implemented |
| IN-300 | public/inspect-idf/js/inspector.js:307 | `lockPendingInspectionFields`: bloquea el formulario mientras hay un envío pendiente; V8 reenvía con el mismo id y avisa si el contenido cambió | drop | eng |  |  | dropped |
| IN-301 | public/inspect-idf/js/inspector.js:321 | `showPendingInspectionValues`: bloquea el formulario mientras hay un envío pendiente; V8 reenvía con el mismo id y avisa si el contenido cambió | drop | eng |  |  | dropped |
| IN-302 | public/inspect-idf/js/inspector.js:324 | `put`: ayuda de V7 | drop | eng |  |  | dropped |
| IN-303 | public/inspect-idf/js/inspector.js:333 | `setInspectionSaveUi`: estado del botón de guardar y mensaje | improve | eng | modules/inspections/src/web/run.tsx:218 |  | implemented |
| IN-304 | public/inspect-idf/js/inspector.js:355 | `inspectionErrorText`: traduce el error del servidor a un texto | improve | eng | modules/inspections/src/web/common.tsx:5 |  | implemented |
| IN-305 | public/inspect-idf/js/inspector.js:378 | `isRecoverableAttachmentSizeFailure`: errores recuperables por tamaño de adjuntos; V8 no los tiene | drop | eng |  |  | dropped |
| IN-306 | public/inspect-idf/js/inspector.js:382 | `invalidateRecoverableAttachmentError`: errores recuperables por tamaño de adjuntos; V8 no los tiene | drop | eng |  |  | dropped |
| IN-307 | public/inspect-idf/js/inspector.js:392 | `readInspectionStatus`: si se perdió la respuesta, comprueba si se guardó y no lo envía otra vez | improve | eng | modules/inspections/src/api.ts:282 |  | implemented |
| IN-308 | public/inspect-idf/js/inspector.js:396 | `scheduleInspectionRecovery`: si se perdió la respuesta, comprueba si se guardó y no lo envía otra vez | improve | eng | modules/inspections/src/api.ts:282 |  | implemented |
| IN-309 | public/inspect-idf/js/inspector.js:401 | `confirmInspectionSaved`: confirma el guardado y limpia el formulario | improve | eng | modules/inspections/src/web/run.tsx:98 |  | implemented |
| IN-310 | public/inspect-idf/js/inspector.js:416 | `handleInspectionFailure`: maneja el fallo de un envío: dato faltante, repetido o error | improve | eng | modules/inspections/src/web/run.tsx:105 |  | implemented |
| IN-311 | public/inspect-idf/js/inspector.js:457 | `uploadInspectionPhotos`: sube las fotos de un envío | improve | eng | modules/inspections/src/api.ts:220 |  | implemented |
| IN-312 | public/inspect-idf/js/inspector.js:480 | `recoverPendingInspection`: si se perdió la respuesta, comprueba si se guardó y no lo envía otra vez | improve | eng | modules/inspections/src/api.ts:282 |  | implemented |
| IN-313 | public/inspect-idf/js/inspector.js:508 | `submitInspectionOnce`: envía una vez con id estable | improve | eng | modules/inspections/src/web/run.tsx:93 |  | implemented |
| IN-314 | public/inspect-idf/js/inspector.js:617 | `__revokePreviews`: vista previa y lista de las fotos con quitar | improve | eng | modules/inspections/src/web/run.tsx:188 |  | implemented |
| IN-315 | public/inspect-idf/js/inspector.js:619 | `__renderPhotoList`: vista previa y lista de las fotos con quitar | improve | eng | modules/inspections/src/web/run.tsx:188 |  | implemented |
| IN-316 | public/inspect-idf/js/inspector.js:640 | `__renderPreviews`: vista previa y lista de las fotos con quitar | improve | eng | modules/inspections/src/web/run.tsx:188 |  | implemented |
| IN-317 | public/inspect-idf/js/inspector.js:707 | `__lnmsClearEnv`: muestra qué leyó LibreNMS y avisa si no hay lectura vigente; V8 lo muestra en un recuadro de lecturas | improve | eng | modules/inspections/src/web/run.tsx:22 |  | implemented |
| IN-318 | public/inspect-idf/js/inspector.js:720 | `__lnmsFindSelect`: muestra qué leyó LibreNMS y avisa si no hay lectura vigente; V8 lo muestra en un recuadro de lecturas | improve | eng | modules/inspections/src/web/run.tsx:22 |  | implemented |
| IN-319 | public/inspect-idf/js/inspector.js:740 | `__lnmsShowBadge`: muestra qué leyó LibreNMS y avisa si no hay lectura vigente; V8 lo muestra en un recuadro de lecturas | improve | eng | modules/inspections/src/web/run.tsx:22 |  | implemented |
| IN-320 | public/inspect-idf/js/inspector.js:755 | `__lnmsFmtTime`: muestra qué leyó LibreNMS y avisa si no hay lectura vigente; V8 lo muestra en un recuadro de lecturas | improve | eng | modules/inspections/src/web/run.tsx:22 |  | implemented |
| IN-321 | public/inspect-idf/js/inspector.js:767 | `__lnmsApplyField`: muestra qué leyó LibreNMS y avisa si no hay lectura vigente; V8 lo muestra en un recuadro de lecturas | improve | eng | modules/inspections/src/web/run.tsx:22 |  | implemented |
| IN-322 | public/inspect-idf/js/inspector.js:814 | `autoFillIdfFromLibreNMS`: muestra qué leyó LibreNMS y avisa si no hay lectura vigente; V8 lo muestra en un recuadro de lecturas | improve | eng | modules/inspections/src/web/run.tsx:22 |  | implemented |
| IN-323 | public/inspect-idf/js/inspector.js:843 | `applyPdu`: rellena temperatura, humedad y UPS según el PDU o UPS elegido (sigue lo que se decida en IN-124) | keep | eng | modules/network-watch/src/environment.ts:29 |  | implemented |
| IN-324 | public/inspect-idf/js/inspector.js:858 | `applyUps`: rellena temperatura, humedad y UPS según el PDU o UPS elegido (sigue lo que se decida en IN-124) | keep | eng | modules/network-watch/src/environment.ts:29 |  | implemented |
| IN-325 | public/inspect-idf/js/inspector.js:885 | `showToast`: aviso breve de resultado | improve | eng | modules/inspections/src/web/run.tsx:98 |  | implemented |
| IN-326 | public/inspect-idf/js/reports-charts.js:4 | `aggBy`: gráficos de los reportes (sigue lo que se decida en IN-157) | improve | eng | modules/inspections/src/web/history.tsx:36 |  | implemented |
| IN-327 | public/inspect-idf/js/reports-charts.js:5 | `aggByDate`: gráficos de los reportes (sigue lo que se decida en IN-157) | improve | eng | modules/inspections/src/web/history.tsx:36 |  | implemented |
| IN-328 | public/inspect-idf/js/reports-charts.js:7 | `makeChart`: gráficos de los reportes (sigue lo que se decida en IN-157) | improve | eng | modules/inspections/src/web/history.tsx:36 |  | implemented |
| IN-329 | public/inspect-idf/js/reports-charts.js:11 | `drawCharts`: gráficos de los reportes (sigue lo que se decida en IN-157) | improve | eng | modules/inspections/src/web/history.tsx:36 |  | implemented |
| IN-330 | public/inspect-idf/js/reports-trend.js:3 | `drawTrendChart`: gráfico de tendencia (sigue lo que se decida en IN-176) | improve | eng | modules/inspections/src/web/compliance.tsx:26 |  | implemented |
| IN-331 | public/inspect-idf/js/reports.js:3 | `fmt`: atajos de fechas de reportes (hoy, semana, mes) (sigue lo que se decida en IN-273) | improve | eng | modules/inspections/src/web/history.tsx:12 |  | implemented |
| IN-332 | public/inspect-idf/js/reports.js:4 | `startOfWeek`: atajos de fechas de reportes (hoy, semana, mes) (sigue lo que se decida en IN-273) | improve | eng | modules/inspections/src/web/history.tsx:12 |  | implemented |
| IN-333 | public/inspect-idf/js/reports.js:5 | `startOfMonth`: atajos de fechas de reportes (hoy, semana, mes) (sigue lo que se decida en IN-273) | improve | eng | modules/inspections/src/web/history.tsx:12 |  | implemented |
| IN-334 | public/inspect-idf/js/reports.js:6 | `endOfMonth`: atajos de fechas de reportes (hoy, semana, mes) (sigue lo que se decida en IN-273) | improve | eng | modules/inspections/src/web/history.tsx:12 |  | implemented |
| IN-335 | public/inspect-idf/js/reports.js:7 | `applyQuickRange`: atajos de fechas de reportes (hoy, semana, mes) (sigue lo que se decida en IN-273) | improve | eng | modules/inspections/src/web/history.tsx:12 |  | implemented |
| IN-336 | public/inspect-idf/js/reports.js:18 | `getMulti`: filtra por días de la semana (sigue lo que se decida en IN-157) | improve | eng | modules/inspections/src/web/history.tsx:36 |  | implemented |
| IN-337 | public/inspect-idf/js/reports.js:21 | `syncWeekdayChipsFromSelect`: filtra por días de la semana (sigue lo que se decida en IN-157) | improve | eng | modules/inspections/src/web/history.tsx:36 |  | implemented |
| IN-338 | public/inspect-idf/js/reports.js:31 | `initWeekdayChips`: filtra por días de la semana (sigue lo que se decida en IN-157) | improve | eng | modules/inspections/src/web/history.tsx:36 |  | implemented |
| IN-339 | public/inspect-idf/js/reports.js:47 | `api`: cliente web de V7 | drop | eng |  |  | dropped |
| IN-340 | public/inspect-idf/js/reports.js:60 | `setReportStatus`: estado y errores de las solicitudes de reportes | improve | eng | modules/inspections/src/web/common.tsx:5 |  | implemented |
| IN-341 | public/inspect-idf/js/reports.js:64 | `reportRequest`: estado y errores de las solicitudes de reportes | improve | eng | modules/inspections/src/web/common.tsx:5 |  | implemented |
| IN-342 | public/inspect-idf/js/reports.js:84 | `loadSets`: carga campos y opciones de agrupación (sigue lo que se decida en IN-157) | improve | eng | modules/inspections/src/web/history.tsx:36 |  | implemented |
| IN-343 | public/inspect-idf/js/reports.js:107 | `populateGroupByOptions`: carga campos y opciones de agrupación (sigue lo que se decida en IN-157) | improve | eng | modules/inspections/src/web/history.tsx:36 |  | implemented |
| IN-344 | public/inspect-idf/js/reports.js:125 | `loadIDFs`: carga los casilleros para filtrar | improve | eng | modules/inspections/src/web/history.tsx:20 |  | implemented |
| IN-345 | public/inspect-idf/js/reports.js:146 | `addFilterRow`: filas de filtro por campo y valor, búsqueda y etiquetas legibles (sigue lo que se decida en IN-157) | improve | eng | modules/inspections/src/web/history.tsx:36 |  | implemented |
| IN-346 | public/inspect-idf/js/reports.js:162 | `updateVals`: filas de filtro por campo y valor, búsqueda y etiquetas legibles (sigue lo que se decida en IN-157) | improve | eng | modules/inspections/src/web/history.tsx:36 |  | implemented |
| IN-347 | public/inspect-idf/js/reports.js:174 | `collectFilters`: filas de filtro por campo y valor, búsqueda y etiquetas legibles (sigue lo que se decida en IN-157) | improve | eng | modules/inspections/src/web/history.tsx:36 |  | implemented |
| IN-348 | public/inspect-idf/js/reports.js:187 | `search`: filas de filtro por campo y valor, búsqueda y etiquetas legibles (sigue lo que se decida en IN-157) | improve | eng | modules/inspections/src/web/history.tsx:36 |  | implemented |
| IN-349 | public/inspect-idf/js/reports.js:216 | `labelOf`: filas de filtro por campo y valor, búsqueda y etiquetas legibles (sigue lo que se decida en IN-157) | improve | eng | modules/inspections/src/web/history.tsx:36 |  | implemented |
| IN-350 | public/inspect-idf/js/reports.js:230 | `prettyKey`: filas de filtro por campo y valor, búsqueda y etiquetas legibles (sigue lo que se decida en IN-157) | improve | eng | modules/inspections/src/web/history.tsx:36 |  | implemented |
| IN-351 | public/inspect-idf/js/reports.js:250 | `slugOf`: filas de filtro por campo y valor, búsqueda y etiquetas legibles (sigue lo que se decida en IN-157) | improve | eng | modules/inspections/src/web/history.tsx:36 |  | implemented |
| IN-352 | public/inspect-idf/js/reports.js:272 | `headerLabelForKey`: filas de filtro por campo y valor, búsqueda y etiquetas legibles (sigue lo que se decida en IN-157) | improve | eng | modules/inspections/src/web/history.tsx:36 |  | implemented |
| IN-353 | public/inspect-idf/js/reports.js:339 | `loadPresets`: carga y arma los reportes guardados (sigue lo que se decida en IN-165) | drop | eng | modules/inspections/src/api.ts:379 |  | dropped |
| IN-354 | public/inspect-idf/js/reports.js:346 | `currentPayload`: carga y arma los reportes guardados (sigue lo que se decida en IN-165) | drop | eng | modules/inspections/src/api.ts:379 |  | dropped |
| IN-355 | public/inspect-idf/js/reports.js:399 | `groupReportRows`: agrupa y dibuja el resultado por campo o casillero (sigue lo que se decida en IN-157) | improve | eng | modules/inspections/src/web/history.tsx:36 |  | implemented |
| IN-356 | public/inspect-idf/js/reports.js:402 | `labelOfLocal`: agrupa y dibuja el resultado por campo o casillero (sigue lo que se decida en IN-157) | improve | eng | modules/inspections/src/web/history.tsx:36 |  | implemented |
| IN-357 | public/inspect-idf/js/reports.js:475 | `renderGrouped`: agrupa y dibuja el resultado por campo o casillero (sigue lo que se decida en IN-157) | improve | eng | modules/inspections/src/web/history.tsx:36 |  | implemented |
| IN-358 | public/inspect-idf/js/reports.js:507 | `compliancePayload`: calcula y exporta el cumplimiento (sigue lo que se decida en IN-176) | improve | eng | modules/inspections/src/web/compliance.tsx:26 |  | implemented |
| IN-359 | public/inspect-idf/js/reports.js:514 | `loadCompliance`: calcula y exporta el cumplimiento (sigue lo que se decida en IN-176) | improve | eng | modules/inspections/src/web/compliance.tsx:26 |  | implemented |
| IN-360 | public/inspect-idf/js/reports.js:541 | `exportGroupedCSV`: calcula y exporta el cumplimiento (sigue lo que se decida en IN-176) | improve | eng | modules/inspections/src/web/compliance.tsx:26 |  | implemented |
| IN-361 | public/inspect-idf/js/reports.js:555 | `copyCurl`: copia la llamada a la API como cURL (sigue lo que se decida en IN-165) | drop | eng |  |  | dropped |
| IN-362 | public/inspect-idf/js/reports.js:557 | `quote`: copia la llamada a la API como cURL (sigue lo que se decida en IN-165) | drop | eng |  |  | dropped |
| IN-363 | public/inspect-idf/js/reports.js:577 | `buildTrend`: calcula la tendencia (sigue lo que se decida en IN-176) | improve | eng | modules/inspections/src/web/compliance.tsx:26 |  | implemented |
| IN-364 | public/inspect-idf/js/safe-render.js:2 | `escapeHtml`: escape de HTML; React ya escapa | drop | eng |  |  | dropped |
| IN-365 | public/inspect-idf/js/safe-render.js:7 | `csvCell`: texto de celda CSV que no se ejecuta como fórmula | improve | eng | modules/inspections/src/model.ts:202 |  | implemented |
| IN-366 | test/inspect-idf-idempotency.test.js:12 | `pngFixture`: ayudas de las pruebas de V7 (imagen de prueba, servidor y envíos de ejemplo); V8 prueba con su base embebida | drop | eng |  |  | dropped |
| IN-367 | test/inspect-idf-idempotency.test.js:17 | `withServer`: ayudas de las pruebas de V7 (imagen de prueba, servidor y envíos de ejemplo); V8 prueba con su base embebida | drop | eng |  |  | dropped |
| IN-368 | test/inspect-idf-idempotency.test.js:29 | `clearInspectModules`: ayudas de las pruebas de V7 (imagen de prueba, servidor y envíos de ejemplo); V8 prueba con su base embebida | drop | eng |  |  | dropped |
| IN-369 | test/inspect-idf-idempotency.test.js:69 | `createInspection`: ayudas de las pruebas de V7 (imagen de prueba, servidor y envíos de ejemplo); V8 prueba con su base embebida | drop | eng |  |  | dropped |
| IN-370 | test/inspect-idf-idempotency.test.js:97 | `createInspection`: ayudas de las pruebas de V7 (imagen de prueba, servidor y envíos de ejemplo); V8 prueba con su base embebida | drop | eng |  |  | dropped |
| IN-371 | test/inspect-idf-idempotency.test.js:112 | `createInspection`: ayudas de las pruebas de V7 (imagen de prueba, servidor y envíos de ejemplo); V8 prueba con su base embebida | drop | eng |  |  | dropped |
| IN-372 | test/inspect-idf-idempotency.test.js:241 | `postSave`: ayudas de las pruebas de V7 (imagen de prueba, servidor y envíos de ejemplo); V8 prueba con su base embebida | drop | eng |  |  | dropped |
| IN-373 | test/inspect-idf-idempotency.test.js:242 | `post`: ayudas de las pruebas de V7 (imagen de prueba, servidor y envíos de ejemplo); V8 prueba con su base embebida | drop | eng |  |  | dropped |
| IN-374 | test/inspect-idf-idempotency.test.js:324 | `uploadPhoto`: ayudas de las pruebas de V7 (imagen de prueba, servidor y envíos de ejemplo); V8 prueba con su base embebida | drop | eng |  |  | dropped |
| IN-375 | test/inspect-idf-idempotency.test.js:369 | `uploadForSizeRetry`: ayudas de las pruebas de V7 (imagen de prueba, servidor y envíos de ejemplo); V8 prueba con su base embebida | drop | eng |  |  | dropped |
| IN-376 | test/inspect-idf-option-values.test.js:13 | `open`: ayudas de la prueba de valores inactivos | drop | eng |  |  | dropped |
| IN-377 | test/inspect-idf-option-values.test.js:14 | `inactive`: ayudas de la prueba de valores inactivos | drop | eng |  |  | dropped |
| IN-378 | test/inspect-idf-reports.test.js:34 | `post`: ayudas de la prueba de reportes | drop | eng |  |  | dropped |
| IN-379 | test/inspect-idf-reports.test.js:40 | `expectError`: ayudas de la prueba de reportes | drop | eng |  |  | dropped |
| IN-380 | test/inspect-idf-required-fields.test.js:9 | `database`: ayuda de la prueba de obligatorios | drop | eng |  |  | dropped |
| IN-381 | test/inspect-idf-rereview.test.js:12 | `read`: ayudas de la prueba de revisión | drop | eng |  |  | dropped |
| IN-382 | test/inspect-idf-rereview.test.js:13 | `adminSource`: ayudas de la prueba de revisión | drop | eng |  |  | dropped |
| IN-383 | test/inspect-idf-rereview.test.js:63 | `request`: ayudas de la prueba de revisión | drop | eng |  |  | dropped |
| IN-384 | test/inspect-idf-rereview.test.js:67 | `json`: ayudas de la prueba de revisión | drop | eng |  |  | dropped |
| IN-385 | test/inspect-idf-rereview.test.js:72 | `idf`: ayudas de la prueba de revisión | drop | eng |  |  | dropped |
| IN-386 | test/inspect-idf-rereview.test.js:77 | `insert`: ayudas de la prueba de revisión | drop | eng |  |  | dropped |
| IN-387 | test/inspect-idf-rereview.test.js:114 | `api`: ayudas de la prueba de revisión | drop | eng |  |  | dropped |
| IN-388 | test/inspect-idf-rereview.test.js:217 | `fetch`: ayudas de la prueba de revisión | drop | eng |  |  | dropped |
| IN-389 | test/inspect-idf-review-remediation.test.js:60 | `put`: ayuda de la prueba de reparaciones | drop | eng |  |  | dropped |
| IN-390 | test/inspect-idf-rotation-media.test.js:36 | `json`: ayudas de la prueba de rotación y fotos | drop | eng |  |  | dropped |
| IN-391 | test/inspect-idf-rotation-media.test.js:41 | `write`: ayudas de la prueba de rotación y fotos | drop | eng |  |  | dropped |
| IN-392 | test/inspect-idf-storage-cache.test.js:12 | `serve`: ayudas de la prueba de almacenamiento y caché | drop | eng |  |  | dropped |
| IN-393 | test/inspect-idf-storage-cache.test.js:70 | `request`: ayudas de la prueba de almacenamiento y caché | drop | eng |  |  | dropped |
| IN-394 | test/inspect-idf-storage-cache.test.js:151 | `request`: ayudas de la prueba de almacenamiento y caché | drop | eng |  |  | dropped |
| IN-395 | inspect-idf/backend/routes/inspections.js:889 | `createInspection` (comportamiento): rechaza guardar una inspección sin ningún campo (no_fields); V8 acepta un envío sin respuestas, notas ni fotos si no hay campos obligatorios. Se agregará la negativa | keep | eng | modules/inspections/src/api.ts:300 | apps/api/test/inspections.test.ts:320 | tested |
| IN-396 | inspect-idf/backend/module.js:45 | `ensureInspectIdfTabs` (de PL-836): pestañas Panel, Inspecciones, Reportes y Admin dentro de la aplicación; V8 tiene Inspeccionar, Historial, Cumplimiento y, para quien administra, Casilleros, Campos y Ajustes | improve | eng | modules/inspections/src/web/common.tsx:45 |  | implemented |
| IN-397 | inspect-idf/backend/routes/inspections.js:221 | `PDF del informe` (de CL-108): PDF apaisado con tabla de campos de color; V8 genera un PDF vertical con respuestas de color, lecturas, notas y fotos, y numera las páginas | improve | eng | modules/inspections/src/report.ts:32 |  | implemented |
| IN-398 | inspect-idf/backend/routes/inspections.js:1191 | `conservación del historial`: V7 conserva las inspecciones hasta que un administrador las purga; V8 borra las más viejas que el período de conservación (24 meses por defecto, 3 a 120). (sigue lo que se decida en CL-058) | improve | eng | modules/inspections/src/tasks.ts:54 |  | implemented |
| IN-399 | inspect-idf/backend/routes/inspections.js:272 | `asunto y destinatarios del correo`: V7 usa un asunto fijo con el nombre de la empresa y el destinatario general de la aplicación; V8 usa un prefijo de asunto y hasta 20 destinatarios configurables en Ajustes, y el importador no los trae | improve | eng | modules/inspections/src/model.ts:112 |  | implemented |
