# Function ledger: KB

Process: docs/process/PORTING.md. Verify with `node tools/ledger.mjs check <this file>`.

## Files

| File | Lines | Read ranges | State |
|---|---|---|---|
| kb/backend/kb.attachments.js | 373 | | unread |
| kb/backend/kb.audit.js | 66 | | unread |
| kb/backend/kb.routes.js | 38 | | unread |
| kb/backend/kb.service.js | 323 | | unread |
| kb/backend/kb.storage.js | 167 | | unread |
| public/kb/kb.js | 964 | | unread |
| public/kb/kb.templates.html | 138 | | unread |
| public/kb/kb.css | 504 | | unread |
| test/kb.test.js | 930 | | unread |
| test/v7-lot11-kb.test.js | 215 | | unread |

## Functions

| ID | V7 (file:line) | What it does | Decision | Approved | V8 | Test | Status |
|---|---|---|---|---|---|---|---|
| KB-001 | kb/backend/kb.attachments.js:32 | `extensionOf` | | | | | unread |
| KB-002 | kb/backend/kb.attachments.js:36 | `contentMatchesType` | | | | | unread |
| KB-003 | kb/backend/kb.attachments.js:46 | `storedBytes` | | | | | unread |
| KB-004 | kb/backend/kb.attachments.js:52 | `rejection` | | | | | unread |
| KB-005 | kb/backend/kb.attachments.js:78 | `sha256File` | | | | | unread |
| KB-006 | kb/backend/kb.attachments.js:88 | `removeUploaded` | | | | | unread |
| KB-007 | kb/backend/kb.attachments.js:92 | `checkUploaded` | | | | | unread |
| KB-008 | kb/backend/kb.attachments.js:98 | `handleUpload` | | | | | unread |
| KB-009 | kb/backend/kb.attachments.js:147 | `uploadErrorMiddleware` | | | | | unread |
| KB-010 | kb/backend/kb.attachments.js:158 | `moveToTrash` | | | | | unread |
| KB-011 | kb/backend/kb.attachments.js:177 | `handleFileDelete` | | | | | unread |
| KB-012 | kb/backend/kb.attachments.js:216 | `handleFileDisplayRename` | | | | | unread |
| KB-013 | kb/backend/kb.attachments.js:253 | `handleAttach` | | | | | unread |
| KB-014 | kb/backend/kb.attachments.js:312 | `handleFilesList` | | | | | unread |
| KB-015 | kb/backend/kb.audit.js:6 | `safeString` | | | | | unread |
| KB-016 | kb/backend/kb.audit.js:14 | `articleSummary` | | | | | unread |
| KB-017 | kb/backend/kb.audit.js:24 | `fileSummary` | | | | | unread |
| KB-018 | kb/backend/kb.audit.js:35 | `record` | | | | | unread |
| KB-019 | kb/backend/kb.audit.js:55 | `fail` | | | | | unread |
| KB-020 | kb/backend/kb.routes.js:22 | `POST /upload` | | | | | unread |
| KB-021 | kb/backend/kb.routes.js:26 | `DELETE /file/:name` | | | | | unread |
| KB-022 | kb/backend/kb.routes.js:27 | `PATCH /file/:name` | | | | | unread |
| KB-023 | kb/backend/kb.routes.js:28 | `POST /attach` | | | | | unread |
| KB-024 | kb/backend/kb.routes.js:29 | `GET /files` | | | | | unread |
| KB-025 | kb/backend/kb.routes.js:31 | `GET /search` | | | | | unread |
| KB-026 | kb/backend/kb.routes.js:32 | `GET /` | | | | | unread |
| KB-027 | kb/backend/kb.routes.js:33 | `GET /:id` | | | | | unread |
| KB-028 | kb/backend/kb.routes.js:34 | `POST /` | | | | | unread |
| KB-029 | kb/backend/kb.routes.js:35 | `PUT /:id` | | | | | unread |
| KB-030 | kb/backend/kb.routes.js:36 | `DELETE /:id` | | | | | unread |
| KB-031 | kb/backend/kb.service.js:15 | `makeSnippet` | | | | | unread |
| KB-032 | kb/backend/kb.service.js:26 | `now` | | | | | unread |
| KB-033 | kb/backend/kb.service.js:28 | `sanitizeTitle` | | | | | unread |
| KB-034 | kb/backend/kb.service.js:31 | `getRequestOwner` | | | | | unread |
| KB-035 | kb/backend/kb.service.js:37 | `mapForList` | | | | | unread |
| KB-036 | kb/backend/kb.service.js:57 | `uniqueAttachments` | | | | | unread |
| KB-037 | kb/backend/kb.service.js:67 | `articleFromBody` | | | | | unread |
| KB-038 | kb/backend/kb.service.js:80 | `changedFields` | | | | | unread |
| KB-039 | kb/backend/kb.service.js:85 | `equalsIgnoreCase` | | | | | unread |
| KB-040 | kb/backend/kb.service.js:90 | `applyFilters` | | | | | unread |
| KB-041 | kb/backend/kb.service.js:109 | `wholeNumber` | | | | | unread |
| KB-042 | kb/backend/kb.service.js:116 | `searchArticles` | | | | | unread |
| KB-043 | kb/backend/kb.service.js:154 | `handleSearch` | | | | | unread |
| KB-044 | kb/backend/kb.service.js:183 | `handleListAll` | | | | | unread |
| KB-045 | kb/backend/kb.service.js:189 | `handleGetOne` | | | | | unread |
| KB-046 | kb/backend/kb.service.js:201 | `handleCreate` | | | | | unread |
| KB-047 | kb/backend/kb.service.js:235 | `handleUpdate` | | | | | unread |
| KB-048 | kb/backend/kb.service.js:239 | `sent` | | | | | unread |
| KB-049 | kb/backend/kb.service.js:281 | `handleDelete` | | | | | unread |
| KB-050 | kb/backend/kb.storage.js:18 | `cleanText` | | | | | unread |
| KB-051 | kb/backend/kb.storage.js:26 | `enumValue` | | | | | unread |
| KB-052 | kb/backend/kb.storage.js:35 | `normalizeDateMs` | | | | | unread |
| KB-053 | kb/backend/kb.storage.js:44 | `isSafeName` | | | | | unread |
| KB-054 | kb/backend/kb.storage.js:51 | `kbAttachmentUrl` | | | | | unread |
| KB-055 | kb/backend/kb.storage.js:55 | `normalizeAttachment` | | | | | unread |
| KB-056 | kb/backend/kb.storage.js:68 | `normalizeAttachments` | | | | | unread |
| KB-057 | kb/backend/kb.storage.js:72 | `normalizeMetadata` | | | | | unread |
| KB-058 | kb/backend/kb.storage.js:88 | `readableTitle` | | | | | unread |
| KB-059 | kb/backend/kb.storage.js:94 | `trashArticle` | | | | | unread |
| KB-060 | kb/backend/kb.storage.js:102 | `normalizeArticle` | | | | | unread |
| KB-061 | kb/backend/kb.storage.js:114 | `readKb` | | | | | unread |
| KB-062 | kb/backend/kb.storage.js:118 | `readKbRaw` | | | | | unread |
| KB-063 | kb/backend/kb.storage.js:122 | `writeKb` | | | | | unread |
| KB-064 | kb/backend/kb.storage.js:123 | `readFileIndex` | | | | | unread |
| KB-065 | kb/backend/kb.storage.js:124 | `writeFileIndex` | | | | | unread |
| KB-066 | kb/backend/kb.storage.js:126 | `isFileReferenced` | | | | | unread |
| KB-067 | kb/backend/kb.storage.js:133 | `findRefsOf` | | | | | unread |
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
