# Function ledger: PP

Process: docs/process/PORTING.md. Verify with `node tools/ledger.mjs check <this file>`.

## Files

| File | Lines | Read ranges | State |
|---|---|---|---|
| printer-hp-pin-code/backend/db.js | 534 | | unread |
| printer-hp-pin-code/backend/module.js | 105 | | unread |
| printer-hp-pin-code/backend/routes/index.js | 399 | | unread |
| printer-hp-pin-code/backend/utils/configBridge.js | 71 | | unread |
| printer-hp-pin-code/backend/utils/importer.js | 241 | | unread |
| printer-hp-pin-code/backend/utils/mailBridge.js | 132 | | unread |
| printer-hp-pin-code/backend/utils/notificationService.js | 141 | | unread |
| printer-hp-pin-code/backend/utils/service.js | 277 | | unread |
| public/printer-hp-pin-code/css/printer-hp-pin-code.css | 1223 | | unread |
| public/printer-hp-pin-code/dashboard.html | 360 | | unread |
| public/printer-hp-pin-code/js/printer-hp-pin-code.js | 977 | | unread |
| test/printer-hp-pin-code.test.js | 321 | | unread |
| test/v7-lot11-printer.test.js | 312 | | unread |

## Functions

| ID | V7 (file:line) | What it does | Decision | Approved | V8 | Test | Status |
|---|---|---|---|---|---|---|---|
| PP-001 | printer-hp-pin-code/backend/db.js:15 | `normalizeRunInfo` | | | | | unread |
| PP-002 | printer-hp-pin-code/backend/db.js:22 | `run` | | | | | unread |
| PP-003 | printer-hp-pin-code/backend/db.js:26 | `get` | | | | | unread |
| PP-004 | printer-hp-pin-code/backend/db.js:30 | `all` | | | | | unread |
| PP-005 | printer-hp-pin-code/backend/db.js:34 | `exec` | | | | | unread |
| PP-006 | printer-hp-pin-code/backend/db.js:38 | `transaction` | | | | | unread |
| PP-007 | printer-hp-pin-code/backend/db.js:50 | `columnExists` | | | | | unread |
| PP-008 | printer-hp-pin-code/backend/db.js:55 | `tableExists` | | | | | unread |
| PP-009 | printer-hp-pin-code/backend/db.js:61 | `init` | | | | | unread |
| PP-010 | printer-hp-pin-code/backend/db.js:186 | `getSettings` | | | | | unread |
| PP-011 | printer-hp-pin-code/backend/db.js:191 | `saveSettings` | | | | | unread |
| PP-012 | printer-hp-pin-code/backend/db.js:206 | `getTemplates` | | | | | unread |
| PP-013 | printer-hp-pin-code/backend/db.js:211 | `saveTemplates` | | | | | unread |
| PP-014 | printer-hp-pin-code/backend/db.js:219 | `listUsers` | | | | | unread |
| PP-015 | printer-hp-pin-code/backend/db.js:244 | `getUserById` | | | | | unread |
| PP-016 | printer-hp-pin-code/backend/db.js:249 | `getUserByEmail` | | | | | unread |
| PP-017 | printer-hp-pin-code/backend/db.js:254 | `getUserByDomainAndUsername` | | | | | unread |
| PP-018 | printer-hp-pin-code/backend/db.js:259 | `getUserByPin` | | | | | unread |
| PP-019 | printer-hp-pin-code/backend/db.js:264 | `getUsedPinSet` | | | | | unread |
| PP-020 | printer-hp-pin-code/backend/db.js:270 | `listUsernamesByDomain` | | | | | unread |
| PP-021 | printer-hp-pin-code/backend/db.js:276 | `listDomains` | | | | | unread |
| PP-022 | printer-hp-pin-code/backend/db.js:282 | `listDepartments` | | | | | unread |
| PP-023 | printer-hp-pin-code/backend/db.js:302 | `createUser` | | | | | unread |
| PP-024 | printer-hp-pin-code/backend/db.js:322 | `updateUser` | | | | | unread |
| PP-025 | printer-hp-pin-code/backend/db.js:350 | `updatePin` | | | | | unread |
| PP-026 | printer-hp-pin-code/backend/db.js:356 | `deleteUserById` | | | | | unread |
| PP-027 | printer-hp-pin-code/backend/db.js:362 | `bulkDeleteUsers` | | | | | unread |
| PP-028 | printer-hp-pin-code/backend/db.js:391 | `bulkAssignDepartment` | | | | | unread |
| PP-029 | printer-hp-pin-code/backend/db.js:423 | `stampUserExported` | | | | | unread |
| PP-030 | printer-hp-pin-code/backend/db.js:430 | `stampUserEmailed` | | | | | unread |
| PP-031 | printer-hp-pin-code/backend/db.js:435 | `createExport` | | | | | unread |
| PP-032 | printer-hp-pin-code/backend/db.js:455 | `updateExportStatus` | | | | | unread |
| PP-033 | printer-hp-pin-code/backend/db.js:465 | `logEmail` | | | | | unread |
| PP-034 | printer-hp-pin-code/backend/db.js:483 | `recentActivity` | | | | | unread |
| PP-035 | printer-hp-pin-code/backend/db.js:495 | `close` | | | | | unread |
| PP-036 | printer-hp-pin-code/backend/module.js:11 | `getUserFromRequest` | | | | | unread |
| PP-037 | printer-hp-pin-code/backend/module.js:15 | `requireAdmin` | | | | | unread |
| PP-038 | printer-hp-pin-code/backend/module.js:19 | `buildApiRouter` | | | | | unread |
| PP-039 | printer-hp-pin-code/backend/module.js:29 | `createPrinterHpPinCodeModule` | | | | | unread |
| PP-040 | printer-hp-pin-code/backend/module.js:45 | `GET /` | | | | | unread |
| PP-041 | printer-hp-pin-code/backend/module.js:46 | `GET /dashboard.html` | | | | | unread |
| PP-042 | printer-hp-pin-code/backend/module.js:51 | `GET /dashboard` | | | | | unread |
| PP-043 | printer-hp-pin-code/backend/module.js:59 | `attachTo` | | | | | unread |
| PP-044 | printer-hp-pin-code/backend/module.js:66 | `health` | | | | | unread |
| PP-045 | printer-hp-pin-code/backend/module.js:97 | `start` | | | | | unread |
| PP-046 | printer-hp-pin-code/backend/module.js:101 | `stop` | | | | | unread |
| PP-047 | printer-hp-pin-code/backend/routes/index.js:55 | `logFailure` | | | | | unread |
| PP-048 | printer-hp-pin-code/backend/routes/index.js:60 | `sendError` | | | | | unread |
| PP-049 | printer-hp-pin-code/backend/routes/index.js:68 | `handle` | | | | | unread |
| PP-050 | printer-hp-pin-code/backend/routes/index.js:77 | `audit` | | | | | unread |
| PP-051 | printer-hp-pin-code/backend/routes/index.js:85 | `getUploadedFile` | | | | | unread |
| PP-052 | printer-hp-pin-code/backend/routes/index.js:89 | `getActor` | | | | | unread |
| PP-053 | printer-hp-pin-code/backend/routes/index.js:93 | `summarizeSmtp` | | | | | unread |
| PP-054 | printer-hp-pin-code/backend/routes/index.js:106 | `parseUserIds` | | | | | unread |
| PP-055 | printer-hp-pin-code/backend/routes/index.js:111 | `requireUser` | | | | | unread |
| PP-056 | printer-hp-pin-code/backend/routes/index.js:121 | `resolveUsersFromSelection` | | | | | unread |
| PP-057 | printer-hp-pin-code/backend/routes/index.js:139 | `requireSelection` | | | | | unread |
| PP-058 | printer-hp-pin-code/backend/routes/index.js:146 | `activeOnly` | | | | | unread |
| PP-059 | printer-hp-pin-code/backend/routes/index.js:152 | `emailUser` | | | | | unread |
| PP-060 | printer-hp-pin-code/backend/routes/index.js:160 | `GET /health` | | | | | unread |
| PP-061 | printer-hp-pin-code/backend/routes/index.js:165 | `GET /bootstrap` | | | | | unread |
| PP-062 | printer-hp-pin-code/backend/routes/index.js:178 | `GET /users` | | | | | unread |
| PP-063 | printer-hp-pin-code/backend/routes/index.js:186 | `POST /users` | | | | | unread |
| PP-064 | printer-hp-pin-code/backend/routes/index.js:203 | `PUT /users/:id` | | | | | unread |
| PP-065 | printer-hp-pin-code/backend/routes/index.js:219 | `POST /users/:id/pin` | | | | | unread |
| PP-066 | printer-hp-pin-code/backend/routes/index.js:228 | `POST /users/:id/pin/regenerate` | | | | | unread |
| PP-067 | printer-hp-pin-code/backend/routes/index.js:245 | `GET /departments` | | | | | unread |
| PP-068 | printer-hp-pin-code/backend/routes/index.js:252 | `DELETE /users/:id` | | | | | unread |
| PP-069 | printer-hp-pin-code/backend/routes/index.js:262 | `POST /users/bulk-delete` | | | | | unread |
| PP-070 | printer-hp-pin-code/backend/routes/index.js:271 | `POST /users/bulk-update-department` | | | | | unread |
| PP-071 | printer-hp-pin-code/backend/routes/index.js:283 | `GET /settings` | | | | | unread |
| PP-072 | printer-hp-pin-code/backend/routes/index.js:287 | `POST /settings` | | | | | unread |
| PP-073 | printer-hp-pin-code/backend/routes/index.js:297 | `GET /templates` | | | | | unread |
| PP-074 | printer-hp-pin-code/backend/routes/index.js:301 | `POST /templates` | | | | | unread |
| PP-075 | printer-hp-pin-code/backend/routes/index.js:312 | `GET /activity` | | | | | unread |
| PP-076 | printer-hp-pin-code/backend/routes/index.js:317 | `POST /preview` | | | | | unread |
| PP-077 | printer-hp-pin-code/backend/routes/index.js:323 | `POST /export` | | | | | unread |
| PP-078 | printer-hp-pin-code/backend/routes/index.js:330 | `pad` | | | | | unread |
| PP-079 | printer-hp-pin-code/backend/routes/index.js:345 | `finalizeExport` | | | | | unread |
| PP-080 | printer-hp-pin-code/backend/routes/index.js:351 | `finalize` | | | | | unread |
| PP-081 | printer-hp-pin-code/backend/routes/index.js:365 | `POST /send` | | | | | unread |
| PP-082 | printer-hp-pin-code/backend/routes/index.js:371 | `count` | | | | | unread |
| PP-083 | printer-hp-pin-code/backend/routes/index.js:388 | `POST /import` | | | | | unread |
| PP-084 | printer-hp-pin-code/backend/utils/configBridge.js:6 | `tryRequire` | | | | | unread |
| PP-085 | printer-hp-pin-code/backend/utils/configBridge.js:17 | `readJsonSafe` | | | | | unread |
| PP-086 | printer-hp-pin-code/backend/utils/configBridge.js:31 | `uniquePaths` | | | | | unread |
| PP-087 | printer-hp-pin-code/backend/utils/configBridge.js:35 | `getConfigCandidates` | | | | | unread |
| PP-088 | printer-hp-pin-code/backend/utils/configBridge.js:50 | `findGeneralConfigPath` | | | | | unread |
| PP-089 | printer-hp-pin-code/backend/utils/configBridge.js:56 | `loadGeneralConfig` | | | | | unread |
| PP-090 | printer-hp-pin-code/backend/utils/importer.js:8 | `parseCsv` | | | | | unread |
| PP-091 | printer-hp-pin-code/backend/utils/importer.js:38 | `splitName` | | | | | unread |
| PP-092 | printer-hp-pin-code/backend/utils/importer.js:43 | `firstValue` | | | | | unread |
| PP-093 | printer-hp-pin-code/backend/utils/importer.js:51 | `normalizeDomain` | | | | | unread |
| PP-094 | printer-hp-pin-code/backend/utils/importer.js:56 | `deriveRecordFromLegacy` | | | | | unread |
| PP-095 | printer-hp-pin-code/backend/utils/importer.js:97 | `extractRowsFromJsonValue` | | | | | unread |
| PP-096 | printer-hp-pin-code/backend/utils/importer.js:139 | `parseUpload` | | | | | unread |
| PP-097 | printer-hp-pin-code/backend/utils/importer.js:176 | `score` | | | | | unread |
| PP-098 | printer-hp-pin-code/backend/utils/importer.js:192 | `importFromUpload` | | | | | unread |
| PP-099 | printer-hp-pin-code/backend/utils/mailBridge.js:8 | `tryRequire` | | | | | unread |
| PP-100 | printer-hp-pin-code/backend/utils/mailBridge.js:17 | `resolveRootMailUtil` | | | | | unread |
| PP-101 | printer-hp-pin-code/backend/utils/mailBridge.js:37 | `firstNonEmpty` | | | | | unread |
| PP-102 | printer-hp-pin-code/backend/utils/mailBridge.js:46 | `booleanLike` | | | | | unread |
| PP-103 | printer-hp-pin-code/backend/utils/mailBridge.js:55 | `normalizeSmtpConfig` | | | | | unread |
| PP-104 | printer-hp-pin-code/backend/utils/mailBridge.js:73 | `buildSmtpConfig` | | | | | unread |
| PP-105 | printer-hp-pin-code/backend/utils/mailBridge.js:97 | `createTransporter` | | | | | unread |
| PP-106 | printer-hp-pin-code/backend/utils/mailBridge.js:110 | `verifySmtp` | | | | | unread |
| PP-107 | printer-hp-pin-code/backend/utils/mailBridge.js:118 | `sendMail` | | | | | unread |
| PP-108 | printer-hp-pin-code/backend/utils/notificationService.js:7 | `safeErrorMessage` | | | | | unread |
| PP-109 | printer-hp-pin-code/backend/utils/notificationService.js:17 | `smtpNotConfiguredResult` | | | | | unread |
| PP-110 | printer-hp-pin-code/backend/utils/notificationService.js:31 | `sendPinNotificationForUser` | | | | | unread |
| PP-111 | printer-hp-pin-code/backend/utils/notificationService.js:101 | `withUserClaim` | | | | | unread |
| PP-112 | printer-hp-pin-code/backend/utils/notificationService.js:112 | `sendToCurrentRecord` | | | | | unread |
| PP-113 | printer-hp-pin-code/backend/utils/notificationService.js:120 | `sendPinNotifications` | | | | | unread |
| PP-114 | printer-hp-pin-code/backend/utils/service.js:19 | `normalizeTemplateString` | | | | | unread |
| PP-115 | printer-hp-pin-code/backend/utils/service.js:24 | `normalizePart` | | | | | unread |
| PP-116 | printer-hp-pin-code/backend/utils/service.js:43 | `assertNoFormula` | | | | | unread |
| PP-117 | printer-hp-pin-code/backend/utils/service.js:47 | `assertTextFields` | | | | | unread |
| PP-118 | printer-hp-pin-code/backend/utils/service.js:54 | `validateDomain` | | | | | unread |
| PP-119 | printer-hp-pin-code/backend/utils/service.js:60 | `validateEmail` | | | | | unread |
| PP-120 | printer-hp-pin-code/backend/utils/service.js:66 | `validateStatus` | | | | | unread |
| PP-121 | printer-hp-pin-code/backend/utils/service.js:73 | `validatePin` | | | | | unread |
| PP-122 | printer-hp-pin-code/backend/utils/service.js:79 | `sanitizeUserInput` | | | | | unread |
| PP-123 | printer-hp-pin-code/backend/utils/service.js:98 | `publicUser` | | | | | unread |
| PP-124 | printer-hp-pin-code/backend/utils/service.js:104 | `baseUsername` | | | | | unread |
| PP-125 | printer-hp-pin-code/backend/utils/service.js:109 | `buildUniqueUsername` | | | | | unread |
| PP-126 | printer-hp-pin-code/backend/utils/service.js:126 | `ensureUniqueIdentity` | | | | | unread |
| PP-127 | printer-hp-pin-code/backend/utils/service.js:139 | `generateUniquePin` | | | | | unread |
| PP-128 | printer-hp-pin-code/backend/utils/service.js:152 | `toHpCsvRow` | | | | | unread |
| PP-129 | printer-hp-pin-code/backend/utils/service.js:162 | `buildCsv` | | | | | unread |
| PP-130 | printer-hp-pin-code/backend/utils/service.js:176 | `assertExportableRows` | | | | | unread |
| PP-131 | printer-hp-pin-code/backend/utils/service.js:183 | `buildZipResponse` | | | | | unread |
| PP-132 | printer-hp-pin-code/backend/utils/service.js:196 | `tpl` | | | | | unread |
| PP-133 | printer-hp-pin-code/backend/utils/service.js:200 | `getResolvedTemplates` | | | | | unread |
| PP-134 | printer-hp-pin-code/backend/utils/service.js:208 | `getResolvedSettings` | | | | | unread |
| PP-135 | printer-hp-pin-code/backend/utils/service.js:217 | `emailContextForUser` | | | | | unread |
| PP-136 | printer-hp-pin-code/backend/utils/service.js:237 | `buildPreviewItems` | | | | | unread |
| PP-137 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:25 | `$` | | | | | unread |
| PP-138 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:26 | `$$` | | | | | unread |
| PP-139 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:27 | `escapeHtml` | | | | | unread |
| PP-140 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:29 | `parseDownloadFilename` | | | | | unread |
| PP-141 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:42 | `api` | | | | | unread |
| PP-142 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:72 | `setNotice` | | | | | unread |
| PP-143 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:78 | `showError` | | | | | unread |
| PP-144 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:82 | `formatDate` | | | | | unread |
| PP-145 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:89 | `fullName` | | | | | unread |
| PP-146 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:94 | `requestPin` | | | | | unread |
| PP-147 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:103 | `credentialsText` | | | | | unread |
| PP-148 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:112 | `currentFilters` | | | | | unread |
| PP-149 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:120 | `renderDomainOptions` | | | | | unread |
| PP-150 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:130 | `selectedIds` | | | | | unread |
| PP-151 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:134 | `currentPageUsers` | | | | | unread |
| PP-152 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:139 | `ensureValidPage` | | | | | unread |
| PP-153 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:145 | `copyText` | | | | | unread |
| PP-154 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:164 | `setActiveTab` | | | | | unread |
| PP-155 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:183 | `syncStats` | | | | | unread |
| PP-156 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:193 | `write` | | | | | unread |
| PP-157 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:234 | `renderDepartmentOptions` | | | | | unread |
| PP-158 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:238 | `renderPagePills` | | | | | unread |
| PP-159 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:257 | `fillSettings` | | | | | unread |
| PP-160 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:268 | `fillTemplates` | | | | | unread |
| PP-161 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:274 | `renderSmtp` | | | | | unread |
| PP-162 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:284 | `resetUserForm` | | | | | unread |
| PP-163 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:299 | `renderCreateResult` | | | | | unread |
| PP-164 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:346 | `openDrawer` | | | | | unread |
| PP-165 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:363 | `closeDrawer` | | | | | unread |
| PP-166 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:369 | `openPreviewModal` | | | | | unread |
| PP-167 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:374 | `closePreviewModal` | | | | | unread |
| PP-168 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:379 | `renderPreview` | | | | | unread |
| PP-169 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:400 | `renderPreviewDetail` | | | | | unread |
| PP-170 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:409 | `renderActivity` | | | | | unread |
| PP-171 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:429 | `renderUsers` | | | | | unread |
| PP-172 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:476 | `loadDepartments` | | | | | unread |
| PP-173 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:486 | `loadBootstrap` | | | | | unread |
| PP-174 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:499 | `refreshUsers` | | | | | unread |
| PP-175 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:513 | `refreshActivity` | | | | | unread |
| PP-176 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:518 | `refreshUsersAndDepartments` | | | | | unread |
| PP-177 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:523 | `createPayloadFromMainForm` | | | | | unread |
| PP-178 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:535 | `createPayloadFromDrawer` | | | | | unread |
| PP-179 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:547 | `saveUser` | | | | | unread |
| PP-180 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:578 | `saveDrawerUser` | | | | | unread |
| PP-181 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:593 | `saveSettings` | | | | | unread |
| PP-182 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:608 | `saveTemplates` | | | | | unread |
| PP-183 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:621 | `previewSelection` | | | | | unread |
| PP-184 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:637 | `confirmSavedTemplate` | | | | | unread |
| PP-185 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:645 | `sendUsersByIds` | | | | | unread |
| PP-186 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:664 | `sendSelection` | | | | | unread |
| PP-187 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:677 | `retryCreateEmail` | | | | | unread |
| PP-188 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:705 | `sendOneFromDirectory` | | | | | unread |
| PP-189 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:732 | `downloadBlob` | | | | | unread |
| PP-190 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:741 | `exportSelection` | | | | | unread |
| PP-191 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:756 | `renderImportResult` | | | | | unread |
| PP-192 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:765 | `importLegacy` | | | | | unread |
| PP-193 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:780 | `confirmAction` | | | | | unread |
| PP-194 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:784 | `deleteSingleUser` | | | | | unread |
| PP-195 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:796 | `bulkDeleteSelection` | | | | | unread |
| PP-196 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:811 | `bulkAssignDepartmentAction` | | | | | unread |
| PP-197 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:827 | `userById` | | | | | unread |
| PP-198 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:831 | `togglePin` | | | | | unread |
| PP-199 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:838 | `copyPin` | | | | | unread |
| PP-200 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:842 | `copyCredentials` | | | | | unread |
| PP-201 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:846 | `regeneratePin` | | | | | unread |
| PP-202 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:856 | `handleCreateResultAction` | | | | | unread |
| PP-203 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:870 | `handleDirectoryAction` | | | | | unread |
| PP-204 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:883 | `bindTabs` | | | | | unread |
| PP-205 | public/printer-hp-pin-code/js/printer-hp-pin-code.js:901 | `bindEvents` | | | | | unread |
| PP-206 | test/printer-hp-pin-code.test.js:16 | `withServer` | | | | | unread |
| PP-207 | test/printer-hp-pin-code.test.js:27 | `clearPrinterRequireCache` | | | | | unread |
| PP-208 | test/printer-hp-pin-code.test.js:40 | `withPrinterApp` | | | | | unread |
| PP-209 | test/printer-hp-pin-code.test.js:89 | `createPayload` | | | | | unread |
| PP-210 | test/printer-hp-pin-code.test.js:102 | `postCreate` | | | | | unread |
| PP-211 | test/v7-lot11-printer.test.js:18 | `read` | | | | | unread |
| PP-212 | test/v7-lot11-printer.test.js:22 | `clearPrinterCache` | | | | | unread |
| PP-213 | test/v7-lot11-printer.test.js:26 | `listen` | | | | | unread |
| PP-214 | test/v7-lot11-printer.test.js:32 | `withPrinter` | | | | | unread |
| PP-215 | test/v7-lot11-printer.test.js:54 | `api` | | | | | unread |
| PP-216 | test/v7-lot11-printer.test.js:75 | `auditSize` | | | | | unread |
| PP-217 | test/v7-lot11-printer.test.js:79 | `auditSince` | | | | | unread |
| PP-218 | test/v7-lot11-printer.test.js:84 | `person` | | | | | unread |
| PP-219 | test/v7-lot11-printer.test.js:88 | `importForm` | | | | | unread |
