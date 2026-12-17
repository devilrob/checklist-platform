# Function ledger: KB

Process: docs/process/PORTING.md. Verify with `node tools/ledger.mjs check <this file>`.

## Files

| File | Lines | Read ranges | State |
|---|---|---|---|
| kb/backend/kb.attachments.js | 373 | 1-373 | read |
| kb/backend/kb.audit.js | 66 | 1-66 | read |
| kb/backend/kb.routes.js | 38 | 1-38 | read |
| kb/backend/kb.service.js | 323 | 1-323 | read |
| kb/backend/kb.storage.js | 167 | 1-167 | read |
| public/kb/kb.js | 964 | | unread |
| public/kb/kb.templates.html | 138 | | unread |
| public/kb/kb.css | 504 | | unread |
| test/kb.test.js | 930 | | unread |
| test/v7-lot11-kb.test.js | 215 | | unread |

## Functions

| ID | V7 (file:line) | What it does | Decision | Approved | V8 | Test | Status |
|---|---|---|---|---|---|---|---|
| KB-001 | kb/backend/kb.attachments.js:32 | `extensionOf`: saca la extensión en minúsculas del nombre | keep | eng | packages/core/src/file-types.ts:32 |  | implemented |
| KB-002 | kb/backend/kb.attachments.js:36 | `contentMatchesType`: comprueba que los primeros bytes correspondan a la extensión (imágenes, PDF, Office, zip, OLE; los de texto no se comprueban) | keep | eng | packages/core/src/file-types.ts:37 |  | implemented |
| KB-003 | kb/backend/kb.attachments.js:46 | `storedBytes`: suma los bytes guardados en la carpeta de archivos para la cuota de 2 GB (KB_MAX_TOTAL_BYTES) y rechaza con 413 storage_quota_exceeded; V8 no tiene cuota | improve | ask |  |  | read |
| KB-004 | kb/backend/kb.attachments.js:52 | `rejection`: crea un error con estado y código para el middleware de multer; NestJS ya lanza excepciones con código | drop | eng |  |  | dropped |
| KB-005 | kb/backend/kb.attachments.js:78 | `sha256File`: calcula el SHA-256 del archivo para evitar duplicados | keep | eng | modules/knowledge-base/src/store.ts:18 |  | implemented |
| KB-006 | kb/backend/kb.attachments.js:88 | `removeUploaded`: borra del disco lo subido si falla la validación; V8 recibe el archivo en memoria y no escribe nada si lo rechaza | drop | eng |  |  | dropped |
| KB-007 | kb/backend/kb.attachments.js:92 | `checkUploaded`: revisa tipo de contenido de cada archivo subido (400 file_content_mismatch); la cuota va en KB-003 | keep | eng | modules/knowledge-base/src/api.ts:431 |  | implemented |
| KB-008 | kb/backend/kb.attachments.js:98 | `handleUpload`: sube hasta 12 archivos, deduplica por hash (si ya existe reutiliza el guardado o lo repone si se perdió), audita kb.file.upload; V8 sube uno por petición y deduplica por organización | keep | eng | modules/knowledge-base/src/api.ts:424 |  | implemented |
| KB-009 | kb/backend/kb.attachments.js:147 | `uploadErrorMiddleware`: traduce errores de subida: tipo no permitido 400, tamaño excedido 413 (25 MB) | keep | eng | modules/knowledge-base/src/api.ts:428 |  | implemented |
| KB-010 | kb/backend/kb.attachments.js:158 | `moveToTrash`: mueve el archivo a una carpeta de papelera que nadie puede ver ni recuperar desde la aplicación; en V8 un archivo en uso (artículo o versión anterior) no se borra y uno sin uso se elimina a los 7 días | drop | eng |  |  | dropped |
| KB-011 | kb/backend/kb.attachments.js:177 | `handleFileDelete`: borra un archivo: 409 in_use si otro artículo lo usa, salvo force=1 que lo quita de todos; V8 siempre rechaza si está en uso y se quita editando el artículo | keep | eng | modules/knowledge-base/src/api.ts:485 |  | implemented |
| KB-012 | kb/backend/kb.attachments.js:216 | `handleFileDisplayRename`: cambia el nombre visible del archivo en uno o en todos los artículos; V8 guarda el nombre por artículo y se cambia al guardarlo | keep | eng | modules/knowledge-base/src/store.ts:29 |  | implemented |
| KB-013 | kb/backend/kb.attachments.js:253 | `handleAttach`: adjunta un archivo ya subido a otro artículo (opcionalmente quitándolo del origen), 409 si ya estaba; V8 lo hace al guardar el artículo con la lista de archivos de la biblioteca | keep | eng | modules/knowledge-base/src/store.ts:29 |  | implemented |
| KB-014 | kb/backend/kb.attachments.js:312 | `handleFilesList`: lista los archivos con tamaño, tipo, hash y artículos que los usan; V8 con búsqueda por nombre y límite de 100 | keep | eng | modules/knowledge-base/src/api.ts:441 |  | implemented |
| KB-015 | kb/backend/kb.audit.js:6 | `safeString`: limpia textos para el registro; la auditoría de V8 pasa por Zod y nunca guarda valores sensibles | drop | eng |  |  | dropped |
| KB-016 | kb/backend/kb.audit.js:14 | `articleSummary`: resumen del artículo para la auditoría (id, título, categoría) | keep | eng | modules/knowledge-base/src/api.ts:356 |  | implemented |
| KB-017 | kb/backend/kb.audit.js:24 | `fileSummary`: resumen del archivo para la auditoría (nombre, tamaño, tipo) | keep | eng | modules/knowledge-base/src/api.ts:437 |  | implemented |
| KB-018 | kb/backend/kb.audit.js:35 | `record`: registra una acción de KB en la auditoría sin romper la petición si falla | keep | eng | modules/knowledge-base/src/api.ts:356 |  | implemented |
| KB-019 | kb/backend/kb.audit.js:55 | `fail`: responde error interno solo con código y requestId y lo registra | keep | eng | apps/api/src/errors.ts:8 |  | implemented |
| KB-020 | kb/backend/kb.routes.js:22 | `POST /upload`: POST /upload (admin) sube archivos | keep | eng | modules/knowledge-base/src/api.ts:424 |  | implemented |
| KB-021 | kb/backend/kb.routes.js:26 | `DELETE /file/: DELETE /file/:name (admin) | keep | eng | modules/knowledge-base/src/api.ts:485 |  | implemented |
| KB-022 | kb/backend/kb.routes.js:27 | `PATCH /file/: PATCH /file/:name (admin) renombra el nombre visible | keep | eng | modules/knowledge-base/src/store.ts:29 |  | implemented |
| KB-023 | kb/backend/kb.routes.js:28 | `POST /attach`: POST /attach (admin) | keep | eng | modules/knowledge-base/src/store.ts:29 |  | implemented |
| KB-024 | kb/backend/kb.routes.js:29 | `GET /files`: GET /files (admin) | keep | eng | modules/knowledge-base/src/api.ts:441 |  | implemented |
| KB-025 | kb/backend/kb.routes.js:31 | `GET /search`: GET /search: filtros, texto y paginación (10 por página hasta 200) | keep | eng | modules/knowledge-base/src/api.ts:84 |  | implemented |
| KB-026 | kb/backend/kb.routes.js:32 | `GET /`: GET /: lista todos los artículos sin paginar; V8 pagina siempre | drop | eng |  |  | dropped |
| KB-027 | kb/backend/kb.routes.js:33 | `GET /: GET /:id: devuelve un artículo; V8 oculta borradores a quien solo lee | keep | eng | modules/knowledge-base/src/api.ts:131 |  | implemented |
| KB-028 | kb/backend/kb.routes.js:34 | `POST /`: POST / (admin) crea un artículo | keep | eng | modules/knowledge-base/src/api.ts:157 |  | implemented |
| KB-029 | kb/backend/kb.routes.js:35 | `PUT /: PUT /:id (admin) actualiza | keep | eng | modules/knowledge-base/src/api.ts:175 |  | implemented |
| KB-030 | kb/backend/kb.routes.js:36 | `DELETE /: DELETE /:id (admin) borra con copia en papelera | keep | eng | modules/knowledge-base/src/api.ts:207 |  | implemented |
| KB-031 | kb/backend/kb.service.js:15 | `makeSnippet`: arma el extracto de la lista alrededor de la palabra buscada | keep | eng | modules/knowledge-base/src/api.ts:63 |  | implemented |
| KB-032 | kb/backend/kb.service.js:26 | `now`: hora actual | drop | eng |  |  | dropped |
| KB-033 | kb/backend/kb.service.js:28 | `sanitizeTitle`: recorta el título a 500 caracteres y lo guarda como texto; se escapa al mostrar | keep | eng | modules/knowledge-base/src/article.ts:17 |  | implemented |
| KB-034 | kb/backend/kb.service.js:31 | `getRequestOwner`: el autor queda como nombre o correo de quien guarda; V8 guarda el correo como autor y último editor | keep | eng | modules/knowledge-base/src/api.ts:165 |  | implemented |
| KB-035 | kb/backend/kb.service.js:37 | `mapForList`: forma de cada fila de la lista: título, extracto, etiquetas, fechas, categoría, sistema, gravedad, revisión | keep | eng | modules/knowledge-base/src/api.ts:124 |  | implemented |
| KB-036 | kb/backend/kb.service.js:57 | `uniqueAttachments`: quita archivos repetidos de un artículo | keep | eng | modules/knowledge-base/src/store.ts:29 |  | implemented |
| KB-037 | kb/backend/kb.service.js:67 | `articleFromBody`: arma el artículo desde el cuerpo: título, etiquetas, problema, solución, contenido, archivos y metadatos | keep | eng | modules/knowledge-base/src/article.ts:16 |  | implemented |
| KB-038 | kb/backend/kb.service.js:80 | `changedFields`: lista de campos cambiados para la auditoría; V8 guarda una versión completa del artículo y se puede restaurar | keep | eng | modules/knowledge-base/src/store.ts:44 |  | implemented |
| KB-039 | kb/backend/kb.service.js:85 | `equalsIgnoreCase`: ayudante interno de V7 para JSON o textos; en V8 lo hacen Zod y PostgreSQL | drop | eng |  |  | dropped |
| KB-040 | kb/backend/kb.service.js:90 | `applyFilters`: filtros por etiqueta, categoría, subcategoría, estado de revisión, gravedad y prioridad; V8 filtra por categoría con sus subcategorías, sistema, gravedad, estado, etiqueta y revisión vencida (prioridad, ver KB-057) | keep | eng | modules/knowledge-base/src/api.ts:84 |  | implemented |
| KB-041 | kb/backend/kb.service.js:109 | `wholeNumber`: ayudante interno de V7 para JSON o textos; en V8 lo hacen Zod y PostgreSQL | drop | eng |  |  | dropped |
| KB-042 | kb/backend/kb.service.js:116 | `searchArticles`: busca con Fuse.js: cada palabra debe aparecer en algún campo, con ponderación; V8 usa PostgreSQL con pg_trgm: todas las palabras, tolera errores de escritura e ignora acentos | keep | eng | modules/knowledge-base/src/api.ts:84 |  | implemented |
| KB-043 | kb/backend/kb.service.js:154 | `handleSearch`: GET /search paginado y ordenado por fecha o relevancia; V8 tiene páginas de 20 y orden por relevancia, fecha o vistas | keep | eng | modules/knowledge-base/src/api.ts:84 |  | implemented |
| KB-044 | kb/backend/kb.service.js:183 | `handleListAll`: GET / sin paginar | keep | eng | modules/knowledge-base/src/api.ts:84 |  | implemented |
| KB-045 | kb/backend/kb.service.js:189 | `handleGetOne`: lee un artículo por id, 404 si no existe | keep | eng | modules/knowledge-base/src/api.ts:131 |  | implemented |
| KB-046 | kb/backend/kb.service.js:201 | `handleCreate`: crea con título obligatorio, id nuevo y dueño; audita | keep | eng | modules/knowledge-base/src/api.ts:157 |  | implemented |
| KB-047 | kb/backend/kb.service.js:235 | `handleUpdate`: actualiza solo los campos enviados y rechaza con 409 si alguien guardó antes (baseUpdatedAt), salvo overwrite; V8 compara el número de versión y guarda la anterior | keep | eng | modules/knowledge-base/src/api.ts:175 |  | implemented |
| KB-048 | kb/backend/kb.service.js:239 | `sent`: revisa si el cuerpo trajo un campo; V8 reemplaza el artículo completo | drop | eng |  |  | dropped |
| KB-049 | kb/backend/kb.service.js:281 | `handleDelete`: borra un artículo guardando antes una copia en carpeta; opcional borrar sus archivos si nadie más los usa; V8 lo manda a una papelera de base de datos que se puede restaurar y vaciar | keep | eng | modules/knowledge-base/src/api.ts:207 |  | implemented |
| KB-050 | kb/backend/kb.storage.js:18 | `cleanText`: ayudante interno de V7 para JSON o textos; en V8 lo hacen Zod y PostgreSQL | drop | eng |  |  | dropped |
| KB-051 | kb/backend/kb.storage.js:26 | `enumValue`: ayudante interno de V7 para JSON o textos; en V8 lo hacen Zod y PostgreSQL | drop | eng |  |  | dropped |
| KB-052 | kb/backend/kb.storage.js:35 | `normalizeDateMs`: convierte la fecha de revisión; V8 guarda el día y calcula el vencimiento por meses | keep | eng | modules/knowledge-base/src/store.ts:76 |  | implemented |
| KB-053 | kb/backend/kb.storage.js:44 | `isSafeName`: valida el nombre de archivo; V8 identifica los archivos por id y limpia el nombre al subirlos | drop | eng |  |  | dropped |
| KB-054 | kb/backend/kb.storage.js:51 | `kbAttachmentUrl`: URL de descarga del archivo | keep | eng | modules/knowledge-base/src/article.ts:114 |  | implemented |
| KB-055 | kb/backend/kb.storage.js:55 | `normalizeAttachment`: normaliza adjuntos guardados dentro del JSON del artículo; V8 los guarda en una tabla | drop | eng |  |  | dropped |
| KB-056 | kb/backend/kb.storage.js:68 | `normalizeAttachments`: normaliza adjuntos guardados dentro del JSON del artículo; V8 los guarda en una tabla | drop | eng |  |  | dropped |
| KB-057 | kb/backend/kb.storage.js:72 | `normalizeMetadata`: normaliza metadatos: categoría y subcategoría en texto libre, dueño, sistema, gravedad, prioridad (Low a Urgent), fecha de revisión y estado de revisión escrito a mano; V8 usa categorías y sistemas administrados, gravedad y revisión por meses con vencimiento calculado, sin prioridad ni dueño aparte | improve | ask |  |  | read |
| KB-058 | kb/backend/kb.storage.js:88 | `readableTitle`: decodifica títulos viejos guardados como HTML escapado; V8 lo hace solo al importar | keep | eng | modules/knowledge-base/src/import.ts:46 |  | implemented |
| KB-059 | kb/backend/kb.storage.js:94 | `trashArticle`: guarda una copia del artículo borrado para poder recuperarlo a mano; V8 tiene papelera con restaurar y eliminar para siempre | keep | eng | modules/knowledge-base/src/api.ts:298 |  | implemented |
| KB-060 | kb/backend/kb.storage.js:102 | `normalizeArticle`: ayudante interno de V7 para JSON o textos; en V8 lo hacen Zod y PostgreSQL | drop | eng |  |  | dropped |
| KB-061 | kb/backend/kb.storage.js:114 | `readKb`: ayudante interno de V7 para JSON o textos; en V8 lo hacen Zod y PostgreSQL | drop | eng |  |  | dropped |
| KB-062 | kb/backend/kb.storage.js:118 | `readKbRaw`: ayudante interno de V7 para JSON o textos; en V8 lo hacen Zod y PostgreSQL | drop | eng |  |  | dropped |
| KB-063 | kb/backend/kb.storage.js:122 | `writeKb`: ayudante interno de V7 para JSON o textos; en V8 lo hacen Zod y PostgreSQL | drop | eng |  |  | dropped |
| KB-064 | kb/backend/kb.storage.js:123 | `readFileIndex`: ayudante interno de V7 para JSON o textos; en V8 lo hacen Zod y PostgreSQL | drop | eng |  |  | dropped |
| KB-065 | kb/backend/kb.storage.js:124 | `writeFileIndex`: ayudante interno de V7 para JSON o textos; en V8 lo hacen Zod y PostgreSQL | drop | eng |  |  | dropped |
| KB-066 | kb/backend/kb.storage.js:126 | `isFileReferenced`: dice si otro artículo usa un archivo | keep | eng | modules/knowledge-base/src/api.ts:485 |  | implemented |
| KB-067 | kb/backend/kb.storage.js:133 | `findRefsOf`: lista los artículos que usan un archivo | keep | eng | modules/knowledge-base/src/api.ts:441 |  | implemented |
| KB-068 | public/kb/kb.js:19 | `renderKB` | | | | | unread |
| KB-069 | public/kb/kb.js:34 | `kbMarkdownFallback` | | | | | unread |
| KB-070 | public/kb/kb.js:42 | `kbMarkdownGlobals` | | | | | unread |
| KB-071 | public/kb/kb.js:49 | `kbMarkdownToHtml` | | | | | unread |
| KB-072 | public/kb/kb.js:69 | `dedupeCaseInsensitiveSorted` | | | | | unread |
| KB-073 | public/kb/kb.js:93 | `__renderKBImpl` | | | | | unread |
| KB-074 | public/kb/kb.js:154 | `kbSearch` | | | | | unread |
| KB-075 | public/kb/kb.js:163 | `kbGet` | | | | | unread |
| KB-076 | public/kb/kb.js:164 | `kbCreate` | | | | | unread |
| KB-077 | public/kb/kb.js:168 | `kbUpdate` | | | | | unread |
| KB-078 | public/kb/kb.js:173 | `kbDelete` | | | | | unread |
| KB-079 | public/kb/kb.js:177 | `kbListAll` | | | | | unread |
| KB-080 | public/kb/kb.js:180 | `uploadAttachments` | | | | | unread |
| KB-081 | public/kb/kb.js:186 | `kbFileDelete` | | | | | unread |
| KB-082 | public/kb/kb.js:196 | `kbFileDisplayRename` | | | | | unread |
| KB-083 | public/kb/kb.js:202 | `kbFilesList` | | | | | unread |
| KB-084 | public/kb/kb.js:205 | `kbAttachExisting` | | | | | unread |
| KB-085 | public/kb/kb.js:212 | `mdToHtml` | | | | | unread |
| KB-086 | public/kb/kb.js:214 | `slugClass` | | | | | unread |
| KB-087 | public/kb/kb.js:217 | `metaPill` | | | | | unread |
| KB-088 | public/kb/kb.js:224 | `tagPill` | | | | | unread |
| KB-089 | public/kb/kb.js:228 | `formatDateInput` | | | | | unread |
| KB-090 | public/kb/kb.js:234 | `dateInputMs` | | | | | unread |
| KB-091 | public/kb/kb.js:239 | `formatDay` | | | | | unread |
| KB-092 | public/kb/kb.js:243 | `setSelectOptions` | | | | | unread |
| KB-093 | public/kb/kb.js:259 | `setDatalistOptions` | | | | | unread |
| KB-094 | public/kb/kb.js:273 | `populateMetadataDatalists` | | | | | unread |
| KB-095 | public/kb/kb.js:279 | `showKbModal` | | | | | unread |
| KB-096 | public/kb/kb.js:311 | `close` | | | | | unread |
| KB-097 | public/kb/kb.js:318 | `fail` | | | | | unread |
| KB-098 | public/kb/kb.js:323 | `submit` | | | | | unread |
| KB-099 | public/kb/kb.js:340 | `onKey` | | | | | unread |
| KB-100 | public/kb/kb.js:351 | `showKbConfirm` | | | | | unread |
| KB-101 | public/kb/kb.js:352 | `showKbPrompt` | | | | | unread |
| KB-102 | public/kb/kb.js:355 | `discardUploads` | | | | | unread |
| KB-103 | public/kb/kb.js:359 | `discardPendingUploads` | | | | | unread |
| KB-104 | public/kb/kb.js:365 | `focusKbView` | | | | | unread |
| KB-105 | public/kb/kb.js:367 | `scrollPanel` | | | | | unread |
| KB-106 | public/kb/kb.js:380 | `renderEmptyState` | | | | | unread |
| KB-107 | public/kb/kb.js:395 | `loadTags` | | | | | unread |
| KB-108 | public/kb/kb.js:432 | `renderList` | | | | | unread |
| KB-109 | public/kb/kb.js:485 | `showArticle` | | | | | unread |
| KB-110 | public/kb/kb.js:574 | `openFilesModal` | | | | | unread |
| KB-111 | public/kb/kb.js:586 | `sizeFmt` | | | | | unread |
| KB-112 | public/kb/kb.js:588 | `renderRows` | | | | | unread |
| KB-113 | public/kb/kb.js:663 | `refresh` | | | | | unread |
| KB-114 | public/kb/kb.js:681 | `openEditor` | | | | | unread |
| KB-115 | public/kb/kb.js:773 | `openFilesModal` | | | | | unread |
| KB-116 | public/kb/kb.js:792 | `renderAttachPreviews` | | | | | unread |
| KB-117 | public/kb/kb.js:905 | `saved` | | | | | unread |
| KB-118 | public/kb/kb.js:913 | `failed` | | | | | unread |
| KB-119 | public/kb/kb.js:944 | `openLightbox` | | | | | unread |
| KB-120 | public/kb/kb.js:948 | `close` | | | | | unread |
| KB-121 | test/kb.test.js:23 | `loadServerApp` | | | | | unread |
| KB-122 | test/kb.test.js:31 | `wrapWithUser` | | | | | unread |
| KB-123 | test/kb.test.js:42 | `withServer` | | | | | unread |
| KB-124 | test/kb.test.js:49 | `cookieFrom` | | | | | unread |
| KB-125 | test/kb.test.js:54 | `csrfFor` | | | | | unread |
| KB-126 | test/kb.test.js:218 | `createOne` | | | | | unread |
| KB-127 | test/kb.test.js:808 | `norm` | | | | | unread |
| KB-128 | test/kb.test.js:858 | `loadKbMarkdownContext` | | | | | unread |
| KB-129 | test/kb.test.js:866 | `fetch` | | | | | unread |
| KB-130 | test/kb.test.js:868 | `then` | | | | | unread |
| KB-131 | test/kb.test.js:870 | `then` | | | | | unread |
| KB-132 | test/kb.test.js:900 | `parse` | | | | | unread |
| KB-133 | test/kb.test.js:908 | `sanitize` | | | | | unread |
| KB-134 | test/v7-lot11-kb.test.js:16 | `read` | | | | | unread |
| KB-135 | test/v7-lot11-kb.test.js:20 | `loadServerApp` | | | | | unread |
| KB-136 | test/v7-lot11-kb.test.js:28 | `withKb` | | | | | unread |
| KB-137 | test/v7-lot11-kb.test.js:40 | `call` | | | | | unread |
| KB-138 | test/v7-lot11-kb.test.js:57 | `files` | | | | | unread |
| KB-139 | test/v7-lot11-kb.test.js:63 | `upload` | | | | | unread |
