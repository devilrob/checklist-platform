# Function ledger: CL

Process: docs/process/PORTING.md. Verify with `node tools/ledger.mjs check <this file>`.

## Files

| File | Lines | Read ranges | State |
|---|---|---|---|
| routes/submission.js | 914 | 1-914 | read |
| routes/evidence.js | 305 | 1-305 | read |
| routes/formEditor.js | 57 | 1-57 | read |
| routes/history.js | 283 | 1-283 | read |
| routes/config.js | 31 | 1-31 | read |
| utils/checklistEvidenceProviders.js | 113 | 1-113 | read |
| utils/checklistSubmissionStore.js | 179 | 1-179 | read |
| utils/evidencePolicy.js | 24 | 1-24 | read |
| utils/pdfUtil.js | 1057 | 1-1057 | read |
| utils/validators.js | 76 | 1-76 | read |
| test/checklist-idempotency.test.js | 129 | 1-129 | read |
| test/history-access.test.js | 47 | 1-47 | read |
| test/history.test.js | 144 | 1-144 | read |
| test/pdf-injection.test.js | 53 | 1-53 | read |
| test/pdfUtil.test.js | 625 | 1-625 | read |
| test/v7-lot10.test.js | 443 | 1-443 | read |
| public/app.js | 3748 | 1-3748 | read |

## Functions

| ID | V7 (file:line) | What it does | Decision | Approved | V8 | Test | Status |
|---|---|---|---|---|---|---|---|
| CL-001 | routes/submission.js:82 | `safeName`: limpia el nombre de un archivo para el ZIP | keep | eng | modules/checklist/src/report.ts:89 |  | implemented |
| CL-002 | routes/submission.js:118 | `tsNow`: marca de tiempo para el nombre de archivo; V8 nombra el informe por la fecha local del envío | drop | eng |  |  | dropped |
| CL-003 | routes/submission.js:120 | `pad`: marca de tiempo para el nombre de archivo; V8 nombra el informe por la fecha local del envío | drop | eng |  |  | dropped |
| CL-004 | routes/submission.js:131 | `summarizeFields`: resumen de campos para el historial; V8 guarda las respuestas completas y cuenta OK, fallos, no aplica y sin responder | improve | eng | modules/checklist/src/api.ts:427 |  | implemented |
| CL-005 | routes/submission.js:135 | `resolveLogoPath`: busca el logo de la empresa para el PDF (sigue lo que se decida en CL-103) | improve | eng | modules/checklist/src/report.ts:37 |  | decided |
| CL-006 | routes/submission.js:149 | `buildPdfAndZipPaths`: rutas en disco del PDF y del ZIP; V8 los guarda en la base ligados al envío | improve | eng | modules/checklist/src/job.ts:40 |  | implemented |
| CL-007 | routes/submission.js:163 | `unlinkIfExists`: borra archivos sueltos en disco; V8 no los deja en disco | drop | eng |  |  | dropped |
| CL-008 | routes/submission.js:170 | `cleanupGeneratedArtifacts`: limpia el PDF y el ZIP si el envío falla; V8 rehace el informe borrando el anterior en la misma transacción | improve | eng | modules/checklist/src/job.ts:39 |  | implemented |
| CL-009 | routes/submission.js:176 | `cleanupDirectEvidenceFiles`: borra archivos sueltos en disco; V8 no los deja en disco | drop | eng |  |  | dropped |
| CL-010 | routes/submission.js:180 | `makeConfigError`: errores con código y mensaje; V8 devuelve un código y la pantalla lo traduce | improve | eng | modules/checklist/src/web/common.tsx:5 |  | implemented |
| CL-011 | routes/submission.js:188 | `makeSubmissionError`: errores con código y mensaje; V8 devuelve un código y la pantalla lo traduce | improve | eng | modules/checklist/src/web/common.tsx:5 |  | implemented |
| CL-012 | routes/submission.js:196 | `getSubmissionOwner`: dueño del envío para la idempotencia; V8 liga el envío a la organización y a la persona dentro de la huella | improve | eng | modules/checklist/src/api.ts:238 |  | implemented |
| CL-013 | routes/submission.js:201 | `readExecutionId`: lee el id de ejecución (8 a 128 caracteres) de la cabecera o del cuerpo; V8 es un UUID que elige la pantalla | improve | eng | modules/checklist/src/model.ts:86 |  | implemented |
| CL-014 | routes/submission.js:214 | `submissionRequestHash`: huella de la petición (responsable, campos, evidencias, notas); V8 la calcula con persona, plantilla, versión, respuestas y archivos | improve | eng | modules/checklist/src/api.ts:238 |  | implemented |
| CL-015 | routes/submission.js:232 | `toSmtpConfig`: configuración SMTP del envío; V8 usa el correo común de la plataforma | drop | eng |  |  | dropped |
| CL-016 | routes/submission.js:245 | `parseEvidenceRefs`: referencias de evidencia ya subidas; V8 recibe ids de archivos de la propia persona y exige que existan | improve | eng | modules/checklist/src/api.ts:248 |  | implemented |
| CL-017 | routes/submission.js:271 | `resolveEvidenceRefFiles`: referencias de evidencia ya subidas; V8 recibe ids de archivos de la propia persona y exige que existan | improve | eng | modules/checklist/src/api.ts:248 |  | implemented |
| CL-018 | routes/submission.js:287 | `parseRowNotes`: notas del operador por fila unidas en un texto; V8 guarda la nota dentro de cada respuesta (hasta 1000 caracteres) | improve | eng | modules/checklist/src/model.ts:64 |  | implemented |
| CL-019 | routes/submission.js:298 | `joinNotes`: notas del operador por fila unidas en un texto; V8 guarda la nota dentro de cada respuesta (hasta 1000 caracteres) | improve | eng | modules/checklist/src/model.ts:64 |  | implemented |
| CL-020 | routes/submission.js:308 | `safeBaseURL`: enlaces públicos a las evidencias en el correo (exigían dirección pública); V8 adjunta el PDF y el ZIP y, si no caben, dice que se descargue de la aplicación | drop | eng |  |  | dropped |
| CL-021 | routes/submission.js:321 | `buildPublicUrls`: enlaces públicos a las evidencias en el correo (exigían dirección pública); V8 adjunta el PDF y el ZIP y, si no caben, dice que se descargue de la aplicación | drop | eng |  |  | dropped |
| CL-022 | routes/submission.js:336 | `GET /: consulta de recuperación de un envío dudoso; V8: enviar otra vez con el mismo id devuelve el envío ya guardado | improve | eng | modules/checklist/src/api.ts:458 |  | implemented |
| CL-023 | routes/submission.js:358 | `POST /`: envío del checklist: valida, toma la evidencia, guarda, genera informe y correo; V8 guarda primero y construye informe y correo aparte con reintento | improve | eng | modules/checklist/src/api.ts:219 |  | implemented |
| CL-024 | routes/submission.js:499 | `requireSourceNote`: exige nota en una fila obligatoria cuya fuente no se pudo verificar; V8 la exige en cualquier fila de fuente no verificada, sea obligatoria o no (propongo igualar a V7) | keep | ask | modules/checklist/src/model.ts:115 |  | read |
| CL-025 | routes/submission.js:660 | `pad`: rellena con ceros para la fecha; V8 usa la fecha local de la empresa | drop | eng |  |  | dropped |
| CL-026 | routes/evidence.js:37 | `safeId`: ayudas de la subida por trozos (id, dueño, nombre, carpeta, metadatos); V8 sube cada archivo entero | drop | eng |  |  | dropped |
| CL-027 | routes/evidence.js:44 | `generateUploadId`: ayudas de la subida por trozos (id, dueño, nombre, carpeta, metadatos); V8 sube cada archivo entero | drop | eng |  |  | dropped |
| CL-028 | routes/evidence.js:48 | `uploadOwner`: ayudas de la subida por trozos (id, dueño, nombre, carpeta, metadatos); V8 sube cada archivo entero | drop | eng |  |  | dropped |
| CL-029 | routes/evidence.js:55 | `safeName`: ayudas de la subida por trozos (id, dueño, nombre, carpeta, metadatos); V8 sube cada archivo entero | drop | eng |  |  | dropped |
| CL-030 | routes/evidence.js:65 | `chunkDir`: ayudas de la subida por trozos (id, dueño, nombre, carpeta, metadatos); V8 sube cada archivo entero | drop | eng |  |  | dropped |
| CL-031 | routes/evidence.js:69 | `metaPath`: ayudas de la subida por trozos (id, dueño, nombre, carpeta, metadatos); V8 sube cada archivo entero | drop | eng |  |  | dropped |
| CL-032 | routes/evidence.js:75 | `cleanupExpiredUploads`: borra subidas sin usar; V8 lo hace cada día a los 2 días | improve | eng | modules/checklist/src/tasks.ts:61 |  | implemented |
| CL-033 | routes/evidence.js:93 | `pendingUploads`: subidas pendientes de la persona y bytes recibidos; V8 cuenta archivos y bytes pendientes bajo un candado por persona | improve | eng | modules/checklist/src/api.ts:180 |  | implemented |
| CL-034 | routes/evidence.js:96 | `readMeta`: subidas pendientes de la persona y bytes recibidos; V8 cuenta archivos y bytes pendientes bajo un candado por persona | improve | eng | modules/checklist/src/api.ts:180 |  | implemented |
| CL-035 | routes/evidence.js:113 | `receivedBytes`: subidas pendientes de la persona y bytes recibidos; V8 cuenta archivos y bytes pendientes bajo un candado por persona | improve | eng | modules/checklist/src/api.ts:180 |  | implemented |
| CL-036 | routes/evidence.js:120 | `POST /init`: inicia una subida con límites de 100 MB por archivo y 1 GB y 100 subidas pendientes por persona; V8 admite 25 MB por archivo y 100 MB y 30 pendientes por persona (propongo mantener V8: la cuota baja pero cabe cualquier evidencia normal) | improve | ask | apps/api/src/app.ts:84 |  | read |
| CL-037 | routes/evidence.js:215 | `POST /complete`: completa la subida comprobando tamaño y tipo; V8 comprueba el tipo por el contenido, no por el nombre | improve | eng | modules/checklist/src/api.ts:175 |  | implemented |
| CL-038 | routes/evidence.js:283 | `POST /abort`: cancela una subida; V8 quita el archivo pendiente de la persona | improve | eng | modules/checklist/src/api.ts:207 |  | implemented |
| CL-039 | routes/formEditor.js:21 | `readForm`: lee las filas del formulario; V8 lee las filas de la versión vigente de la plantilla | improve | eng | modules/checklist/src/api.ts:70 |  | implemented |
| CL-040 | routes/formEditor.js:22 | `revisionOf`: revisión del formulario para que dos editores no se pisen; V8 guarda cada cambio de filas como versión nueva y nada se pierde | improve | eng | modules/checklist/src/api.ts:121 |  | implemented |
| CL-041 | routes/formEditor.js:25 | `GET /`: lista las filas del formulario | keep | eng | modules/checklist/src/api.ts:70 |  | implemented |
| CL-042 | routes/formEditor.js:32 | `POST /`: guarda el formulario (solo admin) con auditoría; V8 exige "gestionar", crea versión y audita | improve | eng | modules/checklist/src/api.ts:111 |  | implemented |
| CL-043 | routes/history.js:15 | `isInside`: comprobaciones de ruta y borrado de archivos en disco; V8 no usa disco | drop | eng |  |  | dropped |
| CL-044 | routes/history.js:20 | `safeUnlink`: comprobaciones de ruta y borrado de archivos en disco; V8 no usa disco | drop | eng |  |  | dropped |
| CL-045 | routes/history.js:34 | `readHistory`: lee el historial; V8 lo lee de la base con paginación | improve | eng | modules/checklist/src/api.ts:335 |  | implemented |
| CL-046 | routes/history.js:39 | `classifyHistoryRecord`: distingue checklist de inspección IDF; V8 cada módulo tiene su historial y el importador aplica la misma regla | improve | eng | modules/checklist/src/import.ts:57 |  | implemented |
| CL-047 | routes/history.js:82 | `isDateInput`: valida la fecha del filtro; V8 acepta solo AAAA-MM-DD | improve | eng | modules/checklist/src/api.ts:35 |  | implemented |
| CL-048 | routes/history.js:86 | `toLocalDateKey`: día del registro en hora local; V8 guarda el día de la empresa con su zona horaria | improve | eng | modules/checklist/src/api.ts:268 |  | implemented |
| CL-049 | routes/history.js:99 | `historyDateKey`: día del registro en hora local; V8 guarda el día de la empresa con su zona horaria | improve | eng | modules/checklist/src/api.ts:268 |  | implemented |
| CL-050 | routes/history.js:113 | `normalizeHistoryQuery`: normaliza los filtros del historial; V8 recorta y limita la búsqueda y la página | improve | eng | modules/checklist/src/api.ts:323 |  | implemented |
| CL-051 | routes/history.js:126 | `filterHistory`: filtra por tipo y fechas; V8 filtra por fechas, plantilla, texto y "solo con problemas" | improve | eng | modules/checklist/src/api.ts:325 |  | implemented |
| CL-052 | routes/history.js:146 | `GET /`: quién lee el historial: V7 solo el administrador; V8 cualquier rol con permiso de leer el checklist, que se asigna por grupos (propongo mantener V8) | improve | ask | modules/checklist/src/manifest.ts:5 |  | read |
| CL-053 | routes/history.js:157 | `GET /download/: descarga el PDF o el ZIP de un envío de la propia organización | keep | eng | modules/checklist/src/api.ts:354 |  | implemented |
| CL-054 | routes/history.js:171 | `storedFile`: descarga el PDF o el ZIP de un envío de la propia organización | keep | eng | modules/checklist/src/api.ts:354 |  | implemented |
| CL-055 | routes/history.js:180 | `writeHistoryArchive`: archiva en un ZIP y borra las entradas del historial (sigue lo que se decida en CL-058) | improve | eng | modules/checklist/src/api.ts:335 |  | decided |
| CL-056 | routes/history.js:186 | `abort`: archiva en un ZIP y borra las entradas del historial (sigue lo que se decida en CL-058) | improve | eng | modules/checklist/src/api.ts:335 |  | decided |
| CL-057 | routes/history.js:214 | `removeArchivedEntries`: archiva en un ZIP y borra las entradas del historial (sigue lo que se decida en CL-058) | improve | eng | modules/checklist/src/api.ts:335 |  | decided |
| CL-058 | routes/history.js:251 | `DELETE /`: borrar el historial por tipo escribiendo CLEAR, guardando antes una copia ZIP; V8 no tiene botón: el historial solo caduca solo según los meses de retención, sin copia (propongo mantener V8: el historial de un informe no se borra a mano) | drop | ask | modules/checklist/src/tasks.ts:52 |  | read |
| CL-059 | routes/config.js:17 | `GET /public`: configuración pública de la pantalla; pasa al libro de Platform | moved | eng |  |  | decided |
| CL-060 | utils/checklistEvidenceProviders.js:12 | `allowedInputTypes`: tipos de fila permitidos; V8 la fila es manual o de una fuente conocida | improve | eng | modules/checklist/src/model.ts:27 |  | implemented |
| CL-061 | utils/checklistEvidenceProviders.js:16 | `isNetworkWatchInput`: fila de red de LibreNMS; V8 es la fuente "network" del módulo Network Watch | improve | eng | modules/network-watch/src/evidence.ts:50 |  | implemented |
| CL-062 | utils/checklistEvidenceProviders.js:20 | `isPduEnvironmentInput`: fila de energía de LibreNMS; V8 es la fuente "power" del módulo Network Watch | improve | eng | modules/network-watch/src/evidence.ts:66 |  | implemented |
| CL-063 | utils/checklistEvidenceProviders.js:24 | `normalizeChecklistFormSpec`: filas nuevas opcionales por defecto y la fila "Check all switches and firewall are online" sin tipo pasa a red; V8 aún no la convierte al importar: añadir al importador | keep | eng | modules/checklist/src/import.ts:137 |  | decided |
| CL-064 | utils/checklistEvidenceProviders.js:45 | `validateChecklistAnswers`: comprueba respuestas obligatorias y notas contra las filas que tiene el servidor | keep | eng | modules/checklist/src/model.ts:109 |  | implemented |
| CL-065 | utils/checklistEvidenceProviders.js:83 | `describePduSnapshot`: texto de resultado de energía; V8 guarda un resumen y una línea por equipo | improve | eng | modules/network-watch/src/evidence.ts:78 |  | implemented |
| CL-066 | utils/checklistEvidenceProviders.js:84 | `counts`: texto de resultado de energía; V8 guarda un resumen y una línea por equipo | improve | eng | modules/network-watch/src/evidence.ts:78 |  | implemented |
| CL-067 | utils/checklistEvidenceProviders.js:94 | `hasOperatorAnswer`: un checklist sin ninguna respuesta del operador se rechaza; V8 lo rechaza como checklist_empty | improve | eng | modules/checklist/src/model.ts:119 |  | implemented |
| CL-068 | utils/checklistEvidenceProviders.js:95 | `isManual`: un checklist sin ninguna respuesta del operador se rechaza; V8 lo rechaza como checklist_empty | improve | eng | modules/checklist/src/model.ts:119 |  | implemented |
| CL-069 | utils/checklistSubmissionStore.js:8 | `parseJson`: ayudas de lectura del registro en SQLite; V8 usa Drizzle | drop | eng |  |  | dropped |
| CL-070 | utils/checklistSubmissionStore.js:12 | `publicRecord`: ayudas de lectura del registro en SQLite; V8 usa Drizzle | drop | eng |  |  | dropped |
| CL-071 | utils/checklistSubmissionStore.js:25 | `makeConflict`: conflicto si el mismo id llega con otro contenido; V8 devuelve submission_id_used | improve | eng | modules/checklist/src/api.ts:461 |  | implemented |
| CL-072 | utils/checklistSubmissionStore.js:34 | `interruptedResponse`: envío interrumpido tras 15 minutos; V8 guarda el envío entero antes de construir el informe y marca el correo "sending", que nunca se repite solo | improve | eng | modules/checklist/src/job.ts:63 |  | implemented |
| CL-073 | utils/checklistSubmissionStore.js:45 | `isAbandoned`: envío interrumpido tras 15 minutos; V8 guarda el envío entero antes de construir el informe y marca el correo "sending", que nunca se repite solo | improve | eng | modules/checklist/src/job.ts:63 |  | implemented |
| CL-074 | utils/checklistSubmissionStore.js:49 | `createChecklistSubmissionStore`: almacén de envíos en SQLite; V8 usa la tabla de envíos | improve | eng | modules/checklist/src/schema.ts:52 |  | implemented |
| CL-075 | utils/checklistSubmissionStore.js:137 | `claim`: reclama y lee un envío por persona e id; V8 lo busca por id y huella | improve | eng | modules/checklist/src/api.ts:458 |  | implemented |
| CL-076 | utils/checklistSubmissionStore.js:141 | `get`: reclama y lee un envío por persona e id; V8 lo busca por id y huella | improve | eng | modules/checklist/src/api.ts:458 |  | implemented |
| CL-077 | utils/checklistSubmissionStore.js:145 | `complete`: completa guardando historial y respuesta a la vez; V8 inserta el envío, toma los archivos y borra el borrador en una transacción | improve | eng | modules/checklist/src/api.ts:264 |  | implemented |
| CL-078 | utils/checklistSubmissionStore.js:149 | `fail`: marca el envío como fallido; V8 deja informe y correo con estado y error visibles y se pueden reintentar | improve | eng | modules/checklist/src/job.ts:49 |  | implemented |
| CL-079 | utils/evidencePolicy.js:15 | `isAllowedEvidenceName`: tipos de evidencia permitidos: V7 acepta heic, heif, mht y mhtml; V8 no (propongo añadir esos cuatro a la lista de V8, que ya acepta más tipos y comprueba el contenido) | improve | ask | packages/core/src/file-types.ts:7 |  | read |
| CL-080 | utils/evidencePolicy.js:19 | `evidenceTypeMessage`: mensaje de tipo no permitido; V8 devuelve un código y la pantalla lo traduce | improve | eng | modules/checklist/src/web/common.tsx:5 |  | implemented |
| CL-081 | utils/pdfUtil.js:29 | `commonCSS`: estilos HTML del PDF; V8 dibuja el PDF sin HTML | drop | eng |  |  | dropped |
| CL-082 | utils/pdfUtil.js:97 | `pad`: rellena con ceros para el nombre del archivo | drop | eng |  |  | dropped |
| CL-083 | utils/pdfUtil.js:102 | `pad`: rellena con ceros para el nombre del archivo | drop | eng |  |  | dropped |
| CL-084 | utils/pdfUtil.js:123 | `inlineImageAsDataURL`: incrusta el logo como imagen en el PDF (sigue lo que se decida en CL-103) | improve | eng | modules/checklist/src/report.ts:37 |  | decided |
| CL-085 | utils/pdfUtil.js:143 | `isIssueStatus`: problema = crítico, aviso o sin verificar; V8 usa los estados "attention" y "unverified" de la evidencia | improve | eng | modules/network-watch/src/evidence.ts:74 |  | implemented |
| CL-086 | utils/pdfUtil.js:166 | `statusBadge`: etiqueta de estado con color; V8 escribe la palabra del estado en color | improve | eng | modules/checklist/src/report.ts:56 |  | implemented |
| CL-087 | utils/pdfUtil.js:189 | `statusPill`: etiqueta de estado con color; V8 escribe la palabra del estado en color | improve | eng | modules/checklist/src/report.ts:56 |  | implemented |
| CL-088 | utils/pdfUtil.js:198 | `buildKpiRow`: fila de cifras y rejilla de datos de una sección de evidencia (sigue lo que se decida en CL-103) | improve | eng | modules/checklist/src/report.ts:63 |  | decided |
| CL-089 | utils/pdfUtil.js:208 | `buildMetaGrid`: fila de cifras y rejilla de datos de una sección de evidencia (sigue lo que se decida en CL-103) | improve | eng | modules/checklist/src/report.ts:63 |  | decided |
| CL-090 | utils/pdfUtil.js:216 | `buildNoteCallout`: nota del operador resaltada; V8 la imprime bajo la fila | keep | eng | modules/checklist/src/report.ts:59 |  | implemented |
| CL-091 | utils/pdfUtil.js:232 | `classifyChecklistField`: reconoce a qué fuente pertenece una fila por su texto; V8 la fila declara su fuente | improve | eng | modules/checklist/src/model.ts:27 |  | implemented |
| CL-092 | utils/pdfUtil.js:243 | `powerBreakdown`: desglose de avisos, críticos y sin verificar de energía (sigue lo que se decida en CL-103) | improve | eng | modules/checklist/src/report.ts:64 |  | decided |
| CL-093 | utils/pdfUtil.js:247 | `upsBreakdown`: desglose de avisos, críticos y sin verificar de energía (sigue lo que se decida en CL-103) | improve | eng | modules/checklist/src/report.ts:64 |  | decided |
| CL-094 | utils/pdfUtil.js:257 | `checklistStatusDot`: punto de estado y resultado compacto por fila; V8 escribe la palabra de estado y el resumen de la fuente | improve | eng | modules/checklist/src/report.ts:51 |  | implemented |
| CL-095 | utils/pdfUtil.js:261 | `buildChecklistStatusCell`: punto de estado y resultado compacto por fila; V8 escribe la palabra de estado y el resumen de la fuente | improve | eng | modules/checklist/src/report.ts:51 |  | implemented |
| CL-096 | utils/pdfUtil.js:273 | `buildChecklistResultCell`: punto de estado y resultado compacto por fila; V8 escribe la palabra de estado y el resumen de la fuente | improve | eng | modules/checklist/src/report.ts:51 |  | implemented |
| CL-097 | utils/pdfUtil.js:316 | `buildLibrenmsSection`: sección del informe de energía y de red con tablas de equipos (sigue lo que se decida en CL-103) | improve | eng | modules/checklist/src/report.ts:60 |  | decided |
| CL-098 | utils/pdfUtil.js:339 | `buildPduRow`: sección del informe de energía y de red con tablas de equipos (sigue lo que se decida en CL-103) | improve | eng | modules/checklist/src/report.ts:60 |  | decided |
| CL-099 | utils/pdfUtil.js:364 | `buildPduTable`: sección del informe de energía y de red con tablas de equipos (sigue lo que se decida en CL-103) | improve | eng | modules/checklist/src/report.ts:60 |  | decided |
| CL-100 | utils/pdfUtil.js:381 | `buildUpsRow`: sección del informe de energía y de red con tablas de equipos (sigue lo que se decida en CL-103) | improve | eng | modules/checklist/src/report.ts:60 |  | decided |
| CL-101 | utils/pdfUtil.js:405 | `buildUpsTable`: sección del informe de energía y de red con tablas de equipos (sigue lo que se decida en CL-103) | improve | eng | modules/checklist/src/report.ts:60 |  | decided |
| CL-102 | utils/pdfUtil.js:500 | `buildNetworkWatchSection`: sección del informe de energía y de red con tablas de equipos (sigue lo que se decida en CL-103) | improve | eng | modules/checklist/src/report.ts:60 |  | decided |
| CL-103 | utils/pdfUtil.js:608 | `buildHTML`: aspecto del informe PDF: V7 es horizontal con logo, cifras por fuente (evaluados, en línea, caídos, sin datos) y tablas de solo los equipos con problema; V8 es vertical con título, quién lo envió y por fuente un resumen y una línea por cada equipo, sin logo (propongo construir en V8 el logo de la empresa, las cifras por fuente y listar solo los equipos con problema más el total correcto) | improve | ask | modules/checklist/src/report.ts:27 |  | read |
| CL-104 | utils/pdfUtil.js:889 | `openPage`: abre Chromium para renderizar el PDF; V8 usa pdfkit y no necesita navegador | drop | eng |  |  | dropped |
| CL-105 | utils/pdfUtil.js:913 | `openReportPage`: abre Chromium para renderizar el PDF; V8 usa pdfkit y no necesita navegador | drop | eng |  |  | dropped |
| CL-106 | utils/pdfUtil.js:927 | `renderPdf`: genera el PDF; V8 lo dibuja en memoria con paginación "Página X de Y" | improve | eng | modules/checklist/src/report.ts:27 |  | implemented |
| CL-107 | utils/pdfUtil.js:937 | `createPDF`: crea el PDF con pie de página y el identificador del informe; V8 numera las páginas pero aún no imprime el id del envío: añadirlo al pie | keep | eng | modules/checklist/src/report.ts:82 |  | decided |
| CL-108 | utils/pdfUtil.js:974 | `createIDFPDFChecklistStyle`: informe PDF de inspección IDF; pasa al libro de Inspecciones | moved | eng |  |  | decided |
| CL-109 | utils/pdfUtil.js:977 | `esc`: escapa HTML y rellena con ceros; V8 no genera HTML y el texto va tal cual al PDF | drop | eng |  |  | dropped |
| CL-110 | utils/pdfUtil.js:979 | `pad`: escapa HTML y rellena con ceros; V8 no genera HTML y el texto va tal cual al PDF | drop | eng |  |  | dropped |
| CL-111 | utils/validators.js:9 | `sanitizeString`: quita marcas y limita el texto; V8 valida con Zod y guarda lo escrito tal cual (el PDF no interpreta HTML) | improve | eng | modules/checklist/src/model.ts:64 |  | implemented |
| CL-112 | utils/validators.js:14 | `plainText`: quita marcas y limita el texto; V8 valida con Zod y guarda lo escrito tal cual (el PDF no interpreta HTML) | improve | eng | modules/checklist/src/model.ts:64 |  | implemented |
| CL-113 | utils/validators.js:21 | `handleValidation`: responde errores de validación; V8 devuelve el código y los campos | improve | eng | modules/checklist/src/web/common.tsx:9 |  | implemented |
| CL-114 | test/checklist-idempotency.test.js:17 | `fixtureStore`: ayudas de las pruebas de V7; V8 tiene sus propias ayudas en sus pruebas | drop | eng |  |  | dropped |
| CL-115 | test/pdf-injection.test.js:12 | `listener`: ayudas de las pruebas de V7; V8 tiene sus propias ayudas en sus pruebas | drop | eng |  |  | dropped |
| CL-116 | test/pdf-injection.test.js:20 | `outputFile`: ayudas de las pruebas de V7; V8 tiene sus propias ayudas en sus pruebas | drop | eng |  |  | dropped |
| CL-117 | test/pdfUtil.test.js:18 | `pduRow`: ayudas de las pruebas de V7; V8 tiene sus propias ayudas en sus pruebas | drop | eng |  |  | dropped |
| CL-118 | test/pdfUtil.test.js:31 | `upsRow`: ayudas de las pruebas de V7; V8 tiene sus propias ayudas en sus pruebas | drop | eng |  |  | dropped |
| CL-119 | test/pdfUtil.test.js:44 | `pduSnapshot`: ayudas de las pruebas de V7; V8 tiene sus propias ayudas en sus pruebas | drop | eng |  |  | dropped |
| CL-120 | test/pdfUtil.test.js:63 | `networkWatchSnapshot`: ayudas de las pruebas de V7; V8 tiene sus propias ayudas en sus pruebas | drop | eng |  |  | dropped |
| CL-121 | test/pdfUtil.test.js:80 | `countPdfPages`: ayudas de las pruebas de V7; V8 tiene sus propias ayudas en sus pruebas | drop | eng |  |  | dropped |
| CL-122 | test/pdfUtil.test.js:101 | `buildRepresentativeArgs`: ayudas de las pruebas de V7; V8 tiene sus propias ayudas en sus pruebas | drop | eng |  |  | dropped |
| CL-123 | test/v7-lot10.test.js:17 | `read`: ayudas de las pruebas de V7; V8 tiene sus propias ayudas en sus pruebas | drop | eng |  |  | dropped |
| CL-124 | test/v7-lot10.test.js:50 | `serve`: ayudas de las pruebas de V7; V8 tiene sus propias ayudas en sus pruebas | drop | eng |  |  | dropped |
| CL-125 | test/v7-lot10.test.js:58 | `call`: ayudas de las pruebas de V7; V8 tiene sus propias ayudas en sus pruebas | drop | eng |  |  | dropped |
| CL-126 | test/v7-lot10.test.js:70 | `keepFiles`: ayudas de las pruebas de V7; V8 tiene sus propias ayudas en sus pruebas | drop | eng |  |  | dropped |
| CL-127 | test/v7-lot10.test.js:78 | `checklist`: ayudas de las pruebas de V7; V8 tiene sus propias ayudas en sus pruebas | drop | eng |  |  | dropped |
| CL-128 | test/v7-lot10.test.js:99 | `fakeLibreNms`: ayudas de las pruebas de V7; V8 tiene sus propias ayudas en sus pruebas | drop | eng |  |  | dropped |
| CL-129 | test/v7-lot10.test.js:112 | `powerRoutes`: ayudas de las pruebas de V7; V8 tiene sus propias ayudas en sus pruebas | drop | eng |  |  | dropped |
| CL-130 | test/v7-lot10.test.js:152 | `chunk`: ayudas de las pruebas de V7; V8 tiene sus propias ayudas en sus pruebas | drop | eng |  |  | dropped |
| CL-131 | test/v7-lot10.test.js:345 | `color`: ayudas de las pruebas de V7; V8 tiene sus propias ayudas en sus pruebas | drop | eng |  |  | dropped |
| CL-132 | test/v7-lot10.test.js:346 | `rgb`: ayudas de las pruebas de V7; V8 tiene sus propias ayudas en sus pruebas | drop | eng |  |  | dropped |
| CL-133 | test/v7-lot10.test.js:347 | `luminance`: ayudas de las pruebas de V7; V8 tiene sus propias ayudas en sus pruebas | drop | eng |  |  | dropped |
| CL-134 | test/v7-lot10.test.js:375 | `idfApp`: ayudas de las pruebas de V7; V8 tiene sus propias ayudas en sus pruebas | drop | eng |  |  | dropped |
| CL-135 | test/v7-lot10.test.js:426 | `control`: ayudas de las pruebas de V7; V8 tiene sus propias ayudas en sus pruebas | drop | eng |  |  | dropped |
| CL-136 | public/app.js:2137 | `checklistTabIcon`: barra de pestañas del módulo; V8: Ejecutar, Historial, Cumplimiento, Plantillas y Ajustes según permiso | improve | eng | modules/checklist/src/web/common.tsx:33 |  | implemented |
| CL-137 | public/app.js:2140 | `renderChecklist`: barra de pestañas del módulo; V8: Ejecutar, Historial, Cumplimiento, Plantillas y Ajustes según permiso | improve | eng | modules/checklist/src/web/common.tsx:33 |  | implemented |
| CL-138 | public/app.js:2175 | `setView`: barra de pestañas del módulo; V8: Ejecutar, Historial, Cumplimiento, Plantillas y Ajustes según permiso | improve | eng | modules/checklist/src/web/common.tsx:33 |  | implemented |
| CL-139 | public/app.js:2202 | `formRowTemplate`: editor de filas del formulario: etiqueta, minutos, enlace, fuente, obligatoria, subir, bajar y borrar; V8 lo trae por plantilla y versión, sin editor JSON ni total de minutos | improve | eng | modules/checklist/src/web/templates.tsx:81 |  | implemented |
| CL-140 | public/app.js:2232 | `renderFormEditor`: editor de filas del formulario: etiqueta, minutos, enlace, fuente, obligatoria, subir, bajar y borrar; V8 lo trae por plantilla y versión, sin editor JSON ni total de minutos | improve | eng | modules/checklist/src/web/templates.tsx:81 |  | implemented |
| CL-141 | public/app.js:2283 | `updateTotals`: editor de filas del formulario: etiqueta, minutos, enlace, fuente, obligatoria, subir, bajar y borrar; V8 lo trae por plantilla y versión, sin editor JSON ni total de minutos | improve | eng | modules/checklist/src/web/templates.tsx:81 |  | implemented |
| CL-142 | public/app.js:2295 | `wireInputsForRow`: editor de filas del formulario: etiqueta, minutos, enlace, fuente, obligatoria, subir, bajar y borrar; V8 lo trae por plantilla y versión, sin editor JSON ni total de minutos | improve | eng | modules/checklist/src/web/templates.tsx:81 |  | implemented |
| CL-143 | public/app.js:2307 | `renderRows`: editor de filas del formulario: etiqueta, minutos, enlace, fuente, obligatoria, subir, bajar y borrar; V8 lo trae por plantilla y versión, sin editor JSON ni total de minutos | improve | eng | modules/checklist/src/web/templates.tsx:81 |  | implemented |
| CL-144 | public/app.js:2328 | `loadForm`: carga el formulario; V8 carga plantillas con sus filas | improve | eng | modules/checklist/src/web/run.tsx:219 |  | implemented |
| CL-145 | public/app.js:2365 | `renderFillForm`: pantalla para ejecutar el checklist; V8 lo hace por plantilla con contador de respondidas y minutos estimados | improve | eng | modules/checklist/src/web/run.tsx:70 |  | implemented |
| CL-146 | public/app.js:2370 | `__escHtml`: escapa HTML y atributos a mano; React lo escapa | drop | eng |  |  | dropped |
| CL-147 | public/app.js:2378 | `__escAttr`: escapa HTML y atributos a mano; React lo escapa | drop | eng |  |  | dropped |
| CL-148 | public/app.js:2379 | `__normUrl`: acepta enlaces http, https, mailto, tel o relativos; V8 solo http y https sin credenciales | improve | eng | modules/checklist/src/model.ts:10 |  | implemented |
| CL-149 | public/app.js:2472 | `rowLabel`: clave de la fila aunque se repita la etiqueta; V8 usa el id de la fila | improve | eng | modules/checklist/src/model.ts:65 |  | implemented |
| CL-150 | public/app.js:2474 | `rowKey`: clave de la fila aunque se repita la etiqueta; V8 usa el id de la fila | improve | eng | modules/checklist/src/model.ts:65 |  | implemented |
| CL-151 | public/app.js:2480 | `readDraft`: borrador en el navegador durante 24 horas; V8 lo guarda en el servidor por persona y plantilla durante 30 días, con sus archivos | improve | eng | modules/checklist/src/api.ts:137 |  | implemented |
| CL-152 | public/app.js:2486 | `clearDraft`: borrador en el navegador durante 24 horas; V8 lo guarda en el servidor por persona y plantilla durante 30 días, con sus archivos | improve | eng | modules/checklist/src/api.ts:137 |  | implemented |
| CL-153 | public/app.js:2487 | `rowNote`: borrador en el navegador durante 24 horas; V8 lo guarda en el servidor por persona y plantilla durante 30 días, con sus archivos | improve | eng | modules/checklist/src/api.ts:137 |  | implemented |
| CL-154 | public/app.js:2493 | `saveDraft`: borrador en el navegador durante 24 horas; V8 lo guarda en el servidor por persona y plantilla durante 30 días, con sus archivos | improve | eng | modules/checklist/src/api.ts:137 |  | implemented |
| CL-155 | public/app.js:2511 | `restoredNotes`: borrador en el navegador durante 24 horas; V8 lo guarda en el servidor por persona y plantilla durante 30 días, con sus archivos | improve | eng | modules/checklist/src/api.ts:137 |  | implemented |
| CL-156 | public/app.js:2538 | `pduFmtDate`: formato y tablas de la vista de energía en el formulario (sigue lo que se decida en CL-165) | improve | eng | modules/checklist/src/web/run.tsx:55 |  | decided |
| CL-157 | public/app.js:2543 | `pduStatusClass`: formato y tablas de la vista de energía en el formulario (sigue lo que se decida en CL-165) | improve | eng | modules/checklist/src/web/run.tsx:55 |  | decided |
| CL-158 | public/app.js:2548 | `pduRowClass`: formato y tablas de la vista de energía en el formulario (sigue lo que se decida en CL-165) | improve | eng | modules/checklist/src/web/run.tsx:55 |  | decided |
| CL-159 | public/app.js:2556 | `_pduRow`: formato y tablas de la vista de energía en el formulario (sigue lo que se decida en CL-165) | improve | eng | modules/checklist/src/web/run.tsx:55 |  | decided |
| CL-160 | public/app.js:2590 | `_upsRow`: formato y tablas de la vista de energía en el formulario (sigue lo que se decida en CL-165) | improve | eng | modules/checklist/src/web/run.tsx:55 |  | decided |
| CL-161 | public/app.js:2621 | `_pduTable`: formato y tablas de la vista de energía en el formulario (sigue lo que se decida en CL-165) | improve | eng | modules/checklist/src/web/run.tsx:55 |  | decided |
| CL-162 | public/app.js:2637 | `_upsTable`: formato y tablas de la vista de energía en el formulario (sigue lo que se decida en CL-165) | improve | eng | modules/checklist/src/web/run.tsx:55 |  | decided |
| CL-163 | public/app.js:2652 | `_pill`: formato y tablas de la vista de energía en el formulario (sigue lo que se decida en CL-165) | improve | eng | modules/checklist/src/web/run.tsx:55 |  | decided |
| CL-164 | public/app.js:2657 | `operatorNoteLabel`: formato y tablas de la vista de energía en el formulario (sigue lo que se decida en CL-165) | improve | eng | modules/checklist/src/web/run.tsx:55 |  | decided |
| CL-165 | public/app.js:2663 | `pduRenderData`: vista previa de la lectura de red y de energía dentro del formulario (estado, cifras, pestañas de problemas, botón Actualizar y alcance); V8 solo dice "se rellena sola al enviar" y la persona no ve qué se va a enviar (propongo construir una tarjeta por fuente con el estado y las líneas de la última comprobación y un botón Actualizar) | improve | ask | modules/checklist/src/web/run.tsx:55 |  | read |
| CL-166 | public/app.js:2787 | `initPduWidget`: carga y refresca la lectura de energía (sigue lo que se decida en CL-165) | improve | eng | modules/checklist/src/web/run.tsx:55 |  | decided |
| CL-167 | public/app.js:2792 | `loadPduData`: carga y refresca la lectura de energía (sigue lo que se decida en CL-165) | improve | eng | modules/checklist/src/web/run.tsx:55 |  | decided |
| CL-168 | public/app.js:2811 | `wireControls`: carga y refresca la lectura de energía (sigue lo que se decida en CL-165) | improve | eng | modules/checklist/src/web/run.tsx:55 |  | decided |
| CL-169 | public/app.js:2856 | `nwStatusText`: texto, tarjeta y carga de la evaluación de red con su alcance (sigue lo que se decida en CL-165) | improve | eng | modules/checklist/src/web/run.tsx:55 |  | decided |
| CL-170 | public/app.js:2864 | `renderNetworkWatchData`: texto, tarjeta y carga de la evaluación de red con su alcance (sigue lo que se decida en CL-165) | improve | eng | modules/checklist/src/web/run.tsx:55 |  | decided |
| CL-171 | public/app.js:2889 | `initNetworkWatchWidget`: texto, tarjeta y carga de la evaluación de red con su alcance (sigue lo que se decida en CL-165) | improve | eng | modules/checklist/src/web/run.tsx:55 |  | decided |
| CL-172 | public/app.js:2893 | `saveCurrentNote`: texto, tarjeta y carga de la evaluación de red con su alcance (sigue lo que se decida en CL-165) | improve | eng | modules/checklist/src/web/run.tsx:55 |  | decided |
| CL-173 | public/app.js:2898 | `loadNetworkWatchData`: texto, tarjeta y carga de la evaluación de red con su alcance (sigue lo que se decida en CL-165) | improve | eng | modules/checklist/src/web/run.tsx:55 |  | decided |
| CL-174 | public/app.js:2961 | `createSubmissionId`: id del envío; V8 es un UUID guardado en la sesión hasta que el envío termina | improve | eng | modules/checklist/src/web/run.tsx:15 |  | implemented |
| CL-175 | public/app.js:2969 | `readPendingSubmission`: guarda el envío pendiente en la sesión; V8 guarda el mismo id por plantilla | improve | eng | modules/checklist/src/web/run.tsx:15 |  | implemented |
| CL-176 | public/app.js:2976 | `savePendingSubmission`: guarda el envío pendiente en la sesión; V8 guarda el mismo id por plantilla | improve | eng | modules/checklist/src/web/run.tsx:15 |  | implemented |
| CL-177 | public/app.js:2980 | `clearPendingSubmission`: guarda el envío pendiente en la sesión; V8 guarda el mismo id por plantilla | improve | eng | modules/checklist/src/web/run.tsx:15 |  | implemented |
| CL-178 | public/app.js:2987 | `mayHaveBeenEmailed`: fallos tras los que el correo pudo salir; V8 distingue el correo "sending" y "sent" | improve | eng | modules/checklist/src/api.ts:302 |  | implemented |
| CL-179 | public/app.js:2992 | `lookUpSubmission`: consulta y recupera un envío dudoso; V8 reenviar con el mismo id devuelve el guardado y un correo dudoso solo se repite si la persona confirma | improve | eng | modules/checklist/src/web/detail.tsx:58 |  | implemented |
| CL-180 | public/app.js:3007 | `showRecovery`: consulta y recupera un envío dudoso; V8 reenviar con el mismo id devuelve el guardado y un correo dudoso solo se repite si la persona confirma | improve | eng | modules/checklist/src/web/detail.tsx:58 |  | implemented |
| CL-181 | public/app.js:3011 | `recoveredText`: consulta y recupera un envío dudoso; V8 reenviar con el mismo id devuelve el guardado y un correo dudoso solo se repite si la persona confirma | improve | eng | modules/checklist/src/web/detail.tsx:58 |  | implemented |
| CL-182 | public/app.js:3016 | `recoverPendingSubmission`: consulta y recupera un envío dudoso; V8 reenviar con el mismo id devuelve el guardado y un correo dudoso solo se repite si la persona confirma | improve | eng | modules/checklist/src/web/detail.tsx:58 |  | implemented |
| CL-183 | public/app.js:3043 | `resumeSubmission`: consulta y recupera un envío dudoso; V8 reenviar con el mismo id devuelve el guardado y un correo dudoso solo se repite si la persona confirma | improve | eng | modules/checklist/src/web/detail.tsx:58 |  | implemented |
| CL-184 | public/app.js:3068 | `bytesHuman`: tamaño legible; V8 lo muestra en KB | improve | eng | modules/checklist/src/web/run.tsx:193 |  | implemented |
| CL-185 | public/app.js:3076 | `escapeHtml`: escapa HTML y clave de archivo duplicado; React escapa y V8 deja elegir el mismo archivo | drop | eng |  |  | dropped |
| CL-186 | public/app.js:3085 | `fileKey`: escapa HTML y clave de archivo duplicado; React escapa y V8 deja elegir el mismo archivo | drop | eng |  |  | dropped |
| CL-187 | public/app.js:3087 | `renderEvidenceList`: lista de evidencias elegidas y alta; V8 sube cada archivo al elegirlo y lo muestra con Quitar | improve | eng | modules/checklist/src/web/run.tsx:189 |  | implemented |
| CL-188 | public/app.js:3117 | `addFiles`: lista de evidencias elegidas y alta; V8 sube cada archivo al elegirlo y lo muestra con Quitar | improve | eng | modules/checklist/src/web/run.tsx:189 |  | implemented |
| CL-189 | public/app.js:3138 | `uploadEvidenceChunked`: sube cada archivo por trozos con barra de avance; V8 sube cada archivo entero con el texto "Subiendo…" | improve | eng | modules/checklist/src/web/run.tsx:145 |  | implemented |
| CL-190 | public/app.js:3191 | `uploadAllEvidence`: sube cada archivo por trozos con barra de avance; V8 sube cada archivo entero con el texto "Subiendo…" | improve | eng | modules/checklist/src/web/run.tsx:145 |  | implemented |
| CL-191 | public/app.js:3387 | `renderHistory`: pantalla del historial; V8 la tiene con filtros en la dirección para poder compartir la búsqueda | improve | eng | modules/checklist/src/web/history.tsx:10 |  | implemented |
| CL-192 | public/app.js:3435 | `hasActiveFilters`: hay filtros activos; V8 lo calcula de la dirección | improve | eng | modules/checklist/src/web/history.tsx:29 |  | implemented |
| CL-193 | public/app.js:3439 | `historyTypeKey`: tipo de historial; V8 solo muestra checklists y las inspecciones tienen el suyo | improve | eng | modules/checklist/src/import.ts:57 |  | implemented |
| CL-194 | public/app.js:3455 | `historyTypeLabel`: tipo de historial; V8 solo muestra checklists y las inspecciones tienen el suyo | improve | eng | modules/checklist/src/import.ts:57 |  | implemented |
| CL-195 | public/app.js:3462 | `historyFilterQuery`: consulta con filtros; V8 la arma desde la dirección | improve | eng | modules/checklist/src/web/history.tsx:21 |  | implemented |
| CL-196 | public/app.js:3473 | `renderItems`: filas del historial con fecha, responsable, resumen y PDF/ZIP; V8 muestra plantilla, resultado, fuentes con atención, estado del informe y del correo y abre el detalle | improve | eng | modules/checklist/src/web/history.tsx:56 |  | implemented |
| CL-197 | public/app.js:3500 | `updateInfo`: paginación; V8 siempre pagina en el servidor de 25 en 25 (sin elegir tamaño) | improve | eng | modules/checklist/src/web/history.tsx:71 |  | implemented |
| CL-198 | public/app.js:3506 | `slicePage`: paginación; V8 siempre pagina en el servidor de 25 en 25 (sin elegir tamaño) | improve | eng | modules/checklist/src/web/history.tsx:71 |  | implemented |
| CL-199 | public/app.js:3511 | `tryServerPage`: paginación; V8 siempre pagina en el servidor de 25 en 25 (sin elegir tamaño) | improve | eng | modules/checklist/src/web/history.tsx:71 |  | implemented |
| CL-200 | public/app.js:3523 | `load`: paginación; V8 siempre pagina en el servidor de 25 en 25 (sin elegir tamaño) | improve | eng | modules/checklist/src/web/history.tsx:71 |  | implemented |
| CL-201 | public/app.js:3557 | `showPage`: paginación; V8 siempre pagina en el servidor de 25 en 25 (sin elegir tamaño) | improve | eng | modules/checklist/src/web/history.tsx:71 |  | implemented |
| CL-202 | public/app.js:1714 | Zona de peligro del admin: zona de peligro del administrador para vaciar el historial por tipo (sigue lo que se decida en CL-058) | improve | eng | modules/checklist/src/web/history.tsx:10 |  | decided |
| CL-203 | public/app.js:3214 | envío del checklist: envío: cada fila se contesta con texto libre; V8 usa tres botones (OK, Falló, No aplica) con una nota que es obligatoria si falla, y avisa de filas sin responder antes de enviar (propongo mantener V8; lo importado de V7 queda como texto en la nota) | improve | ask | modules/checklist/src/web/run.tsx:165 |  | read |
| CL-204 | public/app.js:3693 | capa de ocupado "Guardando checklist" durante el envío: capa de ocupado "Guardando checklist"; V8 desactiva el botón y dice "Enviando…" | improve | eng | modules/checklist/src/web/run.tsx:209 |  | implemented |
| CL-205 | routes/submission.js:358 | `firmante y sujeto`: el firmante y el sujeto salen de la sesión y la configuración, no del navegador (C5); V8 toma el nombre de la cuenta | improve | eng | modules/checklist/src/api.ts:262 |  | implemented |
| CL-206 | routes/submission.js:358 | `evidencia anunciada ausente`: no se envía si falta un archivo anunciado (C9); V8 responde evidence_missing | improve | eng | modules/checklist/src/api.ts:254 |  | implemented |
| CL-207 | routes/submission.js:358 | `formulario cambiado`: un formulario distinto al vigente se rechaza con 409; V8 responde template_changed y recarga la plantilla | improve | eng | modules/checklist/src/api.ts:244 |  | implemented |
| CL-208 | routes/submission.js:358 | `obligatorias sin responder`: 400 con la fila; V8 responde row_unanswered con el id de la fila y la pantalla la enseña | improve | eng | modules/checklist/src/model.ts:112 |  | implemented |
| CL-209 | routes/submission.js:358 | `la lectura se toma en el servidor`: la evidencia de red y de energía se lee al enviar y no vale la copia del navegador (C17); V8 la captura en el servidor | keep | eng | modules/checklist/src/api.ts:256 |  | implemented |
| CL-210 | routes/submission.js:358 | `fuente caída`: si LibreNMS falla la fuente queda como no verificada, nunca se omite; V8 igual | keep | eng | modules/checklist/src/api.ts:473 |  | implemented |
| CL-211 | routes/submission.js:358 | `copia de las 24 horas de ping`: respaldo si no hay evaluación de red; V8 no la usa (decidido en Network Watch) | drop | eng |  |  | dropped |
| CL-212 | routes/submission.js:358 | `asunto del correo`: nombre del proyecto y "Checklist Report" con la fecha; V8 usa el prefijo de ajustes y la fecha local | improve | eng | modules/checklist/src/job.ts:88 |  | implemented |
| CL-213 | routes/submission.js:358 | `correo solo con SMTP y destinatarios`: si falta alguno se guarda sin correo y se dice; V8 lo marca not_configured | keep | eng | modules/checklist/src/job.ts:58 |  | implemented |
| CL-214 | routes/submission.js:358 | `presupuesto de adjuntos`: PDF y ZIP dentro de un tope; si no caben V7 da error y V8 deja el ZIP fuera y lo dice | improve | eng | modules/checklist/src/job.ts:69 |  | implemented |
| CL-215 | routes/submission.js:358 | `correo enviado pero no guardado`: SUBMISSION_SENT_NOT_SAVED nunca invita a mandar otro; V8 guarda antes de enviar y un correo "sending" no se repite solo | improve | eng | modules/checklist/src/job.ts:63 |  | implemented |
| CL-216 | routes/submission.js:358 | `fallo antes de enviar`: limpia lo generado y deja las evidencias subidas para reintentar; V8 deja el informe y el correo reintentables | improve | eng | modules/checklist/src/job.ts:49 |  | implemented |
| CL-217 | routes/submission.js:358 | `evidencia temporal`: se borra tras el éxito; V8 la liga al envío en la misma transacción | improve | eng | modules/checklist/src/api.ts:273 |  | implemented |
| CL-218 | routes/submission.js:358 | `respuesta del envío`: success, id, PDF, ZIP y estado del correo; V8 responde el id y la pantalla abre el detalle | improve | eng | modules/checklist/src/api.ts:289 |  | implemented |
| CL-219 | routes/submission.js:358 | `registro del historial`: guarda resumen, PDF, ZIP, instantánea de red y energía (máximo 25 hallazgos); V8 guarda la evidencia entera y no se edita después | improve | eng | modules/checklist/src/schema.ts:68 |  | implemented |
| CL-220 | routes/history.js:146 | `historial sin tope`: V7 conservaba todas las entradas (C13); V8 pagina y caduca por retención | improve | eng | modules/checklist/src/api.ts:335 |  | implemented |
| CL-221 | routes/formEditor.js:32 | `fila guardada como manual sigue manual` (C14); V8 la fila lleva su tipo explícito | improve | eng | modules/checklist/src/model.ts:27 |  | implemented |
| CL-222 | routes/submission.js:358 | `nombres y respuestas tal cual` (C15): se guardan como se escriben; V8 igual | keep | eng | modules/checklist/src/api.ts:235 |  | implemented |
| CL-223 | routes/submission.js:358 | `captura con nota del operador` (viene de NW-038): V8 guarda la nota dentro de la respuesta y la evidencia en el envío | improve | eng | modules/checklist/src/api.ts:466 |  | implemented |
| CL-224 | routes/submission.js:358 | `limpia la nota del operador` (viene de NW-052): V7 500 caracteres en una línea; V8 admite 1000 con saltos de línea | improve | eng | modules/checklist/src/model.ts:64 |  | implemented |
| CL-225 | routes/submission.js:358 | `añade la nota al resultado` (viene de NW-055): V8 imprime la nota bajo la fila en el informe | improve | eng | modules/checklist/src/report.ts:59 |  | implemented |
| CL-226 | routes/submission.js:358 | `captura inmutable` (viene de NW-060): V8 guarda la evidencia en el envío y no se edita | improve | eng | modules/checklist/src/schema.ts:67 |  | implemented |
