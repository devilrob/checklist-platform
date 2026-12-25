# Function ledger: PP

Process: docs/process/PORTING.md. Verify with `node tools/ledger.mjs check <this file>`.

## Files

| File | Lines | Read ranges | State |
|---|---|---|---|
| printer-hp-pin-code/backend/db.js | 534 | 1-534 | read |
| printer-hp-pin-code/backend/module.js | 105 | 1-105 | read |
| printer-hp-pin-code/backend/routes/index.js | 399 | 1-399 | read |
| printer-hp-pin-code/backend/utils/configBridge.js | 71 | 1-71 | read |
| printer-hp-pin-code/backend/utils/importer.js | 241 | 1-241 | read |
| printer-hp-pin-code/backend/utils/mailBridge.js | 132 | 1-132 | read |
| printer-hp-pin-code/backend/utils/notificationService.js | 141 | 1-141 | read |
| printer-hp-pin-code/backend/utils/service.js | 277 | 1-277 | read |
| public/printer-hp-pin-code/css/printer-hp-pin-code.css | 1223 | 1-1223 | read |
| public/printer-hp-pin-code/dashboard.html | 360 | 1-360 | read |
| public/printer-hp-pin-code/js/printer-hp-pin-code.js | 977 | 1-977 | read |
| test/printer-hp-pin-code.test.js | 321 | 1-321 | read |
| test/v7-lot11-printer.test.js | 312 | 1-312 | read |

## Functions

| ID | V7 (file:line) | What it does | Decision | Approved | V8 | Test | Status |
|---|---|---|---|---|---|---|---|
| PP-001 | printer-hp-pin-code/backend/db.js:15 | `normalizeRunInfo`: envoltorio de better-sqlite3 (transacciones, comprobación de columnas y tablas); V8 usa PostgreSQL con Drizzle | drop | eng |  |  | dropped |
| PP-002 | printer-hp-pin-code/backend/db.js:22 | `run`: envoltorio de better-sqlite3 (transacciones, comprobación de columnas y tablas); V8 usa PostgreSQL con Drizzle | drop | eng |  |  | dropped |
| PP-003 | printer-hp-pin-code/backend/db.js:26 | `get`: envoltorio de better-sqlite3 (transacciones, comprobación de columnas y tablas); V8 usa PostgreSQL con Drizzle | drop | eng |  |  | dropped |
| PP-004 | printer-hp-pin-code/backend/db.js:30 | `all`: envoltorio de better-sqlite3 (transacciones, comprobación de columnas y tablas); V8 usa PostgreSQL con Drizzle | drop | eng |  |  | dropped |
| PP-005 | printer-hp-pin-code/backend/db.js:34 | `exec`: envoltorio de better-sqlite3 (transacciones, comprobación de columnas y tablas); V8 usa PostgreSQL con Drizzle | drop | eng |  |  | dropped |
| PP-006 | printer-hp-pin-code/backend/db.js:38 | `transaction`: envoltorio de better-sqlite3 (transacciones, comprobación de columnas y tablas); V8 usa PostgreSQL con Drizzle | drop | eng |  |  | dropped |
| PP-007 | printer-hp-pin-code/backend/db.js:50 | `columnExists`: envoltorio de better-sqlite3 (transacciones, comprobación de columnas y tablas); V8 usa PostgreSQL con Drizzle | drop | eng |  |  | dropped |
| PP-008 | printer-hp-pin-code/backend/db.js:55 | `tableExists`: envoltorio de better-sqlite3 (transacciones, comprobación de columnas y tablas); V8 usa PostgreSQL con Drizzle | drop | eng |  |  | dropped |
| PP-009 | printer-hp-pin-code/backend/db.js:61 | `init`: crea las tablas, migra datos viejos de una tabla users y siembra ajustes y plantilla; V8 tiene migraciones y el importador de V7 | improve | eng | modules/printer-pins/src/schema.ts:18 |  | implemented |
| PP-010 | printer-hp-pin-code/backend/db.js:186 | `getSettings`: lee los ajustes del módulo; V8 los guarda por organización | keep | eng | modules/printer-pins/src/store.ts:21 |  | implemented |
| PP-011 | printer-hp-pin-code/backend/db.js:191 | `saveSettings`: guarda dominio, conjunto de permisos y longitud de PIN (V7 acota a 4-8; V8 rechaza fuera de rango) | improve | eng | modules/printer-pins/src/api.ts:681 |  | implemented |
| PP-012 | printer-hp-pin-code/backend/db.js:206 | `getTemplates`: lee asunto y cuerpo de la plantilla | keep | eng | modules/printer-pins/src/store.ts:22 |  | implemented |
| PP-013 | printer-hp-pin-code/backend/db.js:211 | `saveTemplates`: guarda la plantilla; V8 distingue borrador y publicada | improve | eng | modules/printer-pins/src/api.ts:695 |  | implemented |
| PP-014 | printer-hp-pin-code/backend/db.js:219 | `listUsers`: lista con filtros de dominio, estado y búsqueda; V8 pagina en el servidor y no busca por PIN | improve | eng | modules/printer-pins/src/api.ts:97 |  | implemented |
| PP-015 | printer-hp-pin-code/backend/db.js:244 | `getUserById`: lee una persona por id | keep | eng | modules/printer-pins/src/api.ts:115 |  | implemented |
| PP-016 | printer-hp-pin-code/backend/db.js:249 | `getUserByEmail`: busca por correo; V8 lo garantiza con un índice único por organización | improve | eng | modules/printer-pins/src/schema.ts:47 |  | implemented |
| PP-017 | printer-hp-pin-code/backend/db.js:254 | `getUserByDomainAndUsername`: busca por dominio y usuario; índice único por organización | improve | eng | modules/printer-pins/src/schema.ts:48 |  | implemented |
| PP-018 | printer-hp-pin-code/backend/db.js:259 | `getUserByPin`: busca por PIN; V8 compara el hash con clave de la organización, no el PIN en claro | improve | eng | modules/printer-pins/src/schema.ts:49 |  | implemented |
| PP-019 | printer-hp-pin-code/backend/db.js:264 | `getUsedPinSet`: conjunto de PIN en uso para no repetir; V8 compara hashes | improve | eng | modules/printer-pins/src/store.ts:40 |  | implemented |
| PP-020 | printer-hp-pin-code/backend/db.js:270 | `listUsernamesByDomain`: usuarios ya usados en un dominio para generar el siguiente libre | keep | eng | modules/printer-pins/src/api.ts:359 |  | implemented |
| PP-021 | printer-hp-pin-code/backend/db.js:276 | `listDomains`: dominios existentes para el filtro | keep | eng | modules/printer-pins/src/api.ts:103 |  | implemented |
| PP-022 | printer-hp-pin-code/backend/db.js:282 | `listDepartments`: lista departamentos con conteo; V8 los gestiona como lista propia | improve | eng | modules/printer-pins/src/api.ts:627 |  | implemented |
| PP-023 | printer-hp-pin-code/backend/db.js:302 | `createUser`: crea la persona con valores únicos | keep | eng | modules/printer-pins/src/api.ts:283 |  | implemented |
| PP-024 | printer-hp-pin-code/backend/db.js:322 | `updateUser`: actualiza datos sin tocar PIN ni usuario; V8 añade versión contra ediciones cruzadas | improve | eng | modules/printer-pins/src/api.ts:211 |  | implemented |
| PP-025 | printer-hp-pin-code/backend/db.js:350 | `updatePin`: cambia el PIN y borra las marcas de último envío y exportación | keep | eng | modules/printer-pins/src/api.ts:195 |  | implemented |
| PP-026 | printer-hp-pin-code/backend/db.js:356 | `deleteUserById`: borra una persona definitivamente; V8 la manda a la papelera | improve | eng | modules/printer-pins/src/api.ts:381 |  | implemented |
| PP-027 | printer-hp-pin-code/backend/db.js:362 | `bulkDeleteUsers`: borra varias personas en una transacción | keep | eng | modules/printer-pins/src/api.ts:292 |  | implemented |
| PP-028 | printer-hp-pin-code/backend/db.js:391 | `bulkAssignDepartment`: asigna departamento a varias personas | keep | eng | modules/printer-pins/src/api.ts:299 |  | implemented |
| PP-029 | printer-hp-pin-code/backend/db.js:423 | `stampUserExported`: marca la fecha de última exportación | keep | eng | modules/printer-pins/src/api.ts:367 |  | implemented |
| PP-030 | printer-hp-pin-code/backend/db.js:430 | `stampUserEmailed`: marca la fecha de último correo | keep | eng | modules/printer-pins/src/job.ts:31 |  | implemented |
| PP-031 | printer-hp-pin-code/backend/db.js:435 | `createExport`: guarda cada exportación (pendiente, completada, fallida) con sus personas; V8 la audita y marca a cada persona | improve | eng | modules/printer-pins/src/api.ts:290 |  | implemented |
| PP-032 | printer-hp-pin-code/backend/db.js:455 | `updateExportStatus`: guarda cada exportación (pendiente, completada, fallida) con sus personas; V8 la audita y marca a cada persona | improve | eng | modules/printer-pins/src/api.ts:290 |  | implemented |
| PP-033 | printer-hp-pin-code/backend/db.js:465 | `logEmail`: registra cada correo con estado, error y quien lo pidió; V8 tiene una fila por envío y auditoría | improve | eng | modules/printer-pins/src/schema.ts:54 |  | implemented |
| PP-034 | printer-hp-pin-code/backend/db.js:483 | `recentActivity`: mezcla los últimos correos y exportaciones (hasta 100) | drop | eng | modules/printer-pins/src/api.ts:161 | apps/api/test/printers.test.ts:201 | tested |
| PP-035 | printer-hp-pin-code/backend/db.js:495 | `close`: cierra la base SQLite al parar el módulo | drop | eng |  |  | dropped |
| PP-036 | printer-hp-pin-code/backend/module.js:11 | `getUserFromRequest`: lee el usuario de la sesión de V7; V8 usa el decorador de sesión de la plataforma | drop | eng |  |  | dropped |
| PP-037 | printer-hp-pin-code/backend/module.js:15 | `requireAdmin`: solo administradores; V8 lo declara como permiso printers.manage | keep | eng | modules/printer-pins/src/manifest.ts:6 |  | implemented |
| PP-038 | printer-hp-pin-code/backend/module.js:19 | `buildApiRouter`: arma el enrutador Express del módulo; V8 usa controladores de NestJS | drop | eng |  |  | dropped |
| PP-039 | printer-hp-pin-code/backend/module.js:29 | `createPrinterHpPinCodeModule`: arma el enrutador Express del módulo; V8 usa controladores de NestJS | drop | eng |  |  | dropped |
| PP-040 | printer-hp-pin-code/backend/module.js:45 | `GET /`: sirve la página y redirige a la aplicación; V8 es una aplicación de una sola página sin iframes | drop | eng |  |  | dropped |
| PP-041 | printer-hp-pin-code/backend/module.js:46 | `GET /dashboard.html`: sirve la página y redirige a la aplicación; V8 es una aplicación de una sola página sin iframes | drop | eng |  |  | dropped |
| PP-042 | printer-hp-pin-code/backend/module.js:51 | `GET /dashboard`: sirve la página y redirige a la aplicación; V8 es una aplicación de una sola página sin iframes | drop | eng |  |  | dropped |
| PP-043 | printer-hp-pin-code/backend/module.js:59 | `attachTo`: monta el módulo en el servidor de V7; V8 lo registra por su manifiesto | drop | eng |  |  | dropped |
| PP-044 | printer-hp-pin-code/backend/module.js:66 | `health`: salud del módulo (archivo, tablas, plantilla); V8 comprueba la base en la salud de la plataforma | drop | eng |  |  | dropped |
| PP-045 | printer-hp-pin-code/backend/module.js:97 | `start`: arranque y parada sin tareas; V8 usa una tarea de envío en la cola | drop | eng |  |  | dropped |
| PP-046 | printer-hp-pin-code/backend/module.js:101 | `stop`: arranque y parada sin tareas; V8 usa una tarea de envío en la cola | drop | eng |  |  | dropped |
| PP-047 | printer-hp-pin-code/backend/routes/index.js:55 | `logFailure`: registra el fallo con requestId sin PIN | keep | eng | packages/core/src/logger.ts:1 |  | implemented |
| PP-048 | printer-hp-pin-code/backend/routes/index.js:60 | `sendError`: traduce errores a mensajes claros; V8 usa códigos que la pantalla traduce | improve | eng | modules/printer-pins/src/api.ts:43 |  | implemented |
| PP-049 | printer-hp-pin-code/backend/routes/index.js:68 | `handle`: envoltorio que atrapa errores de cada ruta; NestJS lo hace con filtros | drop | eng |  |  | dropped |
| PP-050 | printer-hp-pin-code/backend/routes/index.js:77 | `audit`: audita cada acción sin PIN ni plantilla | keep | eng | modules/printer-pins/src/api.ts:509 |  | implemented |
| PP-051 | printer-hp-pin-code/backend/routes/index.js:85 | `getUploadedFile`: toma el archivo subido para importar | improve | eng | modules/printer-pins/src/api.ts:214 | apps/api/test/printers.test.ts:217 | tested |
| PP-052 | printer-hp-pin-code/backend/routes/index.js:89 | `getActor`: toma el correo de quien actúa | keep | eng | modules/printer-pins/src/api.ts:497 |  | implemented |
| PP-053 | printer-hp-pin-code/backend/routes/index.js:93 | `summarizeSmtp`: resume si el SMTP está completo | drop | eng | modules/printer-pins/src/web/common.tsx:44 |  | implemented |
| PP-054 | printer-hp-pin-code/backend/routes/index.js:106 | `parseUserIds`: lee la lista de identificadores elegidos | keep | eng | modules/printer-pins/src/pin.ts:51 |  | implemented |
| PP-055 | printer-hp-pin-code/backend/routes/index.js:111 | `requireUser`: exige que la persona exista | keep | eng | modules/printer-pins/src/api.ts:432 |  | implemented |
| PP-056 | printer-hp-pin-code/backend/routes/index.js:121 | `resolveUsersFromSelection`: resuelve la selección; V8 permite "todos los que coinciden con el filtro" | improve | eng | modules/printer-pins/src/api.ts:437 |  | implemented |
| PP-057 | printer-hp-pin-code/backend/routes/index.js:139 | `requireSelection`: exige al menos una persona elegida | keep | eng | modules/printer-pins/src/api.ts:444 |  | implemented |
| PP-058 | printer-hp-pin-code/backend/routes/index.js:146 | `activeOnly`: deja solo personas activas para enviar y exportar | keep | eng | modules/printer-pins/src/api.ts:313 |  | implemented |
| PP-059 | printer-hp-pin-code/backend/routes/index.js:152 | `emailUser`: envía el PIN a una persona | keep | eng | modules/printer-pins/src/api.ts:422 |  | implemented |
| PP-060 | printer-hp-pin-code/backend/routes/index.js:160 | `GET /health`: GET /health del módulo | drop | eng |  |  | dropped |
| PP-061 | printer-hp-pin-code/backend/routes/index.js:165 | `GET /bootstrap`: GET /bootstrap carga todo de una vez; V8 consulta cada pantalla por separado | drop | eng |  |  | dropped |
| PP-062 | printer-hp-pin-code/backend/routes/index.js:178 | `GET /users`: lista de personas; paginada y con filtro de departamento | improve | eng | modules/printer-pins/src/api.ts:89 |  | implemented |
| PP-063 | printer-hp-pin-code/backend/routes/index.js:186 | `POST /users`: crea persona, usuario y PIN únicos y envía el correo si está activa; V8 deja elegir si se envía | improve | eng | modules/printer-pins/src/api.ts:283 |  | implemented |
| PP-064 | printer-hp-pin-code/backend/routes/index.js:203 | `PUT /users/: edita persona (no PIN ni usuario); con control de versión | improve | eng | modules/printer-pins/src/api.ts:211 |  | implemented |
| PP-065 | printer-hp-pin-code/backend/routes/index.js:219 | `POST /users/: muestra el PIN por POST con propósito, auditado y sin caché | keep | eng | modules/printer-pins/src/api.ts:242 |  | implemented |
| PP-066 | printer-hp-pin-code/backend/routes/index.js:228 | `POST /users/: genera PIN nuevo, avisa si hay un envío en curso y envía si se pide | improve | eng | modules/printer-pins/src/api.ts:195 |  | implemented |
| PP-067 | printer-hp-pin-code/backend/routes/index.js:245 | `GET /departments`: departamentos con número de personas | improve | eng | modules/printer-pins/src/api.ts:627 |  | implemented |
| PP-068 | printer-hp-pin-code/backend/routes/index.js:252 | `DELETE /users/: borra una persona | improve | eng | modules/printer-pins/src/api.ts:381 |  | implemented |
| PP-069 | printer-hp-pin-code/backend/routes/index.js:262 | `POST /users/bulk-delete`: borra varias personas (V8: a la papelera) | keep | eng | modules/printer-pins/src/api.ts:292 |  | implemented |
| PP-070 | printer-hp-pin-code/backend/routes/index.js:271 | `POST /users/bulk-update-department`: asigna un departamento a la selección | keep | eng | modules/printer-pins/src/api.ts:299 |  | implemented |
| PP-071 | printer-hp-pin-code/backend/routes/index.js:283 | `GET /settings`: lee ajustes | keep | eng | modules/printer-pins/src/api.ts:500 |  | implemented |
| PP-072 | printer-hp-pin-code/backend/routes/index.js:287 | `POST /settings`: guarda ajustes | keep | eng | modules/printer-pins/src/api.ts:681 |  | implemented |
| PP-073 | printer-hp-pin-code/backend/routes/index.js:297 | `GET /templates`: lee la plantilla | improve | eng | modules/printer-pins/src/api.ts:695 |  | implemented |
| PP-074 | printer-hp-pin-code/backend/routes/index.js:301 | `POST /templates`: guarda la plantilla | improve | eng | modules/printer-pins/src/api.ts:695 |  | implemented |
| PP-075 | printer-hp-pin-code/backend/routes/index.js:312 | `GET /activity`: lista actividad reciente de correos y exportaciones de todas las personas (hasta 100); V8 solo muestra el historial de cada persona | improve | yes | modules/printer-pins/src/api.ts:161 | apps/api/test/printers.test.ts:201 | tested |
| PP-076 | printer-hp-pin-code/backend/routes/index.js:317 | `POST /preview`: vista previa de los correos de las personas elegidas con sus datos reales y el PIN oculto; V8 solo muestra la plantilla con una persona inventada | improve | yes | modules/printer-pins/src/api.ts:200 | apps/api/test/printers.test.ts:209 | tested |
| PP-077 | printer-hp-pin-code/backend/routes/index.js:323 | `POST /export`: exporta el ZIP de HP solo de activos; auditado, sin caché y con aviso de inactivos omitidos | improve | eng | modules/printer-pins/src/api.ts:348 |  | implemented |
| PP-078 | printer-hp-pin-code/backend/routes/index.js:330 | `pad`: rellena con ceros la fecha del nombre | keep | eng | modules/printer-pins/src/export.ts:33 |  | implemented |
| PP-079 | printer-hp-pin-code/backend/routes/index.js:345 | `finalizeExport`: marca la exportación completada o fallida; V8 marca la fecha al generar el archivo | improve | eng | modules/printer-pins/src/api.ts:367 |  | implemented |
| PP-080 | printer-hp-pin-code/backend/routes/index.js:351 | `finalize`: marca la exportación completada o fallida; V8 marca la fecha al generar el archivo | improve | eng | modules/printer-pins/src/api.ts:367 |  | implemented |
| PP-081 | printer-hp-pin-code/backend/routes/index.js:365 | `POST /send`: envía a las personas activas; V8 lo hace en una cola con progreso y sin duplicar | improve | eng | modules/printer-pins/src/api.ts:316 |  | implemented |
| PP-082 | printer-hp-pin-code/backend/routes/index.js:371 | `count`: cuenta enviados y fallidos | keep | eng | modules/printer-pins/src/web/common.tsx:67 |  | implemented |
| PP-083 | printer-hp-pin-code/backend/routes/index.js:388 | `POST /import`: importa personas desde un CSV, JSON o ZIP subido (máx. 8 MB) con departamento por defecto; V8 solo importa desde una copia de V7 con el comando del importador | improve | yes | modules/printer-pins/src/api.ts:214 | apps/api/test/printers.test.ts:217 | tested |
| PP-084 | printer-hp-pin-code/backend/utils/configBridge.js:6 | `tryRequire`: busca el config.json global de V7 en varias rutas; V8 guarda los ajustes por organización en la base | drop | eng |  |  | dropped |
| PP-085 | printer-hp-pin-code/backend/utils/configBridge.js:17 | `readJsonSafe`: busca el config.json global de V7 en varias rutas; V8 guarda los ajustes por organización en la base | drop | eng |  |  | dropped |
| PP-086 | printer-hp-pin-code/backend/utils/configBridge.js:31 | `uniquePaths`: busca el config.json global de V7 en varias rutas; V8 guarda los ajustes por organización en la base | drop | eng |  |  | dropped |
| PP-087 | printer-hp-pin-code/backend/utils/configBridge.js:35 | `getConfigCandidates`: busca el config.json global de V7 en varias rutas; V8 guarda los ajustes por organización en la base | drop | eng |  |  | dropped |
| PP-088 | printer-hp-pin-code/backend/utils/configBridge.js:50 | `findGeneralConfigPath`: busca el config.json global de V7 en varias rutas; V8 guarda los ajustes por organización en la base | drop | eng |  |  | dropped |
| PP-089 | printer-hp-pin-code/backend/utils/configBridge.js:56 | `loadGeneralConfig`: busca el config.json global de V7 en varias rutas; V8 guarda los ajustes por organización en la base | drop | eng |  |  | dropped |
| PP-090 | printer-hp-pin-code/backend/utils/importer.js:8 | `parseCsv`: lee CSV con comillas | improve | eng | modules/printer-pins/src/legacy-file.ts:1 | apps/api/test/printers.test.ts:217 | tested |
| PP-091 | printer-hp-pin-code/backend/utils/importer.js:38 | `splitName`: separa nombre y apellido | improve | eng | modules/printer-pins/src/legacy-file.ts:1 | apps/api/test/printers.test.ts:217 | tested |
| PP-092 | printer-hp-pin-code/backend/utils/importer.js:43 | `firstValue`: toma el primer valor no vacío y normaliza el dominio | improve | eng | modules/printer-pins/src/legacy-file.ts:1 | apps/api/test/printers.test.ts:217 | tested |
| PP-093 | printer-hp-pin-code/backend/utils/importer.js:51 | `normalizeDomain`: toma el primer valor no vacío y normaliza el dominio | improve | eng | modules/printer-pins/src/legacy-file.ts:1 | apps/api/test/printers.test.ts:217 | tested |
| PP-094 | printer-hp-pin-code/backend/utils/importer.js:56 | `deriveRecordFromLegacy`: arma una persona desde una fila vieja y exige usuario, PIN y departamento | improve | eng | modules/printer-pins/src/legacy-file.ts:1 | apps/api/test/printers.test.ts:217 | tested |
| PP-095 | printer-hp-pin-code/backend/utils/importer.js:97 | `extractRowsFromJsonValue`: reconoce las formas de JSON viejo | improve | eng | modules/printer-pins/src/legacy-file.ts:1 | apps/api/test/printers.test.ts:217 | tested |
| PP-096 | printer-hp-pin-code/backend/utils/importer.js:139 | `parseUpload`: abre CSV, JSON o ZIP, prefiere PinUserImportExportSettings.csv | improve | eng | modules/printer-pins/src/legacy-file.ts:1 | apps/api/test/printers.test.ts:217 | tested |
| PP-097 | printer-hp-pin-code/backend/utils/importer.js:176 | `score`: abre CSV, JSON o ZIP, prefiere PinUserImportExportSettings.csv | improve | eng | modules/printer-pins/src/legacy-file.ts:1 | apps/api/test/printers.test.ts:217 | tested |
| PP-098 | printer-hp-pin-code/backend/utils/importer.js:192 | `importFromUpload`: crea cada fila válida y explica las rechazadas (usuario, correo o PIN repetido) | improve | eng | modules/printer-pins/src/legacy-file.ts:1 | apps/api/test/printers.test.ts:217 | tested |
| PP-099 | printer-hp-pin-code/backend/utils/mailBridge.js:8 | `tryRequire`: busca la utilidad de correo de V7 y normaliza la configuración SMTP; V8 tiene un solo paquete de correo | drop | eng |  |  | dropped |
| PP-100 | printer-hp-pin-code/backend/utils/mailBridge.js:17 | `resolveRootMailUtil`: busca la utilidad de correo de V7 y normaliza la configuración SMTP; V8 tiene un solo paquete de correo | drop | eng |  |  | dropped |
| PP-101 | printer-hp-pin-code/backend/utils/mailBridge.js:37 | `firstNonEmpty`: busca la utilidad de correo de V7 y normaliza la configuración SMTP; V8 tiene un solo paquete de correo | drop | eng |  |  | dropped |
| PP-102 | printer-hp-pin-code/backend/utils/mailBridge.js:46 | `booleanLike`: busca la utilidad de correo de V7 y normaliza la configuración SMTP; V8 tiene un solo paquete de correo | drop | eng |  |  | dropped |
| PP-103 | printer-hp-pin-code/backend/utils/mailBridge.js:55 | `normalizeSmtpConfig`: busca la utilidad de correo de V7 y normaliza la configuración SMTP; V8 tiene un solo paquete de correo | drop | eng |  |  | dropped |
| PP-104 | printer-hp-pin-code/backend/utils/mailBridge.js:73 | `buildSmtpConfig`: construye la configuración SMTP desde el config global y descifra la contraseña; V8 la lee de ajustes cifrados por organización | improve | eng | packages/mailer/src/index.ts:1 |  | implemented |
| PP-105 | printer-hp-pin-code/backend/utils/mailBridge.js:97 | `createTransporter`: crea el transporte, verifica y envía; V8 lo hace en el paquete de correo | improve | eng | packages/mailer/src/index.ts:1 |  | implemented |
| PP-106 | printer-hp-pin-code/backend/utils/mailBridge.js:110 | `verifySmtp`: crea el transporte, verifica y envía; V8 lo hace en el paquete de correo | improve | eng | packages/mailer/src/index.ts:1 |  | implemented |
| PP-107 | printer-hp-pin-code/backend/utils/mailBridge.js:118 | `sendMail`: crea el transporte, verifica y envía; V8 lo hace en el paquete de correo | improve | eng | packages/mailer/src/index.ts:1 |  | implemented |
| PP-108 | printer-hp-pin-code/backend/utils/notificationService.js:7 | `safeErrorMessage`: limpia el error del servidor de correo: una línea, 240 caracteres y sin palabras como password o token; V8 recorta pero no oculta | improve | eng | modules/printer-pins/src/job.ts:10 | apps/api/test/printers.test.ts:256 | tested |
| PP-109 | printer-hp-pin-code/backend/utils/notificationService.js:17 | `smtpNotConfiguredResult`: sin SMTP completo devuelve fallo claro sin registrar | keep | eng | modules/printer-pins/src/api.ts:319 |  | implemented |
| PP-110 | printer-hp-pin-code/backend/utils/notificationService.js:31 | `sendPinNotificationForUser`: renderiza la plantilla guardada, envía, marca la persona y registra el resultado | improve | eng | modules/printer-pins/src/job.ts:9 |  | implemented |
| PP-111 | printer-hp-pin-code/backend/utils/notificationService.js:101 | `withUserClaim`: reserva a la persona mientras se envía; V8 lo garantiza con un índice único en la base | improve | eng | modules/printer-pins/src/schema.ts:66 |  | implemented |
| PP-112 | printer-hp-pin-code/backend/utils/notificationService.js:112 | `sendToCurrentRecord`: relee a la persona al enviar para no mandar un PIN cambiado o a alguien desactivado | keep | eng | modules/printer-pins/src/job.ts:21 |  | implemented |
| PP-113 | printer-hp-pin-code/backend/utils/notificationService.js:120 | `sendPinNotifications`: envía a un lote reservándolo; V8 usa una tarea por lote | improve | eng | modules/printer-pins/src/job.ts:35 |  | implemented |
| PP-114 | printer-hp-pin-code/backend/utils/service.js:19 | `normalizeTemplateString`: normaliza saltos de línea de la plantilla para compararla; V8 usa borrador y publicada y no necesita compararla | drop | eng |  |  | dropped |
| PP-115 | printer-hp-pin-code/backend/utils/service.js:24 | `normalizePart`: quita acentos y símbolos para el usuario | keep | eng | modules/printer-pins/src/pin.ts:114 |  | implemented |
| PP-116 | printer-hp-pin-code/backend/utils/service.js:43 | `assertNoFormula`: rechaza textos que empiezan con = + - o @ | keep | eng | modules/printer-pins/src/pin.ts:18 |  | implemented |
| PP-117 | printer-hp-pin-code/backend/utils/service.js:47 | `assertTextFields`: rechaza textos que empiezan con = + - o @ | keep | eng | modules/printer-pins/src/pin.ts:18 |  | implemented |
| PP-118 | printer-hp-pin-code/backend/utils/service.js:54 | `validateDomain`: valida el dominio | keep | eng | modules/printer-pins/src/pin.ts:20 |  | implemented |
| PP-119 | printer-hp-pin-code/backend/utils/service.js:60 | `validateEmail`: valida el correo | keep | eng | modules/printer-pins/src/pin.ts:27 |  | implemented |
| PP-120 | printer-hp-pin-code/backend/utils/service.js:66 | `validateStatus`: valida el estado activo o inactivo | keep | eng | modules/printer-pins/src/pin.ts:30 |  | implemented |
| PP-121 | printer-hp-pin-code/backend/utils/service.js:73 | `validatePin`: valida un PIN de 4 a 8 dígitos escrito a mano; V8 solo los genera (los de V7 entran por el importador) | drop | eng |  |  | dropped |
| PP-122 | printer-hp-pin-code/backend/utils/service.js:79 | `sanitizeUserInput`: limpia y valida los datos de la persona | keep | eng | modules/printer-pins/src/pin.ts:24 |  | implemented |
| PP-123 | printer-hp-pin-code/backend/utils/service.js:98 | `publicUser`: quita el PIN de toda respuesta | keep | eng | modules/printer-pins/src/api.ts:423 |  | implemented |
| PP-124 | printer-hp-pin-code/backend/utils/service.js:104 | `baseUsername`: usuario base: nombre y apellido sin acentos | keep | eng | modules/printer-pins/src/pin.ts:113 |  | implemented |
| PP-125 | printer-hp-pin-code/backend/utils/service.js:109 | `buildUniqueUsername`: usuario único con contador | keep | eng | modules/printer-pins/src/api.ts:359 |  | implemented |
| PP-126 | printer-hp-pin-code/backend/utils/service.js:126 | `ensureUniqueIdentity`: garantiza usuario, correo y PIN únicos; V8 con índices y mensaje claro | improve | eng | modules/printer-pins/src/api.ts:43 |  | implemented |
| PP-127 | printer-hp-pin-code/backend/utils/service.js:139 | `generateUniquePin`: PIN aleatorio criptográfico y único; V8 compara hashes | improve | eng | modules/printer-pins/src/store.ts:40 |  | implemented |
| PP-128 | printer-hp-pin-code/backend/utils/service.js:152 | `toHpCsvRow`: fila del CSV de HP (name, emailaddress, pin, permissionset, networkname) | keep | eng | modules/printer-pins/src/export.ts:8 |  | implemented |
| PP-129 | printer-hp-pin-code/backend/utils/service.js:162 | `buildCsv`: arma el CSV de HP | keep | eng | modules/printer-pins/src/export.ts:19 |  | implemented |
| PP-130 | printer-hp-pin-code/backend/utils/service.js:176 | `assertExportableRows`: rechaza exportar si una celda empieza como fórmula | keep | eng | modules/printer-pins/src/export.ts:17 |  | implemented |
| PP-131 | printer-hp-pin-code/backend/utils/service.js:183 | `buildZipResponse`: empaqueta el CSV en el ZIP con el nombre Export_MM-DD-YYYY-HH-mm-ss | keep | eng | modules/printer-pins/src/export.ts:21 |  | implemented |
| PP-132 | printer-hp-pin-code/backend/utils/service.js:196 | `tpl`: rellena {{campos}} en asunto y cuerpo | keep | eng | modules/printer-pins/src/pin.ts:136 |  | implemented |
| PP-133 | printer-hp-pin-code/backend/utils/service.js:200 | `getResolvedTemplates`: lee plantilla y ajustes con valores por defecto | keep | eng | modules/printer-pins/src/store.ts:21 |  | implemented |
| PP-134 | printer-hp-pin-code/backend/utils/service.js:208 | `getResolvedSettings`: lee plantilla y ajustes con valores por defecto | keep | eng | modules/printer-pins/src/store.ts:21 |  | implemented |
| PP-135 | printer-hp-pin-code/backend/utils/service.js:217 | `emailContextForUser`: datos para la plantilla (nombre, correo, departamento, dominio, usuario, PIN, networkname) | keep | eng | modules/printer-pins/src/pin.ts:176 |  | implemented |
| PP-136 | printer-hp-pin-code/backend/utils/service.js:237 | `buildPreviewItems`: arma las vistas previas con el PIN oculto | improve | eng | modules/printer-pins/src/api.ts:200 | apps/api/test/printers.test.ts:209 | tested |
| PP-137 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:25 | `$`: atajos del DOM y escape de HTML; React escapa solo | drop | eng |  |  | dropped |
| PP-138 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:26 | `$$`: atajos del DOM y escape de HTML; React escapa solo | drop | eng |  |  | dropped |
| PP-139 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:27 | `escapeHtml`: atajos del DOM y escape de HTML; React escapa solo | drop | eng |  |  | dropped |
| PP-140 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:29 | `parseDownloadFilename`: descarga con nombre de archivo y cliente de la API con CSRF | improve | eng | packages/ui/src/api.ts:43 |  | implemented |
| PP-141 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:42 | `api`: descarga con nombre de archivo y cliente de la API con CSRF | improve | eng | packages/ui/src/api.ts:43 |  | implemented |
| PP-142 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:72 | `setNotice`: avisos y errores; V8 traduce el código del error | improve | eng | modules/printer-pins/src/web/common.tsx:23 |  | implemented |
| PP-143 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:78 | `showError`: avisos y errores; V8 traduce el código del error | improve | eng | modules/printer-pins/src/web/common.tsx:23 |  | implemented |
| PP-144 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:82 | `formatDate`: formatea la fecha en el idioma del usuario | keep | eng | modules/printer-pins/src/web/common.tsx:31 |  | implemented |
| PP-145 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:89 | `fullName`: nombre completo o correo | keep | eng | modules/printer-pins/src/web/common.tsx:10 |  | implemented |
| PP-146 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:94 | `requestPin`: pide el PIN solo al verlo o copiarlo | keep | eng | modules/printer-pins/src/web/person.tsx:27 |  | implemented |
| PP-147 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:103 | `credentialsText`: arma el texto de credenciales (nombre, usuario, PIN, correo) | improve | eng | modules/printer-pins/src/web/person.tsx:33 |  | implemented |
| PP-148 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:112 | `currentFilters`: filtros de búsqueda, estado y dominio | keep | eng | modules/printer-pins/src/web/people.tsx:12 |  | implemented |
| PP-149 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:120 | `renderDomainOptions`: lista de dominios del filtro | keep | eng | modules/printer-pins/src/web/people.tsx:66 |  | implemented |
| PP-150 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:130 | `selectedIds`: identificadores elegidos | keep | eng | modules/printer-pins/src/web/people.tsx:66 |  | implemented |
| PP-151 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:134 | `currentPageUsers`: página actual en el navegador; V8 pagina en el servidor | improve | eng | modules/printer-pins/src/web/people.tsx:147 |  | implemented |
| PP-152 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:139 | `ensureValidPage`: página actual en el navegador; V8 pagina en el servidor | improve | eng | modules/printer-pins/src/web/people.tsx:147 |  | implemented |
| PP-153 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:145 | `copyText`: copia al portapapeles | keep | eng | modules/printer-pins/src/web/person.tsx:33 |  | implemented |
| PP-154 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:164 | `setActiveTab`: cambia entre seis pestañas | drop | eng | modules/printer-pins/src/web.tsx:8 |  | implemented |
| PP-155 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:183 | `syncStats`: actualiza contadores (visibles, departamentos, seleccionadas, enviadas, pendientes) | drop | eng | modules/printer-pins/src/web/widget.tsx:6 |  | implemented |
| PP-156 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:193 | `write`: escribe un texto en un elemento del DOM | drop | eng |  |  | dropped |
| PP-157 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:234 | `renderDepartmentOptions`: rellena las sugerencias de departamento | improve | eng | modules/printer-pins/src/web/new.tsx:11 |  | implemented |
| PP-158 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:238 | `renderPagePills`: botones de número de página y tamaño de página (10, 20, 50, 100); V8 usa 25 fijo con Anterior y Siguiente | improve | yes | modules/printer-pins/src/web/people.tsx:147 |  | implemented |
| PP-159 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:257 | `fillSettings`: rellena ajustes y plantilla en el formulario | keep | eng | modules/printer-pins/src/web/settings.tsx:67 |  | implemented |
| PP-160 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:268 | `fillTemplates`: rellena ajustes y plantilla en el formulario | keep | eng | modules/printer-pins/src/web/settings.tsx:89 |  | implemented |
| PP-161 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:274 | `renderSmtp`: muestra el estado del SMTP | drop | eng | modules/printer-pins/src/web/common.tsx:44 |  | implemented |
| PP-162 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:284 | `resetUserForm`: limpia el formulario con el dominio por defecto | keep | eng | modules/printer-pins/src/web/new.tsx:11 |  | implemented |
| PP-163 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:299 | `renderCreateResult`: tarjeta con usuario, PIN y resultado del correo tras crear (reintentar, copiar, crear otro) | improve | eng | modules/printer-pins/src/web/person.tsx:85 |  | implemented |
| PP-164 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:346 | `openDrawer`: abre la edición con los datos | keep | eng | modules/printer-pins/src/web/person.tsx:57 |  | implemented |
| PP-165 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:363 | `closeDrawer`: cierra el panel lateral de edición; V8 edita en su propia página | drop | eng |  |  | dropped |
| PP-166 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:369 | `openPreviewModal`: ventana de vista previa con lista y detalle | improve | eng | modules/printer-pins/src/api.ts:200 | apps/api/test/printers.test.ts:209 | tested |
| PP-167 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:374 | `closePreviewModal`: ventana de vista previa con lista y detalle | improve | eng | modules/printer-pins/src/api.ts:200 | apps/api/test/printers.test.ts:209 | tested |
| PP-168 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:379 | `renderPreview`: ventana de vista previa con lista y detalle | improve | eng | modules/printer-pins/src/api.ts:200 | apps/api/test/printers.test.ts:209 | tested |
| PP-169 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:400 | `renderPreviewDetail`: ventana de vista previa con lista y detalle | improve | eng | modules/printer-pins/src/api.ts:200 | apps/api/test/printers.test.ts:209 | tested |
| PP-170 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:409 | `renderActivity`: lista de actividad con filtro correo o exportación | improve | eng | modules/printer-pins/src/api.ts:161 | apps/api/test/printers.test.ts:201 | tested |
| PP-171 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:429 | `renderUsers`: tabla de personas con casilla, usuario, correo, PIN oculto, estado del correo y fecha | keep | eng | modules/printer-pins/src/web/people.tsx:134 |  | implemented |
| PP-172 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:476 | `loadDepartments`: departamentos para las sugerencias | keep | eng | modules/printer-pins/src/web/common.tsx:8 |  | implemented |
| PP-173 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:486 | `loadBootstrap`: carga todo al abrir; V8 carga cada consulta por separado | drop | eng |  |  | dropped |
| PP-174 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:499 | `refreshUsers`: recarga la lista con filtros | keep | eng | modules/printer-pins/src/web/people.tsx:66 |  | implemented |
| PP-175 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:513 | `refreshActivity`: recarga la actividad | improve | eng | modules/printer-pins/src/api.ts:161 | apps/api/test/printers.test.ts:201 | tested |
| PP-176 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:518 | `refreshUsersAndDepartments`: recarga lista y departamentos tras un cambio | keep | eng | modules/printer-pins/src/web/do.tsx:9 |  | implemented |
| PP-177 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:523 | `createPayloadFromMainForm`: arma los datos del formulario | keep | eng | modules/printer-pins/src/web/new.tsx:23 |  | implemented |
| PP-178 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:535 | `createPayloadFromDrawer`: arma los datos del formulario | keep | eng | modules/printer-pins/src/web/person.tsx:63 |  | implemented |
| PP-179 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:547 | `saveUser`: crea la persona y su correo; V8 abre la ficha de la persona creada | improve | eng | modules/printer-pins/src/web/new.tsx:23 |  | implemented |
| PP-180 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:578 | `saveDrawerUser`: guarda la edición | keep | eng | modules/printer-pins/src/web/person.tsx:63 |  | implemented |
| PP-181 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:593 | `saveSettings`: guarda ajustes | keep | eng | modules/printer-pins/src/web/settings.tsx:72 |  | implemented |
| PP-182 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:608 | `saveTemplates`: guarda la plantilla | improve | eng | modules/printer-pins/src/api.ts:695 |  | implemented |
| PP-183 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:621 | `previewSelection`: pide la vista previa de las personas elegidas | improve | eng | modules/printer-pins/src/api.ts:200 | apps/api/test/printers.test.ts:209 | tested |
| PP-184 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:637 | `confirmSavedTemplate`: avisa si la plantilla tiene cambios sin guardar antes de enviar; V8 solo envía la publicada y avisa si el borrador es distinto | improve | eng | modules/printer-pins/src/web/settings.tsx:89 |  | implemented |
| PP-185 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:645 | `sendUsersByIds`: envía a una o varias personas, una sola tanda a la vez | keep | eng | modules/printer-pins/src/web/do.tsx:13 |  | implemented |
| PP-186 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:664 | `sendSelection`: envía a la selección con confirmación y resumen | keep | eng | modules/printer-pins/src/web/do.tsx:25 |  | implemented |
| PP-187 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:677 | `retryCreateEmail`: reintenta el correo de una persona | keep | eng | modules/printer-pins/src/web/person.tsx:85 |  | implemented |
| PP-188 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:705 | `sendOneFromDirectory`: envía el PIN a una persona desde su ficha | keep | eng | modules/printer-pins/src/web/person.tsx:85 |  | implemented |
| PP-189 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:732 | `downloadBlob`: descarga el archivo | keep | eng | packages/ui/src/api.ts:43 |  | implemented |
| PP-190 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:741 | `exportSelection`: exporta la selección tras avisar que el ZIP no va cifrado y trae los PIN en claro; V8 también avisa | improve | eng | modules/printer-pins/src/web/do.tsx:20 |  | implemented |
| PP-191 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:756 | `renderImportResult`: importa un archivo viejo y muestra las filas omitidas | improve | eng | modules/printer-pins/src/api.ts:214 | apps/api/test/printers.test.ts:217 | tested |
| PP-192 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:765 | `importLegacy`: importa un archivo viejo y muestra las filas omitidas | improve | eng | modules/printer-pins/src/api.ts:214 | apps/api/test/printers.test.ts:217 | tested |
| PP-193 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:780 | `confirmAction`: pide confirmación | keep | eng | modules/printer-pins/src/web/do.tsx:20 |  | implemented |
| PP-194 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:784 | `deleteSingleUser`: borra una persona tras confirmar | improve | eng | modules/printer-pins/src/api.ts:381 |  | implemented |
| PP-195 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:796 | `bulkDeleteSelection`: borra la selección tras confirmar | keep | eng | modules/printer-pins/src/web/people.tsx:29 |  | implemented |
| PP-196 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:811 | `bulkAssignDepartmentAction`: asigna departamento a la selección | keep | eng | modules/printer-pins/src/web/people.tsx:29 |  | implemented |
| PP-197 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:827 | `userById`: busca una persona en la lista cargada | drop | eng |  |  | dropped |
| PP-198 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:831 | `togglePin`: muestra u oculta y copia el PIN pidiéndolo al servidor | keep | eng | modules/printer-pins/src/web/person.tsx:17 |  | implemented |
| PP-199 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:838 | `copyPin`: muestra u oculta y copia el PIN pidiéndolo al servidor | keep | eng | modules/printer-pins/src/web/person.tsx:17 |  | implemented |
| PP-200 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:842 | `copyCredentials`: copia credenciales como nombre, usuario, PIN y correo; V8 copia nombre, "dominio\usuario", PIN y correo | improve | yes | modules/printer-pins/src/web/person.tsx:33 |  | implemented |
| PP-201 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:846 | `regeneratePin`: genera PIN nuevo con confirmación | keep | eng | modules/printer-pins/src/web/person.tsx:38 |  | implemented |
| PP-202 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:856 | `handleCreateResultAction`: botones por fila (copiar, enviar, vista previa, editar, borrar) | drop | eng | modules/printer-pins/src/web/person.tsx:85 |  | implemented |
| PP-203 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:870 | `handleDirectoryAction`: botones por fila (copiar, enviar, vista previa, editar, borrar) | drop | eng | modules/printer-pins/src/web/person.tsx:85 |  | implemented |
| PP-204 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:883 | `bindTabs`: navegación por teclado entre pestañas | drop | eng | modules/printer-pins/src/web.tsx:8 |  | implemented |
| PP-205 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:901 | `bindEvents`: conecta los eventos del DOM; React los declara en cada componente | drop | eng |  |  | dropped |
| PP-206 | test/printer-hp-pin-code.test.js:16 | `withServer`: ayudas de prueba con servidor Express y base SQLite; V8 prueba con PostgreSQL embebido | drop | eng |  |  | dropped |
| PP-207 | test/printer-hp-pin-code.test.js:27 | `clearPrinterRequireCache`: ayudas de prueba con servidor Express y base SQLite; V8 prueba con PostgreSQL embebido | drop | eng |  |  | dropped |
| PP-208 | test/printer-hp-pin-code.test.js:40 | `withPrinterApp`: ayudas de prueba con servidor Express y base SQLite; V8 prueba con PostgreSQL embebido | drop | eng |  |  | dropped |
| PP-209 | test/printer-hp-pin-code.test.js:89 | `createPayload`: ayudas de prueba con servidor Express y base SQLite; V8 prueba con PostgreSQL embebido | drop | eng |  |  | dropped |
| PP-210 | test/printer-hp-pin-code.test.js:102 | `postCreate`: ayudas de prueba con servidor Express y base SQLite; V8 prueba con PostgreSQL embebido | drop | eng |  |  | dropped |
| PP-211 | test/v7-lot11-printer.test.js:18 | `read`: ayudas de prueba con servidor Express y base SQLite; V8 prueba con PostgreSQL embebido | drop | eng |  |  | dropped |
| PP-212 | test/v7-lot11-printer.test.js:22 | `clearPrinterCache`: ayudas de prueba con servidor Express y base SQLite; V8 prueba con PostgreSQL embebido | drop | eng |  |  | dropped |
| PP-213 | test/v7-lot11-printer.test.js:26 | `listen`: ayudas de prueba con servidor Express y base SQLite; V8 prueba con PostgreSQL embebido | drop | eng |  |  | dropped |
| PP-214 | test/v7-lot11-printer.test.js:32 | `withPrinter`: ayudas de prueba con servidor Express y base SQLite; V8 prueba con PostgreSQL embebido | drop | eng |  |  | dropped |
| PP-215 | test/v7-lot11-printer.test.js:54 | `api`: ayudas de prueba con servidor Express y base SQLite; V8 prueba con PostgreSQL embebido | drop | eng |  |  | dropped |
| PP-216 | test/v7-lot11-printer.test.js:75 | `auditSize`: ayudas de prueba con servidor Express y base SQLite; V8 prueba con PostgreSQL embebido | drop | eng |  |  | dropped |
| PP-217 | test/v7-lot11-printer.test.js:79 | `auditSince`: ayudas de prueba con servidor Express y base SQLite; V8 prueba con PostgreSQL embebido | drop | eng |  |  | dropped |
| PP-218 | test/v7-lot11-printer.test.js:84 | `person`: ayudas de prueba con servidor Express y base SQLite; V8 prueba con PostgreSQL embebido | drop | eng |  |  | dropped |
| PP-219 | test/v7-lot11-printer.test.js:88 | `importForm`: ayudas de prueba con servidor Express y base SQLite; V8 prueba con PostgreSQL embebido | drop | eng |  |  | dropped |
| PP-220 | public/printer-hp-pin-code/dashboard.html:25 | Estado del SMTP en la cabecera y enlace "Open Admin SMTP"; V8 no muestra el estado, solo avisa "configura el correo" al enviar | drop | yes | modules/printer-pins/src/api.ts:319 |  | implemented |
| PP-221 | public/printer-hp-pin-code/dashboard.html:41 | Seis pestañas (crear, directorio, entrega y exportación, plantilla, ajustes, actividad), botones por fila y tarjeta de resultado al crear; V8 tiene Ahora, Agregar persona, Personas, Historial y Ajustes | improve | yes | modules/printer-pins/src/web/now.tsx:66 |  | implemented |
| PP-222 | public/printer-hp-pin-code/dashboard.html:194 | Contadores de entrega (total, enviados, sin enviar) y de visibles, departamentos y seleccionadas; V8 cuenta en Ahora e Inicio a quién le falta algo | drop | yes | modules/printer-pins/src/web/widget.tsx:6 |  | implemented |
| PP-223 | public/printer-hp-pin-code/dashboard.html:70 | Departamento escrito a mano con sugerencias, se crea al usarlo; V8 es una lista que se administra (agregar, renombrar, borrar si no tiene personas) | improve | yes | modules/printer-pins/src/api.ts:548 |  | implemented |
| PP-224 | public/printer-hp-pin-code/dashboard.html:324 | Borrar es definitivo y sin recuperación; V8 manda a la papelera, se recupera o se borra para siempre (con su PIN) | improve | yes | modules/printer-pins/src/api.ts:304 |  | implemented |
| PP-225 | public/printer-hp-pin-code/dashboard.html:238 | La plantilla se edita y se guarda directo; V8 tiene borrador y publicada: solo se envía la publicada | improve | yes | modules/printer-pins/src/api.ts:604 |  | implemented |
| PP-226 | public/printer-hp-pin-code/dashboard.html:70 | Los PIN se guardan cifrados por organización y solo se leen al mostrarlos o enviarlos (V7 los guarda en claro en la base) | improve | eng | modules/printer-pins/src/store.ts:26 | | implemented |
| PP-227 | public/printer-hp-pin-code/dashboard.html:70 | Todo dato lleva la organización; dos organizaciones no ven ni repiten PIN, correos ni usuarios entre sí | improve | eng | modules/printer-pins/src/schema.ts:20 | | implemented |
| PP-228 | public/printer-hp-pin-code/dashboard.html:70 | El permiso printers.manage se da por grupos de usuarios (ADR 0018) en vez de solo al rol administrador; falta conectarlo a los grupos cuando la plataforma los tenga | improve | eng | modules/printer-pins/src/manifest.ts:6 | | decided |
| PP-229 | public/printer-hp-pin-code/dashboard.html:70 | Dos personas editan a la vez: V7 gana el último guardado; V8 avisa y obliga a abrir de nuevo | improve | eng | modules/printer-pins/src/api.ts:228 | | implemented |
| PP-230 | public/printer-hp-pin-code/dashboard.html:70 | Seleccionar "todas las N que coinciden" con el filtro, también las de otras páginas; V7 solo las cargadas | improve | eng | modules/printer-pins/src/web/people.tsx:66 | | implemented |
| PP-231 | public/printer-hp-pin-code/dashboard.html:70 | Fecha del último correo y de la última exportación en la ficha de la persona | improve | eng | modules/printer-pins/src/web/person.tsx:85 | | implemented |
| PP-232 | public/printer-hp-pin-code/css/printer-hp-pin-code.css:620 | Diseño que se adapta a pantalla pequeña y tabla con columnas fijas; V8 usa los componentes de la plataforma (modo claro y oscuro, móvil, teclado) | improve | eng | modules/printer-pins/src/web/people.tsx:1 | | implemented |
