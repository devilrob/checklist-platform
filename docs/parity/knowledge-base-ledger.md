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
| public/kb/kb.js | 964 | 1-964 | read |
| public/kb/kb.templates.html | 138 | 1-138 | read |
| public/kb/kb.css | 504 | 1-504 | read |
| test/kb.test.js | 930 | 1-930 | read |
| test/v7-lot11-kb.test.js | 215 | 1-215 | read |

## Functions

| ID | V7 (file:line) | What it does | Decision | Approved | V8 | Test | Status |
|---|---|---|---|---|---|---|---|
| KB-001 | kb/backend/kb.attachments.js:32 | `extensionOf`: saca la extensión en minúsculas del nombre | keep | eng | packages/core/src/file-types.ts:32 |  | implemented |
| KB-002 | kb/backend/kb.attachments.js:36 | `contentMatchesType`: comprueba que los primeros bytes correspondan a la extensión (imágenes, PDF, Office, zip, OLE; los de texto no se comprueban) | keep | eng | packages/core/src/file-types.ts:37 |  | implemented |
| KB-003 | kb/backend/kb.attachments.js:46 | `storedBytes`: suma los bytes guardados para la cuota de 2 GB (KB_MAX_UPLOAD y KB_MAX_TOTAL_BYTES) y rechaza con 413 storage_quota_exceeded; V8 no tiene cuota: se agrega una cuota por organización ajustable | improve | eng | modules/knowledge-base/src/api.ts:561 | apps/api/test/knowledge.test.ts:188 | tested |
| KB-004 | kb/backend/kb.attachments.js:52 | `rejection`: crea un error con estado y código para el middleware de multer; NestJS ya lanza excepciones con código | drop | eng |  |  | dropped |
| KB-005 | kb/backend/kb.attachments.js:78 | `sha256File`: calcula el SHA-256 del archivo para evitar duplicados | keep | eng | modules/knowledge-base/src/store.ts:18 |  | implemented |
| KB-006 | kb/backend/kb.attachments.js:88 | `removeUploaded`: borra del disco lo subido si falla la validación; V8 recibe el archivo en memoria y no escribe nada si lo rechaza | drop | eng |  |  | dropped |
| KB-007 | kb/backend/kb.attachments.js:92 | `checkUploaded`: revisa tipo de contenido de cada archivo subido (400 file_content_mismatch); la cuota va en KB-003 | keep | eng | modules/knowledge-base/src/api.ts:534 |  | implemented |
| KB-008 | kb/backend/kb.attachments.js:98 | `handleUpload`: sube hasta 12 archivos, deduplica por hash (si ya existe reutiliza el guardado o lo repone si se perdió), audita kb.file.upload; V8 sube uno por petición y deduplica por organización | keep | eng | modules/knowledge-base/src/api.ts:519 |  | implemented |
| KB-009 | kb/backend/kb.attachments.js:147 | `uploadErrorMiddleware`: traduce errores de subida: tipo no permitido 400, tamaño excedido 413 (25 MB) | keep | eng | modules/knowledge-base/src/api.ts:418 |  | implemented |
| KB-010 | kb/backend/kb.attachments.js:158 | `moveToTrash`: mueve el archivo a una carpeta de papelera que nadie puede ver ni recuperar desde la aplicación; en V8 un archivo en uso (artículo o versión anterior) no se borra y uno sin uso se elimina a los 7 días | drop | eng |  |  | dropped |
| KB-011 | kb/backend/kb.attachments.js:177 | `handleFileDelete`: borra un archivo: 409 in_use si otro artículo lo usa, salvo force=1 que lo quita de todos; V8 siempre rechaza si está en uso y se quita editando el artículo | keep | eng | modules/knowledge-base/src/api.ts:641 |  | implemented |
| KB-012 | kb/backend/kb.attachments.js:216 | `handleFileDisplayRename`: cambia el nombre visible del archivo en uno o en todos los artículos; V8 guarda el nombre por artículo y se cambia al guardarlo | keep | eng | modules/knowledge-base/src/store.ts:29 |  | implemented |
| KB-013 | kb/backend/kb.attachments.js:253 | `handleAttach`: adjunta un archivo ya subido a otro artículo (opcionalmente quitándolo del origen), 409 si ya estaba; V8 lo hace al guardar el artículo con la lista de archivos de la biblioteca | keep | eng | modules/knowledge-base/src/store.ts:29 |  | implemented |
| KB-014 | kb/backend/kb.attachments.js:312 | `handleFilesList`: lista los archivos con tamaño, tipo, hash y artículos que los usan; V8 con búsqueda por nombre y límite de 100 | keep | eng | modules/knowledge-base/src/api.ts:536 |  | implemented |
| KB-015 | kb/backend/kb.audit.js:6 | `safeString`: limpia textos para el registro; la auditoría de V8 pasa por Zod y nunca guarda valores sensibles | drop | eng |  |  | dropped |
| KB-016 | kb/backend/kb.audit.js:14 | `articleSummary`: resumen del artículo para la auditoría (id, título, categoría) | keep | eng | modules/knowledge-base/src/api.ts:360 |  | implemented |
| KB-017 | kb/backend/kb.audit.js:24 | `fileSummary`: resumen del archivo para la auditoría (nombre, tamaño, tipo) | keep | eng | modules/knowledge-base/src/api.ts:484 |  | implemented |
| KB-018 | kb/backend/kb.audit.js:35 | `record`: registra una acción de KB en la auditoría sin romper la petición si falla | keep | eng | modules/knowledge-base/src/api.ts:360 |  | implemented |
| KB-019 | kb/backend/kb.audit.js:55 | `fail`: responde error interno solo con código y requestId y lo registra | keep | eng | apps/api/src/errors.ts:8 |  | implemented |
| KB-020 | kb/backend/kb.routes.js:22 | `POST /upload`: POST /upload (admin) sube archivos | keep | eng | modules/knowledge-base/src/api.ts:519 |  | implemented |
| KB-021 | kb/backend/kb.routes.js:26 | `DELETE /file/: DELETE /file/:name (admin) | keep | eng | modules/knowledge-base/src/api.ts:641 |  | implemented |
| KB-022 | kb/backend/kb.routes.js:27 | `PATCH /file/: PATCH /file/:name (admin) renombra el nombre visible | keep | eng | modules/knowledge-base/src/store.ts:29 |  | implemented |
| KB-023 | kb/backend/kb.routes.js:28 | `POST /attach`: POST /attach (admin) | keep | eng | modules/knowledge-base/src/store.ts:29 |  | implemented |
| KB-024 | kb/backend/kb.routes.js:29 | `GET /files`: GET /files (admin) | keep | eng | modules/knowledge-base/src/api.ts:536 |  | implemented |
| KB-025 | kb/backend/kb.routes.js:31 | `GET /search`: GET /search: filtros, texto y paginación (10 por página hasta 200) | keep | eng | modules/knowledge-base/src/api.ts:101 |  | implemented |
| KB-026 | kb/backend/kb.routes.js:32 | `GET /`: GET /: lista todos los artículos sin paginar; V8 pagina siempre | drop | eng |  |  | dropped |
| KB-027 | kb/backend/kb.routes.js:33 | `GET /: GET /:id: devuelve un artículo; V8 oculta borradores a quien solo lee | keep | eng | modules/knowledge-base/src/api.ts:153 |  | implemented |
| KB-028 | kb/backend/kb.routes.js:34 | `POST /`: POST / (admin) crea un artículo | keep | eng | modules/knowledge-base/src/api.ts:153 |  | implemented |
| KB-029 | kb/backend/kb.routes.js:35 | `PUT /: PUT /:id (admin) actualiza | keep | eng | modules/knowledge-base/src/api.ts:222 |  | implemented |
| KB-030 | kb/backend/kb.routes.js:36 | `DELETE /: DELETE /:id (admin) borra con copia en papelera | keep | eng | modules/knowledge-base/src/api.ts:254 |  | implemented |
| KB-031 | kb/backend/kb.service.js:15 | `makeSnippet`: arma el extracto de la lista alrededor de la palabra buscada | keep | eng | modules/knowledge-base/src/api.ts:75 |  | implemented |
| KB-032 | kb/backend/kb.service.js:26 | `now`: hora actual | drop | eng |  |  | dropped |
| KB-033 | kb/backend/kb.service.js:28 | `sanitizeTitle`: recorta el título a 500 caracteres y lo guarda como texto; se escapa al mostrar | keep | eng | modules/knowledge-base/src/article.ts:27 |  | implemented |
| KB-034 | kb/backend/kb.service.js:31 | `getRequestOwner`: el autor queda como nombre o correo de quien guarda; V8 guarda el correo como autor y último editor | keep | eng | modules/knowledge-base/src/api.ts:211 |  | implemented |
| KB-035 | kb/backend/kb.service.js:37 | `mapForList`: forma de cada fila de la lista: título, extracto, etiquetas, fechas, categoría, sistema, gravedad, revisión | keep | eng | modules/knowledge-base/src/api.ts:146 |  | implemented |
| KB-036 | kb/backend/kb.service.js:57 | `uniqueAttachments`: quita archivos repetidos de un artículo | keep | eng | modules/knowledge-base/src/store.ts:29 |  | implemented |
| KB-037 | kb/backend/kb.service.js:67 | `articleFromBody`: arma el artículo desde el cuerpo: título, etiquetas, problema, solución, contenido, archivos y metadatos | keep | eng | modules/knowledge-base/src/article.ts:26 |  | implemented |
| KB-038 | kb/backend/kb.service.js:80 | `changedFields`: lista de campos cambiados para la auditoría; V8 guarda una versión completa del artículo y se puede restaurar | keep | eng | modules/knowledge-base/src/store.ts:44 |  | implemented |
| KB-039 | kb/backend/kb.service.js:85 | `equalsIgnoreCase`: ayudante interno de V7 para JSON o textos; en V8 lo hacen Zod y PostgreSQL | drop | eng |  |  | dropped |
| KB-040 | kb/backend/kb.service.js:90 | `applyFilters`: filtros por etiqueta, categoría, subcategoría, estado de revisión, gravedad y prioridad; V8 filtra por categoría con sus subcategorías, sistema, gravedad, estado, etiqueta y revisión vencida (prioridad, ver KB-057) | keep | eng | modules/knowledge-base/src/api.ts:101 |  | implemented |
| KB-041 | kb/backend/kb.service.js:109 | `wholeNumber`: ayudante interno de V7 para JSON o textos; en V8 lo hacen Zod y PostgreSQL | drop | eng |  |  | dropped |
| KB-042 | kb/backend/kb.service.js:116 | `searchArticles`: busca con Fuse.js: cada palabra debe aparecer en algún campo, con ponderación; V8 usa PostgreSQL con pg_trgm: todas las palabras, tolera errores de escritura e ignora acentos | keep | eng | modules/knowledge-base/src/api.ts:101 |  | implemented |
| KB-043 | kb/backend/kb.service.js:154 | `handleSearch`: GET /search paginado y ordenado por fecha o relevancia; V8 tiene páginas de 20 y orden por relevancia, fecha o vistas | keep | eng | modules/knowledge-base/src/api.ts:101 |  | implemented |
| KB-044 | kb/backend/kb.service.js:183 | `handleListAll`: GET / sin paginar | keep | eng | modules/knowledge-base/src/api.ts:101 |  | implemented |
| KB-045 | kb/backend/kb.service.js:189 | `handleGetOne`: lee un artículo por id, 404 si no existe | keep | eng | modules/knowledge-base/src/api.ts:153 |  | implemented |
| KB-046 | kb/backend/kb.service.js:201 | `handleCreate`: crea con título obligatorio, id nuevo y dueño; audita | keep | eng | modules/knowledge-base/src/api.ts:153 |  | implemented |
| KB-047 | kb/backend/kb.service.js:235 | `handleUpdate`: actualiza solo los campos enviados y rechaza con 409 si alguien guardó antes (baseUpdatedAt), salvo overwrite; V8 compara el número de versión y guarda la anterior | keep | eng | modules/knowledge-base/src/api.ts:222 |  | implemented |
| KB-048 | kb/backend/kb.service.js:239 | `sent`: revisa si el cuerpo trajo un campo; V8 reemplaza el artículo completo | drop | eng |  |  | dropped |
| KB-049 | kb/backend/kb.service.js:281 | `handleDelete`: borra un artículo guardando antes una copia en carpeta; opcional borrar sus archivos si nadie más los usa; V8 lo manda a una papelera de base de datos que se puede restaurar y vaciar | keep | eng | modules/knowledge-base/src/api.ts:254 |  | implemented |
| KB-050 | kb/backend/kb.storage.js:18 | `cleanText`: ayudante interno de V7 para JSON o textos; en V8 lo hacen Zod y PostgreSQL | drop | eng |  |  | dropped |
| KB-051 | kb/backend/kb.storage.js:26 | `enumValue`: ayudante interno de V7 para JSON o textos; en V8 lo hacen Zod y PostgreSQL | drop | eng |  |  | dropped |
| KB-052 | kb/backend/kb.storage.js:35 | `normalizeDateMs`: convierte la fecha de revisión; V8 guarda el día y calcula el vencimiento por meses | keep | eng | modules/knowledge-base/src/store.ts:82 |  | implemented |
| KB-053 | kb/backend/kb.storage.js:44 | `isSafeName`: valida el nombre de archivo; V8 identifica los archivos por id y limpia el nombre al subirlos | drop | eng |  |  | dropped |
| KB-054 | kb/backend/kb.storage.js:51 | `kbAttachmentUrl`: URL de descarga del archivo | keep | eng | modules/knowledge-base/src/article.ts:149 |  | implemented |
| KB-055 | kb/backend/kb.storage.js:55 | `normalizeAttachment`: normaliza adjuntos guardados dentro del JSON del artículo; V8 los guarda en una tabla | drop | eng |  |  | dropped |
| KB-056 | kb/backend/kb.storage.js:68 | `normalizeAttachments`: normaliza adjuntos guardados dentro del JSON del artículo; V8 los guarda en una tabla | drop | eng |  |  | dropped |
| KB-057 | kb/backend/kb.storage.js:72 | `normalizeMetadata`: normaliza metadatos: categoría y subcategoría en texto libre, sistema, gravedad, prioridad (nunca visible en la pantalla), dueño (lo pone el servidor), fecha de revisión y estado de revisión (Current, Needs Review, Expired) escritos a mano; V8 usa categorías y sistemas administrados, gravedad, y revisión por meses con vencimiento calculado y botón Marcar revisado; la prioridad se elimina y la fecha y el estado de revisión manuales se reemplazan | improve | yes | modules/knowledge-base/src/api.ts:279 |  | implemented |
| KB-058 | kb/backend/kb.storage.js:88 | `readableTitle`: decodifica títulos viejos guardados como HTML escapado; V8 lo hace solo al importar | keep | eng | modules/knowledge-base/src/import.ts:46 |  | implemented |
| KB-059 | kb/backend/kb.storage.js:94 | `trashArticle`: guarda una copia del artículo borrado para poder recuperarlo a mano; V8 tiene papelera con restaurar y eliminar para siempre | keep | eng | modules/knowledge-base/src/api.ts:292 |  | implemented |
| KB-060 | kb/backend/kb.storage.js:102 | `normalizeArticle`: ayudante interno de V7 para JSON o textos; en V8 lo hacen Zod y PostgreSQL | drop | eng |  |  | dropped |
| KB-061 | kb/backend/kb.storage.js:114 | `readKb`: ayudante interno de V7 para JSON o textos; en V8 lo hacen Zod y PostgreSQL | drop | eng |  |  | dropped |
| KB-062 | kb/backend/kb.storage.js:118 | `readKbRaw`: ayudante interno de V7 para JSON o textos; en V8 lo hacen Zod y PostgreSQL | drop | eng |  |  | dropped |
| KB-063 | kb/backend/kb.storage.js:122 | `writeKb`: ayudante interno de V7 para JSON o textos; en V8 lo hacen Zod y PostgreSQL | drop | eng |  |  | dropped |
| KB-064 | kb/backend/kb.storage.js:123 | `readFileIndex`: ayudante interno de V7 para JSON o textos; en V8 lo hacen Zod y PostgreSQL | drop | eng |  |  | dropped |
| KB-065 | kb/backend/kb.storage.js:124 | `writeFileIndex`: ayudante interno de V7 para JSON o textos; en V8 lo hacen Zod y PostgreSQL | drop | eng |  |  | dropped |
| KB-066 | kb/backend/kb.storage.js:126 | `isFileReferenced`: dice si otro artículo usa un archivo | keep | eng | modules/knowledge-base/src/api.ts:641 |  | implemented |
| KB-067 | kb/backend/kb.storage.js:133 | `findRefsOf`: lista los artículos que usan un archivo | keep | eng | modules/knowledge-base/src/api.ts:536 |  | implemented |
| KB-068 | public/kb/kb.js:19 | `renderKB`: pinta la pantalla de KB cuando se abre la pestaña, tras cargar las plantillas HTML | keep | eng | modules/knowledge-base/src/web/list.tsx:49 |  | implemented |
| KB-069 | public/kb/kb.js:34 | `kbMarkdownFallback`: respaldo de Markdown sin librerías cargadas; React importa react-markdown en el paquete | drop | eng |  |  | dropped |
| KB-070 | public/kb/kb.js:42 | `kbMarkdownGlobals`: respaldo de Markdown sin librerías cargadas; React importa react-markdown en el paquete | drop | eng |  |  | dropped |
| KB-071 | public/kb/kb.js:49 | `kbMarkdownToHtml`: convierte Markdown a HTML y lo sanea (solo etiquetas básicas, enlaces http, mailto y tel, sin atributos de datos); V8 no admite HTML crudo, lo muestra como texto | keep | eng | modules/knowledge-base/src/web/common.tsx:64 |  | implemented |
| KB-072 | public/kb/kb.js:69 | `dedupeCaseInsensitiveSorted`: quita repetidos sin distinguir mayúsculas de las sugerencias de categoría y sistema; en V8 son listas administradas | drop | eng |  |  | dropped |
| KB-073 | public/kb/kb.js:93 | `__renderKBImpl`: arma la pantalla: lista con filtros a la izquierda y detalle a la derecha, botón Nuevo solo para administradores; V8 usa páginas para lista, artículo, editor y administración | keep | eng | modules/knowledge-base/src/web/list.tsx:49 |  | implemented |
| KB-074 | public/kb/kb.js:154 | `kbSearch`: pide la búsqueda con texto, etiqueta, categoría, subcategoría y estado de revisión | keep | eng | modules/knowledge-base/src/web/list.tsx:49 |  | implemented |
| KB-075 | public/kb/kb.js:163 | `kbGet`: pide un artículo | keep | eng | modules/knowledge-base/src/web/view.tsx:102 |  | implemented |
| KB-076 | public/kb/kb.js:164 | `kbCreate`: crea o actualiza un artículo; el 409 abre el aviso de que alguien más guardó | keep | eng | modules/knowledge-base/src/web/editor.tsx:184 |  | implemented |
| KB-077 | public/kb/kb.js:168 | `kbUpdate`: crea o actualiza un artículo; el 409 abre el aviso de que alguien más guardó | keep | eng | modules/knowledge-base/src/web/editor.tsx:184 |  | implemented |
| KB-078 | public/kb/kb.js:173 | `kbDelete`: borra un artículo, con opción de borrar sus archivos sin uso | keep | eng | modules/knowledge-base/src/web/view.tsx:119 |  | implemented |
| KB-079 | public/kb/kb.js:177 | `kbListAll`: pide todos los artículos para llenar los filtros; V8 devuelve las etiquetas con la lista y las categorías son administradas | drop | eng |  |  | dropped |
| KB-080 | public/kb/kb.js:180 | `uploadAttachments`: sube archivos con FormData y CSRF | keep | eng | modules/knowledge-base/src/web/editor.tsx:81 |  | implemented |
| KB-081 | public/kb/kb.js:186 | `kbFileDelete`: borra un archivo, forzado si hace falta | keep | eng | modules/knowledge-base/src/web/settings.tsx:136 |  | implemented |
| KB-082 | public/kb/kb.js:196 | `kbFileDisplayRename`: renombra el nombre visible de un archivo | keep | eng | modules/knowledge-base/src/web/editor.tsx:81 |  | implemented |
| KB-083 | public/kb/kb.js:202 | `kbFilesList`: pide la biblioteca de archivos | keep | eng | modules/knowledge-base/src/web/editor.tsx:81 |  | implemented |
| KB-084 | public/kb/kb.js:205 | `kbAttachExisting`: adjunta un archivo existente | keep | eng | modules/knowledge-base/src/web/editor.tsx:81 |  | implemented |
| KB-085 | public/kb/kb.js:212 | `mdToHtml`: convierte Markdown a HTML saneado | keep | eng | modules/knowledge-base/src/web/common.tsx:64 |  | implemented |
| KB-086 | public/kb/kb.js:214 | `slugClass`: convierte un valor en clase CSS para colorear etiquetas | drop | eng |  |  | dropped |
| KB-087 | public/kb/kb.js:217 | `metaPill`: etiquetas de metadatos y de etiqueta con el nombre y el valor | keep | eng | modules/knowledge-base/src/web/common.tsx:99 |  | implemented |
| KB-088 | public/kb/kb.js:224 | `tagPill`: etiquetas de metadatos y de etiqueta con el nombre y el valor | keep | eng | modules/knowledge-base/src/web/list.tsx:31 |  | implemented |
| KB-089 | public/kb/kb.js:228 | `formatDateInput`: convierte fechas entre milisegundos y el campo de fecha; V8 guarda el día como texto | drop | eng |  |  | dropped |
| KB-090 | public/kb/kb.js:234 | `dateInputMs`: convierte fechas entre milisegundos y el campo de fecha; V8 guarda el día como texto | drop | eng |  |  | dropped |
| KB-091 | public/kb/kb.js:239 | `formatDay`: muestra la fecha de revisión en formato local | keep | eng | modules/knowledge-base/src/web/common.tsx:32 |  | implemented |
| KB-092 | public/kb/kb.js:243 | `setSelectOptions`: llenan listas desplegables con valores ya usados; V8 usa categorías y sistemas administrados | drop | eng |  |  | dropped |
| KB-093 | public/kb/kb.js:259 | `setDatalistOptions`: llenan listas desplegables con valores ya usados; V8 usa categorías y sistemas administrados | drop | eng |  |  | dropped |
| KB-094 | public/kb/kb.js:273 | `populateMetadataDatalists`: llenan listas desplegables con valores ya usados; V8 usa categorías y sistemas administrados | drop | eng |  |  | dropped |
| KB-095 | public/kb/kb.js:279 | `showKbModal`: diálogo modal con título, mensaje, casilla, texto de confirmación, error y Escape; V8 usa el componente Confirm | keep | eng | packages/ui/src/components.tsx:97 |  | implemented |
| KB-096 | public/kb/kb.js:311 | `close`: diálogo modal con título, mensaje, casilla, texto de confirmación, error y Escape; V8 usa el componente Confirm | keep | eng | packages/ui/src/components.tsx:97 |  | implemented |
| KB-097 | public/kb/kb.js:318 | `fail`: diálogo modal con título, mensaje, casilla, texto de confirmación, error y Escape; V8 usa el componente Confirm | keep | eng | packages/ui/src/components.tsx:97 |  | implemented |
| KB-098 | public/kb/kb.js:323 | `submit`: diálogo modal con título, mensaje, casilla, texto de confirmación, error y Escape; V8 usa el componente Confirm | keep | eng | packages/ui/src/components.tsx:97 |  | implemented |
| KB-099 | public/kb/kb.js:340 | `onKey`: diálogo modal con título, mensaje, casilla, texto de confirmación, error y Escape; V8 usa el componente Confirm | keep | eng | packages/ui/src/components.tsx:97 |  | implemented |
| KB-100 | public/kb/kb.js:351 | `showKbConfirm`: diálogo de confirmación | keep | eng | packages/ui/src/components.tsx:97 |  | implemented |
| KB-101 | public/kb/kb.js:352 | `showKbPrompt`: diálogo que pide un texto, usado para renombrar; V8 lo edita en el propio formulario | drop | eng |  |  | dropped |
| KB-102 | public/kb/kb.js:355 | `discardUploads`: borra los archivos subidos y no guardados al cancelar; V8 los elimina solos una semana después si ningún artículo ni versión los usa | keep | eng | modules/knowledge-base/src/store.ts:64 |  | implemented |
| KB-103 | public/kb/kb.js:359 | `discardPendingUploads`: borra los archivos subidos y no guardados al cancelar; V8 los elimina solos una semana después si ningún artículo ni versión los usa | keep | eng | modules/knowledge-base/src/store.ts:64 |  | implemented |
| KB-104 | public/kb/kb.js:365 | `focusKbView`: desplaza la pantalla al detalle; V8 abre cada cosa en su propia página | drop | eng |  |  | dropped |
| KB-105 | public/kb/kb.js:367 | `scrollPanel`: desplaza la pantalla al detalle; V8 abre cada cosa en su propia página | drop | eng |  |  | dropped |
| KB-106 | public/kb/kb.js:380 | `renderEmptyState`: texto cuando no hay artículos o ninguno coincide | keep | eng | modules/knowledge-base/src/web/list.tsx:49 |  | implemented |
| KB-107 | public/kb/kb.js:395 | `loadTags`: llena los filtros de etiqueta, categoría, subcategoría y revisión desde todos los artículos; V8 devuelve las etiquetas con la lista y las categorías vienen de la administración | keep | eng | modules/knowledge-base/src/api.ts:144 |  | implemented |
| KB-108 | public/kb/kb.js:432 | `renderList`: lista con tarjetas, 10 por página, anterior y siguiente; V8 muestra 20 por página con orden por fecha, relevancia o vistas | keep | eng | modules/knowledge-base/src/web/list.tsx:49 |  | implemented |
| KB-109 | public/kb/kb.js:485 | `showArticle`: muestra el artículo: título, metadatos, etiquetas, imágenes, descargas, problema, solución y notas; V8 añade historial de versiones, votos de utilidad y contador de vistas | keep | eng | modules/knowledge-base/src/web/view.tsx:102 |  | implemented |
| KB-110 | public/kb/kb.js:574 | `openFilesModal`: ventana de archivos de KB con búsqueda, adjuntar, renombrar y borrar | keep | eng | modules/knowledge-base/src/web/settings.tsx:136 |  | implemented |
| KB-111 | public/kb/kb.js:586 | `sizeFmt`: formatea el tamaño del archivo | keep | eng | modules/knowledge-base/src/web/settings.tsx:136 |  | implemented |
| KB-112 | public/kb/kb.js:588 | `renderRows`: pinta la tabla de archivos con nombre, nombre visible, tamaño, tipo y usos | keep | eng | modules/knowledge-base/src/web/settings.tsx:136 |  | implemented |
| KB-113 | public/kb/kb.js:663 | `refresh`: recarga la lista de archivos; TanStack Query la actualiza | drop | eng |  |  | dropped |
| KB-114 | public/kb/kb.js:681 | `openEditor`: abre el editor con barra (negrita, H1, código, vista previa), campos, metadatos y adjuntos; V8 añade cursiva, lista y enlace y vista previa en paralelo | keep | eng | modules/knowledge-base/src/web/editor.tsx:147 |  | implemented |
| KB-115 | public/kb/kb.js:773 | `openFilesModal`: ventana de archivos de KB con búsqueda, adjuntar, renombrar y borrar | keep | eng | modules/knowledge-base/src/web/settings.tsx:136 |  | implemented |
| KB-116 | public/kb/kb.js:792 | `renderAttachPreviews`: vista previa de adjuntos con quitar, renombrar y borrar archivo | keep | eng | modules/knowledge-base/src/web/editor.tsx:81 |  | implemented |
| KB-117 | public/kb/kb.js:905 | `saved`: avisos de guardado y de error al guardar | keep | eng | modules/knowledge-base/src/web/editor.tsx:147 |  | implemented |
| KB-118 | public/kb/kb.js:913 | `failed`: avisos de guardado y de error al guardar | keep | eng | modules/knowledge-base/src/web/editor.tsx:147 |  | implemented |
| KB-119 | public/kb/kb.js:944 | `openLightbox`: ampliar una imagen del artículo en una ventana con Escape; V8 no tiene ampliación | improve | eng | modules/knowledge-base/src/web/view.tsx:13 |  | implemented |
| KB-120 | public/kb/kb.js:948 | `close`: ampliar una imagen del artículo en una ventana con Escape; V8 no tiene ampliación | improve | eng | modules/knowledge-base/src/web/view.tsx:13 |  | implemented |
| KB-121 | test/kb.test.js:23 | `loadServerApp`: prueba de V7: se lee para sacar el comportamiento que protegía, ver filas nuevas | drop | eng |  |  | dropped |
| KB-122 | test/kb.test.js:31 | `wrapWithUser`: prueba de V7: se lee para sacar el comportamiento que protegía, ver filas nuevas | drop | eng |  |  | dropped |
| KB-123 | test/kb.test.js:42 | `withServer`: prueba de V7: se lee para sacar el comportamiento que protegía, ver filas nuevas | drop | eng |  |  | dropped |
| KB-124 | test/kb.test.js:49 | `cookieFrom`: prueba de V7: se lee para sacar el comportamiento que protegía, ver filas nuevas | drop | eng |  |  | dropped |
| KB-125 | test/kb.test.js:54 | `csrfFor`: prueba de V7: se lee para sacar el comportamiento que protegía, ver filas nuevas | drop | eng |  |  | dropped |
| KB-126 | test/kb.test.js:218 | `createOne`: prueba de V7: se lee para sacar el comportamiento que protegía, ver filas nuevas | drop | eng |  |  | dropped |
| KB-127 | test/kb.test.js:808 | `norm`: prueba de V7: se lee para sacar el comportamiento que protegía, ver filas nuevas | drop | eng |  |  | dropped |
| KB-128 | test/kb.test.js:858 | `loadKbMarkdownContext`: prueba de V7: se lee para sacar el comportamiento que protegía, ver filas nuevas | drop | eng |  |  | dropped |
| KB-129 | test/kb.test.js:866 | `fetch`: prueba de V7: se lee para sacar el comportamiento que protegía, ver filas nuevas | drop | eng |  |  | dropped |
| KB-130 | test/kb.test.js:868 | `then`: prueba de V7: se lee para sacar el comportamiento que protegía, ver filas nuevas | drop | eng |  |  | dropped |
| KB-131 | test/kb.test.js:870 | `then`: prueba de V7: se lee para sacar el comportamiento que protegía, ver filas nuevas | drop | eng |  |  | dropped |
| KB-132 | test/kb.test.js:900 | `parse`: prueba de V7: se lee para sacar el comportamiento que protegía, ver filas nuevas | drop | eng |  |  | dropped |
| KB-133 | test/kb.test.js:908 | `sanitize`: prueba de V7: se lee para sacar el comportamiento que protegía, ver filas nuevas | drop | eng |  |  | dropped |
| KB-134 | test/v7-lot11-kb.test.js:16 | `read`: prueba de V7: se lee para sacar el comportamiento que protegía, ver filas nuevas | drop | eng |  |  | dropped |
| KB-135 | test/v7-lot11-kb.test.js:20 | `loadServerApp`: prueba de V7: se lee para sacar el comportamiento que protegía, ver filas nuevas | drop | eng |  |  | dropped |
| KB-136 | test/v7-lot11-kb.test.js:28 | `withKb`: prueba de V7: se lee para sacar el comportamiento que protegía, ver filas nuevas | drop | eng |  |  | dropped |
| KB-137 | test/v7-lot11-kb.test.js:40 | `call`: prueba de V7: se lee para sacar el comportamiento que protegía, ver filas nuevas | drop | eng |  |  | dropped |
| KB-138 | test/v7-lot11-kb.test.js:57 | `files`: prueba de V7: se lee para sacar el comportamiento que protegía, ver filas nuevas | drop | eng |  |  | dropped |
| KB-139 | test/v7-lot11-kb.test.js:63 | `upload`: prueba de V7: se lee para sacar el comportamiento que protegía, ver filas nuevas | drop | eng |  |  | dropped |
| KB-140 | test/kb.test.js:63 | permisos de lectura: fill, viewer y admin leen lista y búsqueda; solo admin crea, edita, borra y gestiona archivos (403 para los demás, 401 sin sesión); V8 reparte kb.read, kb.write, kb.publish y kb.admin por grupos | improve | eng | modules/knowledge-base/src/api.ts:96 |  | implemented |
| KB-141 | test/v7-lot11-kb.test.js:68 | guardado parcial: PUT con solo algunos campos conserva el resto; V8 reemplaza el artículo completo con todos los campos | drop | eng |  |  | dropped |
| KB-142 | test/v7-lot11-kb.test.js:75 | títulos viejos guardados con HTML escapado se decodifican una sola vez al leerlos; V8 lo hace al importar | keep | eng | modules/knowledge-base/src/import.ts:46 |  | implemented |
| KB-143 | test/v7-lot11-kb.test.js:80 | paginación con valores no numéricos (page=abc) sigue listando; V8 usa 0 por defecto | keep | eng | modules/knowledge-base/src/api.ts:101 |  | implemented |
| KB-144 | test/v7-lot11-kb.test.js:87 | la búsqueda exige todas las palabras en cualquier campo y trata operadores como texto | keep | eng | modules/knowledge-base/src/api.ts:101 |  | implemented |
| KB-145 | test/v7-lot11-kb.test.js:97 | un lector solo recibe archivos de KB (no PDF ni ZIP de otros módulos) y los nombres con paréntesis se descargan; V8 sirve cada archivo por id solo si pertenece a un artículo visible | keep | eng | modules/knowledge-base/src/api.ts:611 |  | implemented |
| KB-146 | test/v7-lot11-kb.test.js:109 | un archivo perdido del disco se repone al subir el mismo contenido; V8 guarda el contenido en la base y entra en la copia de seguridad | drop | eng |  |  | dropped |
| KB-147 | test/v7-lot11-kb.test.js:118 | adjuntar el mismo archivo dos veces: 409 already_attached; V8 lo ignora sin error | keep | eng | modules/knowledge-base/src/store.ts:29 |  | implemented |
| KB-148 | test/v7-lot11-kb.test.js:122 | una subida rechazada (tipo o contenido) no deja nada en disco; V8 no escribe en disco | keep | eng | modules/knowledge-base/src/api.ts:534 |  | implemented |
| KB-149 | test/kb.test.js:497 | la auditoría de KB no incluye el cuerpo de los artículos, solo título y estado, y marca éxito o fallo | keep | eng | modules/knowledge-base/src/api.ts:360 |  | implemented |
| KB-150 | test/v7-lot11-kb.test.js:158 | un fallo al guardar queda auditado con el requestId; V8 devuelve el requestId pero no audita el fallo | improve | eng | modules/knowledge-base/src/api.ts:444 |  | implemented |
| KB-151 | test/kb.test.js:560 | 404 al leer, editar o borrar un id que no existe | keep | eng | modules/knowledge-base/src/api.ts:153 |  | implemented |
| KB-152 | test/kb.test.js:74 | toda mutación exige token CSRF | keep | eng | apps/api/src/guard.ts:39 |  | implemented |
| KB-153 | test/kb.test.js:858 | Markdown y sanitizador son locales, sin CDN; se prueba que HTML crudo y javascript: no se ejecutan | keep | eng | modules/knowledge-base/src/web/common.tsx:64 |  | implemented |
| KB-154 | test/v7-lot11-kb.test.js:195 | la fecha de revisión conserva su día en cualquier zona horaria | keep | eng | modules/knowledge-base/src/store.ts:82 |  | implemented |
| KB-155 | public/kb/kb.css:200 | las etiquetas de metadatos no recortan valores largos, llevan descripción emergente y colorean severidad crítica, alta y revisión vencida | improve | eng | modules/knowledge-base/src/web/common.tsx:99 |  | implemented |
| KB-156 | public/kb/kb.css:1 | diseño a dos columnas (lista y detalle) que pasa a una columna en pantallas pequeñas, con tarjetas, tema oscuro y bloques de código | improve | eng | modules/knowledge-base/src/web/list.tsx:31 |  | implemented |
| KB-157 | public/kb/kb.css:430 | estado vacío con icono y botón Crear artículo para quien puede escribir; V8 solo muestra un texto | improve | eng | modules/knowledge-base/src/web/list.tsx:49 |  | implemented |
