# Function ledger: IN

Process: docs/process/PORTING.md. Verify with `node tools/ledger.mjs check <this file>`.

## Files

| File | Lines | Read ranges | State |
|---|---|---|---|
| inspect-idf/backend/auth.js | 71 | | unread |
| inspect-idf/backend/db.js | 320 | | unread |
| inspect-idf/backend/inspectionSubmissionStore.js | 303 | | unread |
| inspect-idf/backend/module.js | 126 | | unread |
| inspect-idf/backend/rotation.js | 120 | | unread |
| inspect-idf/backend/routes/idfs.js | 237 | | unread |
| inspect-idf/backend/routes/inspections-quick.js | 44 | | unread |
| inspect-idf/backend/routes/inspections.js | 1406 | | unread |
| inspect-idf/backend/routes/librenms-env.js | 252 | | unread |
| inspect-idf/backend/routes/options.js | 293 | | unread |
| inspect-idf/backend/routes/reports.js | 720 | | unread |
| inspect-idf/backend/routes/settings.js | 100 | | unread |
| inspect-idf/backend/utils/configAudit.js | 22 | | unread |
| inspect-idf/backend/utils/emailAttachmentPolicy.js | 1 | | unread |
| inspect-idf/backend/utils/inspectionTime.js | 25 | | unread |
| inspect-idf/backend/utils/mediaTtl.js | 35 | | unread |
| inspect-idf/backend/utils/requiredFields.js | 56 | | unread |
| inspect-idf/frontend/admin.html | 247 | | unread |
| public/inspect-idf/css/gallery-addon.css | 45 | | unread |
| public/inspect-idf/css/lightbox.css | 10 | | unread |
| public/inspect-idf/css/styles.css | 988 | | unread |
| public/inspect-idf/dashboard.html | 77 | | unread |
| public/inspect-idf/inspection.html | 38 | | unread |
| public/inspect-idf/inspections.html | 85 | | unread |
| public/inspect-idf/js/admin-required-manager.js | 147 | | unread |
| public/inspect-idf/js/admin-values-dnd.js | 249 | | unread |
| public/inspect-idf/js/admin.js | 627 | | unread |
| public/inspect-idf/js/busy-overlay.js | 25 | | unread |
| public/inspect-idf/js/feedback.js | 39 | | unread |
| public/inspect-idf/js/inspection-lightbox-addon.js | 76 | | unread |
| public/inspect-idf/js/inspection.js | 76 | | unread |
| public/inspect-idf/js/inspections.js | 393 | | unread |
| public/inspect-idf/js/inspector.js | 893 | | unread |
| public/inspect-idf/js/reports-charts.js | 27 | | unread |
| public/inspect-idf/js/reports-trend.js | 11 | | unread |
| public/inspect-idf/js/reports.js | 625 | | unread |
| public/inspect-idf/js/safe-render.js | 15 | | unread |
| public/inspect-idf/reports.html | 188 | | unread |
| test/inspect-idf-idempotency.test.js | 605 | | unread |
| test/inspect-idf-option-values.test.js | 30 | | unread |
| test/inspect-idf-reports.test.js | 118 | | unread |
| test/inspect-idf-required-fields.test.js | 30 | | unread |
| test/inspect-idf-rereview.test.js | 307 | | unread |
| test/inspect-idf-review-remediation.test.js | 122 | | unread |
| test/inspect-idf-rotation-media.test.js | 117 | | unread |
| test/inspect-idf-storage-cache.test.js | 173 | | unread |

## Functions

| ID | V7 (file:line) | What it does | Decision | Approved | V8 | Test | Status |
|---|---|---|---|---|---|---|---|
| IN-001 | inspect-idf/backend/auth.js:7 | `getUser` | | | | | unread |
| IN-002 | inspect-idf/backend/auth.js:11 | `hasRole` | | | | | unread |
| IN-003 | inspect-idf/backend/auth.js:37 | `recordDenied` | | | | | unread |
| IN-004 | inspect-idf/backend/auth.js:47 | `requireAuth` | | | | | unread |
| IN-005 | inspect-idf/backend/auth.js:56 | `requireRole` | | | | | unread |
| IN-006 | inspect-idf/backend/db.js:13 | `normalizeRunInfo` | | | | | unread |
| IN-007 | inspect-idf/backend/db.js:20 | `run` | | | | | unread |
| IN-008 | inspect-idf/backend/db.js:23 | `get` | | | | | unread |
| IN-009 | inspect-idf/backend/db.js:26 | `all` | | | | | unread |
| IN-010 | inspect-idf/backend/db.js:31 | `run` | | | | | unread |
| IN-011 | inspect-idf/backend/db.js:32 | `get` | | | | | unread |
| IN-012 | inspect-idf/backend/db.js:77 | `seed` | | | | | unread |
| IN-013 | inspect-idf/backend/db.js:242 | `init` | | | | | unread |
| IN-014 | inspect-idf/backend/db.js:248 | `isInitialized` | | | | | unread |
| IN-015 | inspect-idf/backend/db.js:252 | `tableColumns` | | | | | unread |
| IN-016 | inspect-idf/backend/db.js:256 | `addColumns` | | | | | unread |
| IN-017 | inspect-idf/backend/db.js:264 | `migrateOptionSchema` | | | | | unread |
| IN-018 | inspect-idf/backend/db.js:281 | `reactivateOptionValues` | | | | | unread |
| IN-019 | inspect-idf/backend/db.js:287 | `migrateInspectionSchema` | | | | | unread |
| IN-020 | inspect-idf/backend/db.js:311 | `audit` | | | | | unread |
| IN-021 | inspect-idf/backend/db.js:316 | `close` | | | | | unread |
| IN-022 | inspect-idf/backend/inspectionSubmissionStore.js:9 | `parseJson` | | | | | unread |
| IN-023 | inspect-idf/backend/inspectionSubmissionStore.js:13 | `makeConflict` | | | | | unread |
| IN-024 | inspect-idf/backend/inspectionSubmissionStore.js:20 | `publicRecord` | | | | | unread |
| IN-025 | inspect-idf/backend/inspectionSubmissionStore.js:39 | `createInspectionSubmissionStore` | | | | | unread |
| IN-026 | inspect-idf/backend/inspectionSubmissionStore.js:109 | `archiveOldResponses` | | | | | unread |
| IN-027 | inspect-idf/backend/inspectionSubmissionStore.js:121 | `checkedRow` | | | | | unread |
| IN-028 | inspect-idf/backend/inspectionSubmissionStore.js:270 | `claimAndCreate` | | | | | unread |
| IN-029 | inspect-idf/backend/inspectionSubmissionStore.js:274 | `get` | | | | | unread |
| IN-030 | inspect-idf/backend/inspectionSubmissionStore.js:278 | `transition` | | | | | unread |
| IN-031 | inspect-idf/backend/inspectionSubmissionStore.js:282 | `resume` | | | | | unread |
| IN-032 | inspect-idf/backend/inspectionSubmissionStore.js:286 | `reviseRecoverableAttachment` | | | | | unread |
| IN-033 | inspect-idf/backend/inspectionSubmissionStore.js:290 | `complete` | | | | | unread |
| IN-034 | inspect-idf/backend/inspectionSubmissionStore.js:296 | `fail` | | | | | unread |
| IN-035 | inspect-idf/backend/module.js:15 | `buildApiRouter` | | | | | unread |
| IN-036 | inspect-idf/backend/module.js:34 | `createInspectIdfModule` | | | | | unread |
| IN-037 | inspect-idf/backend/module.js:45 | `GET /` | | | | | unread |
| IN-038 | inspect-idf/backend/module.js:46 | `GET /dashboard.html` | | | | | unread |
| IN-039 | inspect-idf/backend/module.js:47 | `GET /inspections.html` | | | | | unread |
| IN-040 | inspect-idf/backend/module.js:48 | `GET /inspection.html` | | | | | unread |
| IN-041 | inspect-idf/backend/module.js:49 | `GET /reports.html` | | | | | unread |
| IN-042 | inspect-idf/backend/module.js:50 | `GET /dashboard` | | | | | unread |
| IN-043 | inspect-idf/backend/module.js:55 | `GET /inspections` | | | | | unread |
| IN-044 | inspect-idf/backend/module.js:56 | `GET /inspection` | | | | | unread |
| IN-045 | inspect-idf/backend/module.js:57 | `GET /reports` | | | | | unread |
| IN-046 | inspect-idf/backend/module.js:79 | `attachTo` | | | | | unread |
| IN-047 | inspect-idf/backend/module.js:87 | `health` | | | | | unread |
| IN-048 | inspect-idf/backend/module.js:118 | `start` | | | | | unread |
| IN-049 | inspect-idf/backend/module.js:122 | `stop` | | | | | unread |
| IN-050 | inspect-idf/backend/rotation.js:8 | `todayKey` | | | | | unread |
| IN-051 | inspect-idf/backend/rotation.js:13 | `dateKey` | | | | | unread |
| IN-052 | inspect-idf/backend/rotation.js:17 | `parseDate` | | | | | unread |
| IN-053 | inspect-idf/backend/rotation.js:23 | `boundedInt` | | | | | unread |
| IN-054 | inspect-idf/backend/rotation.js:28 | `allowedWeekdays` | | | | | unread |
| IN-055 | inspect-idf/backend/rotation.js:36 | `compare` | | | | | unread |
| IN-056 | inspect-idf/backend/rotation.js:45 | `loadRotation` | | | | | unread |
| IN-057 | inspect-idf/backend/routes/idfs.js:9 | `readPriority` | | | | | unread |
| IN-058 | inspect-idf/backend/routes/idfs.js:15 | `normalizeAllowedDays` | | | | | unread |
| IN-059 | inspect-idf/backend/routes/idfs.js:21 | `GET /` | | | | | unread |
| IN-060 | inspect-idf/backend/routes/idfs.js:35 | `POST /` | | | | | unread |
| IN-061 | inspect-idf/backend/routes/idfs.js:63 | `PUT /:id` | | | | | unread |
| IN-062 | inspect-idf/backend/routes/idfs.js:95 | `DELETE /:id` | | | | | unread |
| IN-063 | inspect-idf/backend/routes/idfs.js:117 | `GET /export/json` | | | | | unread |
| IN-064 | inspect-idf/backend/routes/idfs.js:171 | `exportIdfsPayload` | | | | | unread |
| IN-065 | inspect-idf/backend/routes/idfs.js:177 | `GET /export` | | | | | unread |
| IN-066 | inspect-idf/backend/routes/idfs.js:189 | `GET /export-example` | | | | | unread |
| IN-067 | inspect-idf/backend/routes/idfs.js:220 | `GET /next` | | | | | unread |
| IN-068 | inspect-idf/backend/routes/inspections-quick.js:13 | `POST /quick` | | | | | unread |
| IN-069 | inspect-idf/backend/routes/inspections.js:34 | `escapeEmailText` | | | | | unread |
| IN-070 | inspect-idf/backend/routes/inspections.js:42 | `getMediaSecret` | | | | | unread |
| IN-071 | inspect-idf/backend/routes/inspections.js:52 | `signPath` | | | | | unread |
| IN-072 | inspect-idf/backend/routes/inspections.js:53 | `signedUrl` | | | | | unread |
| IN-073 | inspect-idf/backend/routes/inspections.js:69 | `matchesPhotoSignature` | | | | | unread |
| IN-074 | inspect-idf/backend/routes/inspections.js:81 | `destination` | | | | | unread |
| IN-075 | inspect-idf/backend/routes/inspections.js:92 | `filename` | | | | | unread |
| IN-076 | inspect-idf/backend/routes/inspections.js:127 | `cleanupUploadedPhotoFiles` | | | | | unread |
| IN-077 | inspect-idf/backend/routes/inspections.js:135 | `cleanupRecoverableRevisionFiles` | | | | | unread |
| IN-078 | inspect-idf/backend/routes/inspections.js:163 | `setInspectionInspectedState` | | | | | unread |
| IN-079 | inspect-idf/backend/routes/inspections.js:167 | `finalizeInspectionDelivery` | | | | | unread |
| IN-080 | inspect-idf/backend/routes/inspections.js:173 | `statExistingFile` | | | | | unread |
| IN-081 | inspect-idf/backend/routes/inspections.js:188 | `tsNow` | | | | | unread |
| IN-082 | inspect-idf/backend/routes/inspections.js:190 | `pad` | | | | | unread |
| IN-083 | inspect-idf/backend/routes/inspections.js:201 | `summarizeFields` | | | | | unread |
| IN-084 | inspect-idf/backend/routes/inspections.js:208 | `resolveLogoPathIdf` | | | | | unread |
| IN-085 | inspect-idf/backend/routes/inspections.js:221 | `buildPdfAndZipPathsForInspection` | | | | | unread |
| IN-086 | inspect-idf/backend/routes/inspections.js:236 | `toSmtpConfig` | | | | | unread |
| IN-087 | inspect-idf/backend/routes/inspections.js:251 | `safeBaseURL` | | | | | unread |
| IN-088 | inspect-idf/backend/routes/inspections.js:261 | `buildPublicUrls` | | | | | unread |
| IN-089 | inspect-idf/backend/routes/inspections.js:272 | `buildPdfZipAndEmailForInspection` | | | | | unread |
| IN-090 | inspect-idf/backend/routes/inspections.js:618 | `getSubmissionOwner` | | | | | unread |
| IN-091 | inspect-idf/backend/routes/inspections.js:623 | `readSubmissionId` | | | | | unread |
| IN-092 | inspect-idf/backend/routes/inspections.js:637 | `stableValue` | | | | | unread |
| IN-093 | inspect-idf/backend/routes/inspections.js:648 | `inspectionRequestHash` | | | | | unread |
| IN-094 | inspect-idf/backend/routes/inspections.js:652 | `replayRecord` | | | | | unread |
| IN-095 | inspect-idf/backend/routes/inspections.js:680 | `failureResumePoint` | | | | | unread |
| IN-096 | inspect-idf/backend/routes/inspections.js:688 | `failurePayload` | | | | | unread |
| IN-097 | inspect-idf/backend/routes/inspections.js:703 | `GET /` | | | | | unread |
| IN-098 | inspect-idf/backend/routes/inspections.js:712 | `pad` | | | | | unread |
| IN-099 | inspect-idf/backend/routes/inspections.js:737 | `GET /calendar` | | | | | unread |
| IN-100 | inspect-idf/backend/routes/inspections.js:768 | `GET /submissions/:submissionId` | | | | | unread |
| IN-101 | inspect-idf/backend/routes/inspections.js:784 | `assertRepeatConfirmed` | | | | | unread |
| IN-102 | inspect-idf/backend/routes/inspections.js:797 | `POST /` | | | | | unread |
| IN-103 | inspect-idf/backend/routes/inspections.js:860 | `applyRevision` | | | | | unread |
| IN-104 | inspect-idf/backend/routes/inspections.js:889 | `createInspection` | | | | | unread |
| IN-105 | inspect-idf/backend/routes/inspections.js:1003 | `POST /:id/photos` | | | | | unread |
| IN-106 | inspect-idf/backend/routes/inspections.js:1191 | `POST /purge` | | | | | unread |
| IN-107 | inspect-idf/backend/routes/inspections.js:1212 | `remove` | | | | | unread |
| IN-108 | inspect-idf/backend/routes/inspections.js:1246 | `GET /rotation/plan` | | | | | unread |
| IN-109 | inspect-idf/backend/routes/inspections.js:1295 | `POST /rotation/apply` | | | | | unread |
| IN-110 | inspect-idf/backend/routes/inspections.js:1310 | `GET /:id/photos/view` | | | | | unread |
| IN-111 | inspect-idf/backend/routes/inspections.js:1336 | `GET /rotation/next` | | | | | unread |
| IN-112 | inspect-idf/backend/routes/inspections.js:1361 | `GET /media-limits` | | | | | unread |
| IN-113 | inspect-idf/backend/routes/inspections.js:1366 | `GET /:id` | | | | | unread |
| IN-114 | inspect-idf/backend/routes/librenms-env.js:29 | `tempFToRangeKey` | | | | | unread |
| IN-115 | inspect-idf/backend/routes/librenms-env.js:45 | `humidityToRangeKey` | | | | | unread |
| IN-116 | inspect-idf/backend/routes/librenms-env.js:62 | `upsChargeToRangeKey` | | | | | unread |
| IN-117 | inspect-idf/backend/routes/librenms-env.js:70 | `isCurrentReading` | | | | | unread |
| IN-118 | inspect-idf/backend/routes/librenms-env.js:74 | `buildNumericField` | | | | | unread |
| IN-119 | inspect-idf/backend/routes/librenms-env.js:89 | `buildUpsChargeField` | | | | | unread |
| IN-120 | inspect-idf/backend/routes/librenms-env.js:106 | `getFetchPduEnvironment` | | | | | unread |
| IN-121 | inspect-idf/backend/routes/librenms-env.js:125 | `loadEnvironment` | | | | | unread |
| IN-122 | inspect-idf/backend/routes/librenms-env.js:148 | `normalize` | | | | | unread |
| IN-123 | inspect-idf/backend/routes/librenms-env.js:151 | `getIdfEnvironment` | | | | | unread |
| IN-124 | inspect-idf/backend/routes/librenms-env.js:172 | `availableSensors` | | | | | unread |
| IN-125 | inspect-idf/backend/routes/librenms-env.js:199 | `getInspectionEnvironment` | | | | | unread |
| IN-126 | inspect-idf/backend/routes/librenms-env.js:204 | `isDeviceId` | | | | | unread |
| IN-127 | inspect-idf/backend/routes/librenms-env.js:212 | `measured` | | | | | unread |
| IN-128 | inspect-idf/backend/routes/librenms-env.js:225 | `GET /` | | | | | unread |
| IN-129 | inspect-idf/backend/routes/options.js:9 | `all` | | | | | unread |
| IN-130 | inspect-idf/backend/routes/options.js:10 | `get` | | | | | unread |
| IN-131 | inspect-idf/backend/routes/options.js:11 | `run` | | | | | unread |
| IN-132 | inspect-idf/backend/routes/options.js:13 | `normCode` | | | | | unread |
| IN-133 | inspect-idf/backend/routes/options.js:15 | `normType` | | | | | unread |
| IN-134 | inspect-idf/backend/routes/options.js:19 | `isOptionColor` | | | | | unread |
| IN-135 | inspect-idf/backend/routes/options.js:26 | `GET /sets` | | | | | unread |
| IN-136 | inspect-idf/backend/routes/options.js:36 | `POST /sets` | | | | | unread |
| IN-137 | inspect-idf/backend/routes/options.js:66 | `PUT /sets/:code` | | | | | unread |
| IN-138 | inspect-idf/backend/routes/options.js:93 | `DELETE /sets/:idOrCode` | | | | | unread |
| IN-139 | inspect-idf/backend/routes/options.js:119 | `insertOptionValue` | | | | | unread |
| IN-140 | inspect-idf/backend/routes/options.js:166 | `GET /ui-fields` | | | | | unread |
| IN-141 | inspect-idf/backend/routes/options.js:179 | `GET /:code` | | | | | unread |
| IN-142 | inspect-idf/backend/routes/options.js:203 | `POST /values` | | | | | unread |
| IN-143 | inspect-idf/backend/routes/options.js:208 | `POST /:code/values` | | | | | unread |
| IN-144 | inspect-idf/backend/routes/options.js:213 | `PUT /:code/value-order` | | | | | unread |
| IN-145 | inspect-idf/backend/routes/options.js:239 | `PUT /values/:id` | | | | | unread |
| IN-146 | inspect-idf/backend/routes/options.js:281 | `DELETE /values/:id` | | | | | unread |
| IN-147 | inspect-idf/backend/routes/reports.js:25 | `reportRoute` | | | | | unread |
| IN-148 | inspect-idf/backend/routes/reports.js:40 | `parseDay` | | | | | unread |
| IN-149 | inspect-idf/backend/routes/reports.js:51 | `validateDates` | | | | | unread |
| IN-150 | inspect-idf/backend/routes/reports.js:64 | `isRecord` | | | | | unread |
| IN-151 | inspect-idf/backend/routes/reports.js:68 | `isFilterText` | | | | | unread |
| IN-152 | inspect-idf/backend/routes/reports.js:72 | `validateFilters` | | | | | unread |
| IN-153 | inspect-idf/backend/routes/reports.js:95 | `readChoice` | | | | | unread |
| IN-154 | inspect-idf/backend/routes/reports.js:101 | `csvCell` | | | | | unread |
| IN-155 | inspect-idf/backend/routes/reports.js:108 | `getPresetUserId` | | | | | unread |
| IN-156 | inspect-idf/backend/routes/reports.js:119 | `buildWhere` | | | | | unread |
| IN-157 | inspect-idf/backend/routes/reports.js:154 | `POST /query` | | | | | unread |
| IN-158 | inspect-idf/backend/routes/reports.js:173 | `POST /export` | | | | | unread |
| IN-159 | inspect-idf/backend/routes/reports.js:188 | `normalizeSlug` | | | | | unread |
| IN-160 | inspect-idf/backend/routes/reports.js:199 | `toArgb` | | | | | unread |
| IN-161 | inspect-idf/backend/routes/reports.js:209 | `contrastFontArgb` | | | | | unread |
| IN-162 | inspect-idf/backend/routes/reports.js:222 | `colLetter` | | | | | unread |
| IN-163 | inspect-idf/backend/routes/reports.js:271 | `canon` | | | | | unread |
| IN-164 | inspect-idf/backend/routes/reports.js:386 | `getDynValue` | | | | | unread |
| IN-165 | inspect-idf/backend/routes/reports.js:521 | `GET /presets` | | | | | unread |
| IN-166 | inspect-idf/backend/routes/reports.js:530 | `POST /presets` | | | | | unread |
| IN-167 | inspect-idf/backend/routes/reports.js:548 | `DELETE /presets/:id` | | | | | unread |
| IN-168 | inspect-idf/backend/routes/reports.js:555 | `datesBetween` | | | | | unread |
| IN-169 | inspect-idf/backend/routes/reports.js:561 | `dayKey` | | | | | unread |
| IN-170 | inspect-idf/backend/routes/reports.js:565 | `bucketKey` | | | | | unread |
| IN-171 | inspect-idf/backend/routes/reports.js:578 | `loadComplianceInputs` | | | | | unread |
| IN-172 | inspect-idf/backend/routes/reports.js:611 | `isPlanned` | | | | | unread |
| IN-173 | inspect-idf/backend/routes/reports.js:615 | `percentage` | | | | | unread |
| IN-174 | inspect-idf/backend/routes/reports.js:619 | `fetchComplianceRows` | | | | | unread |
| IN-175 | inspect-idf/backend/routes/reports.js:632 | `fetchComplianceTrend` | | | | | unread |
| IN-176 | inspect-idf/backend/routes/reports.js:665 | `POST /compliance` | | | | | unread |
| IN-177 | inspect-idf/backend/routes/reports.js:670 | `POST /compliance/export` | | | | | unread |
| IN-178 | inspect-idf/backend/routes/reports.js:694 | `POST /compliance/trend` | | | | | unread |
| IN-179 | inspect-idf/backend/routes/reports.js:699 | `POST /compliance/trend/export` | | | | | unread |
| IN-180 | inspect-idf/backend/routes/settings.js:9 | `all` | | | | | unread |
| IN-181 | inspect-idf/backend/routes/settings.js:10 | `get` | | | | | unread |
| IN-182 | inspect-idf/backend/routes/settings.js:11 | `run` | | | | | unread |
| IN-183 | inspect-idf/backend/routes/settings.js:28 | `GET /required-sets` | | | | | unread |
| IN-184 | inspect-idf/backend/routes/settings.js:35 | `saveRequiredSets` | | | | | unread |
| IN-185 | inspect-idf/backend/routes/settings.js:56 | `PUT /required-sets` | | | | | unread |
| IN-186 | inspect-idf/backend/routes/settings.js:58 | `POST /required-sets` | | | | | unread |
| IN-187 | inspect-idf/backend/routes/settings.js:61 | `GET /units` | | | | | unread |
| IN-188 | inspect-idf/backend/routes/settings.js:69 | `PUT /units` | | | | | unread |
| IN-189 | inspect-idf/backend/routes/settings.js:83 | `GET /media` | | | | | unread |
| IN-190 | inspect-idf/backend/routes/settings.js:89 | `PUT /media` | | | | | unread |
| IN-191 | inspect-idf/backend/utils/configAudit.js:9 | `auditConfig` | | | | | unread |
| IN-192 | inspect-idf/backend/utils/inspectionTime.js:6 | `parseStoredTime` | | | | | unread |
| IN-193 | inspect-idf/backend/utils/inspectionTime.js:12 | `pad` | | | | | unread |
| IN-194 | inspect-idf/backend/utils/inspectionTime.js:15 | `localDay` | | | | | unread |
| IN-195 | inspect-idf/backend/utils/inspectionTime.js:19 | `localStamp` | | | | | unread |
| IN-196 | inspect-idf/backend/utils/mediaTtl.js:3 | `normalizeMediaTtl` | | | | | unread |
| IN-197 | inspect-idf/backend/utils/mediaTtl.js:10 | `getMediaTtl` | | | | | unread |
| IN-198 | inspect-idf/backend/utils/mediaTtl.js:16 | `normalizeMediaLimits` | | | | | unread |
| IN-199 | inspect-idf/backend/utils/mediaTtl.js:17 | `limit` | | | | | unread |
| IN-200 | inspect-idf/backend/utils/mediaTtl.js:27 | `loadMediaSettings` | | | | | unread |
| IN-201 | inspect-idf/backend/utils/requiredFields.js:12 | `key` | | | | | unread |
| IN-202 | inspect-idf/backend/utils/requiredFields.js:17 | `isAnswer` | | | | | unread |
| IN-203 | inspect-idf/backend/utils/requiredFields.js:22 | `parseAdditional` | | | | | unread |
| IN-204 | inspect-idf/backend/utils/requiredFields.js:29 | `assertRequiredFields` | | | | | unread |
| IN-205 | public/inspect-idf/js/admin-required-manager.js:10 | `log` | | | | | unread |
| IN-206 | public/inspect-idf/js/admin-required-manager.js:14 | `api` | | | | | unread |
| IN-207 | public/inspect-idf/js/admin-required-manager.js:28 | `getOptionSets` | | | | | unread |
| IN-208 | public/inspect-idf/js/admin-required-manager.js:38 | `getRequiredSets` | | | | | unread |
| IN-209 | public/inspect-idf/js/admin-required-manager.js:49 | `saveRequiredSets` | | | | | unread |
| IN-210 | public/inspect-idf/js/admin-required-manager.js:63 | `invalidateRequired` | | | | | unread |
| IN-211 | public/inspect-idf/js/admin-required-manager.js:64 | `invalidateSets` | | | | | unread |
| IN-212 | public/inspect-idf/js/admin-required-manager.js:72 | `currentCodeFromSelect` | | | | | unread |
| IN-213 | public/inspect-idf/js/admin-required-manager.js:78 | `wire` | | | | | unread |
| IN-214 | public/inspect-idf/js/admin-required-manager.js:88 | `syncCheckbox` | | | | | unread |
| IN-215 | public/inspect-idf/js/admin-values-dnd.js:6 | `api` | | | | | unread |
| IN-216 | public/inspect-idf/js/admin-values-dnd.js:20 | `normalizeHex` | | | | | unread |
| IN-217 | public/inspect-idf/js/admin-values-dnd.js:33 | `presetKeyForHex` | | | | | unread |
| IN-218 | public/inspect-idf/js/admin-values-dnd.js:38 | `presetSelectHtml` | | | | | unread |
| IN-219 | public/inspect-idf/js/admin-values-dnd.js:46 | `h` | | | | | unread |
| IN-220 | public/inspect-idf/js/admin-values-dnd.js:48 | `render` | | | | | unread |
| IN-221 | public/inspect-idf/js/admin-values-dnd.js:227 | `loadValues` | | | | | unread |
| IN-222 | public/inspect-idf/js/admin.js:2 | `api` | | | | | unread |
| IN-223 | public/inspect-idf/js/admin.js:5 | `normalizeHex` | | | | | unread |
| IN-224 | public/inspect-idf/js/admin.js:12 | `presetValueForHex` | | | | | unread |
| IN-225 | public/inspect-idf/js/admin.js:18 | `getRequiredSets` | | | | | unread |
| IN-226 | public/inspect-idf/js/admin.js:32 | `saveRequiredSets` | | | | | unread |
| IN-227 | public/inspect-idf/js/admin.js:47 | `escapeAttribute` | | | | | unread |
| IN-228 | public/inspect-idf/js/admin.js:60 | `renderDaysCheckboxes` | | | | | unread |
| IN-229 | public/inspect-idf/js/admin.js:71 | `collectDaysFrom` | | | | | unread |
| IN-230 | public/inspect-idf/js/admin.js:76 | `loadUnits` | | | | | unread |
| IN-231 | public/inspect-idf/js/admin.js:95 | `initAddDays` | | | | | unread |
| IN-232 | public/inspect-idf/js/admin.js:101 | `loadIDFs` | | | | | unread |
| IN-233 | public/inspect-idf/js/admin.js:179 | `loadSets` | | | | | unread |
| IN-234 | public/inspect-idf/js/admin.js:192 | `loadValuesFor` | | | | | unread |
| IN-235 | public/inspect-idf/js/admin.js:304 | `initNewValuePalette` | | | | | unread |
| IN-236 | public/inspect-idf/js/admin.js:341 | `loadMedia` | | | | | unread |
| IN-237 | public/inspect-idf/js/admin.js:353 | `collectAllowedDays` | | | | | unread |
| IN-238 | public/inspect-idf/js/admin.js:365 | `syncRequiredBadges` | | | | | unread |
| IN-239 | public/inspect-idf/js/admin.js:386 | `api` | | | | | unread |
| IN-240 | public/inspect-idf/js/admin.js:425 | `applyTypeUi` | | | | | unread |
| IN-241 | public/inspect-idf/js/admin.js:435 | `refreshTypeUi` | | | | | unread |
| IN-242 | public/inspect-idf/js/admin.js:463 | `postNewSet` | | | | | unread |
| IN-243 | public/inspect-idf/js/admin.js:528 | `saveCurrentSetMeta` | | | | | unread |
| IN-244 | public/inspect-idf/js/admin.js:560 | `hookDeleteBtn` | | | | | unread |
| IN-245 | public/inspect-idf/js/admin.js:584 | `hookValuesAddBtn` | | | | | unread |
| IN-246 | public/inspect-idf/js/feedback.js:20 | `notify` | | | | | unread |
| IN-247 | public/inspect-idf/js/feedback.js:24 | `ask` | | | | | unread |
| IN-248 | public/inspect-idf/js/inspection-lightbox-addon.js:21 | `refreshUrls` | | | | | unread |
| IN-249 | public/inspect-idf/js/inspection-lightbox-addon.js:36 | `showPhoto` | | | | | unread |
| IN-250 | public/inspect-idf/js/inspection.js:3 | `__parseSQLUTC` | | | | | unread |
| IN-251 | public/inspect-idf/js/inspection.js:16 | `fmtLocal12Full` | | | | | unread |
| IN-252 | public/inspect-idf/js/inspection.js:26 | `extraFields` | | | | | unread |
| IN-253 | public/inspect-idf/js/inspection.js:30 | `key` | | | | | unread |
| IN-254 | public/inspect-idf/js/inspection.js:47 | `q` | | | | | unread |
| IN-255 | public/inspect-idf/js/inspection.js:48 | `api` | | | | | unread |
| IN-256 | public/inspect-idf/js/inspection.js:50 | `loadDetail` | | | | | unread |
| IN-257 | public/inspect-idf/js/inspections.js:3 | `__parseSQLUTC` | | | | | unread |
| IN-258 | public/inspect-idf/js/inspections.js:16 | `fmtLocal12Full` | | | | | unread |
| IN-259 | public/inspect-idf/js/inspections.js:24 | `fetchCalendarCounts` | | | | | unread |
| IN-260 | public/inspect-idf/js/inspections.js:42 | `attachPullToRefresh` | | | | | unread |
| IN-261 | public/inspect-idf/js/inspections.js:64 | `api` | | | | | unread |
| IN-262 | public/inspect-idf/js/inspections.js:70 | `currentInspectionRange` | | | | | unread |
| IN-263 | public/inspect-idf/js/inspections.js:78 | `load` | | | | | unread |
| IN-264 | public/inspect-idf/js/inspections.js:113 | `ymd` | | | | | unread |
| IN-265 | public/inspect-idf/js/inspections.js:115 | `renderCalendar` | | | | | unread |
| IN-266 | public/inspect-idf/js/inspections.js:168 | `draw` | | | | | unread |
| IN-267 | public/inspect-idf/js/inspections.js:169 | `refresh` | | | | | unread |
| IN-268 | public/inspect-idf/js/inspections.js:172 | `ymd` | | | | | unread |
| IN-269 | public/inspect-idf/js/inspections.js:228 | `onCalendarClick` | | | | | unread |
| IN-270 | public/inspect-idf/js/inspections.js:252 | `showInspectionMessage` | | | | | unread |
| IN-271 | public/inspect-idf/js/inspections.js:256 | `exportCurrentToCSV` | | | | | unread |
| IN-272 | public/inspect-idf/js/inspections.js:285 | `applyRangeFromInputs` | | | | | unread |
| IN-273 | public/inspect-idf/js/inspections.js:301 | `applyRangePreset` | | | | | unread |
| IN-274 | public/inspect-idf/js/inspections.js:303 | `pad` | | | | | unread |
| IN-275 | public/inspect-idf/js/inspections.js:304 | `ymd` | | | | | unread |
| IN-276 | public/inspect-idf/js/inspections.js:361 | `updateExportButtonLabel` | | | | | unread |
| IN-277 | public/inspect-idf/js/inspector.js:34 | `formatAttachmentError` | | | | | unread |
| IN-278 | public/inspect-idf/js/inspector.js:38 | `mb` | | | | | unread |
| IN-279 | public/inspect-idf/js/inspector.js:49 | `bytesHuman` | | | | | unread |
| IN-280 | public/inspect-idf/js/inspector.js:57 | `escapeHtml` | | | | | unread |
| IN-281 | public/inspect-idf/js/inspector.js:66 | `fileKey` | | | | | unread |
| IN-282 | public/inspect-idf/js/inspector.js:71 | `loadPhotoLimits` | | | | | unread |
| IN-283 | public/inspect-idf/js/inspector.js:81 | `__syncPhotoInputFiles` | | | | | unread |
| IN-284 | public/inspect-idf/js/inspector.js:93 | `__clearSelectedPhotos` | | | | | unread |
| IN-285 | public/inspect-idf/js/inspector.js:101 | `__addSelectedPhotos` | | | | | unread |
| IN-286 | public/inspect-idf/js/inspector.js:135 | `requiredFieldKey` | | | | | unread |
| IN-287 | public/inspect-idf/js/inspector.js:140 | `markRequiredFields` | | | | | unread |
| IN-288 | public/inspect-idf/js/inspector.js:164 | `loadRequiredFieldMarkers` | | | | | unread |
| IN-289 | public/inspect-idf/js/inspector.js:175 | `renderDynamicSets` | | | | | unread |
| IN-290 | public/inspect-idf/js/inspector.js:204 | `renderExtraFields` | | | | | unread |
| IN-291 | public/inspect-idf/js/inspector.js:215 | `fillSelect` | | | | | unread |
| IN-292 | public/inspect-idf/js/inspector.js:231 | `api` | | | | | unread |
| IN-293 | public/inspect-idf/js/inspector.js:240 | `loadIDFsSelect` | | | | | unread |
| IN-294 | public/inspect-idf/js/inspector.js:247 | `loadNextIDF` | | | | | unread |
| IN-295 | public/inspect-idf/js/inspector.js:268 | `loadNextIDFAndEnvironment` | | | | | unread |
| IN-296 | public/inspect-idf/js/inspector.js:283 | `newInspectionSubmissionId` | | | | | unread |
| IN-297 | public/inspect-idf/js/inspector.js:288 | `readPendingInspection` | | | | | unread |
| IN-298 | public/inspect-idf/js/inspector.js:295 | `writePendingInspection` | | | | | unread |
| IN-299 | public/inspect-idf/js/inspector.js:299 | `clearPendingInspection` | | | | | unread |
| IN-300 | public/inspect-idf/js/inspector.js:307 | `lockPendingInspectionFields` | | | | | unread |
| IN-301 | public/inspect-idf/js/inspector.js:321 | `showPendingInspectionValues` | | | | | unread |
| IN-302 | public/inspect-idf/js/inspector.js:324 | `put` | | | | | unread |
| IN-303 | public/inspect-idf/js/inspector.js:333 | `setInspectionSaveUi` | | | | | unread |
| IN-304 | public/inspect-idf/js/inspector.js:355 | `inspectionErrorText` | | | | | unread |
| IN-305 | public/inspect-idf/js/inspector.js:378 | `isRecoverableAttachmentSizeFailure` | | | | | unread |
| IN-306 | public/inspect-idf/js/inspector.js:382 | `invalidateRecoverableAttachmentError` | | | | | unread |
| IN-307 | public/inspect-idf/js/inspector.js:392 | `readInspectionStatus` | | | | | unread |
| IN-308 | public/inspect-idf/js/inspector.js:396 | `scheduleInspectionRecovery` | | | | | unread |
| IN-309 | public/inspect-idf/js/inspector.js:401 | `confirmInspectionSaved` | | | | | unread |
| IN-310 | public/inspect-idf/js/inspector.js:416 | `handleInspectionFailure` | | | | | unread |
| IN-311 | public/inspect-idf/js/inspector.js:457 | `uploadInspectionPhotos` | | | | | unread |
| IN-312 | public/inspect-idf/js/inspector.js:480 | `recoverPendingInspection` | | | | | unread |
| IN-313 | public/inspect-idf/js/inspector.js:508 | `submitInspectionOnce` | | | | | unread |
| IN-314 | public/inspect-idf/js/inspector.js:617 | `__revokePreviews` | | | | | unread |
| IN-315 | public/inspect-idf/js/inspector.js:619 | `__renderPhotoList` | | | | | unread |
| IN-316 | public/inspect-idf/js/inspector.js:640 | `__renderPreviews` | | | | | unread |
| IN-317 | public/inspect-idf/js/inspector.js:707 | `__lnmsClearEnv` | | | | | unread |
| IN-318 | public/inspect-idf/js/inspector.js:720 | `__lnmsFindSelect` | | | | | unread |
| IN-319 | public/inspect-idf/js/inspector.js:740 | `__lnmsShowBadge` | | | | | unread |
| IN-320 | public/inspect-idf/js/inspector.js:755 | `__lnmsFmtTime` | | | | | unread |
| IN-321 | public/inspect-idf/js/inspector.js:767 | `__lnmsApplyField` | | | | | unread |
| IN-322 | public/inspect-idf/js/inspector.js:814 | `autoFillIdfFromLibreNMS` | | | | | unread |
| IN-323 | public/inspect-idf/js/inspector.js:843 | `applyPdu` | | | | | unread |
| IN-324 | public/inspect-idf/js/inspector.js:858 | `applyUps` | | | | | unread |
| IN-325 | public/inspect-idf/js/inspector.js:885 | `showToast` | | | | | unread |
| IN-326 | public/inspect-idf/js/reports-charts.js:4 | `aggBy` | | | | | unread |
| IN-327 | public/inspect-idf/js/reports-charts.js:5 | `aggByDate` | | | | | unread |
| IN-328 | public/inspect-idf/js/reports-charts.js:7 | `makeChart` | | | | | unread |
| IN-329 | public/inspect-idf/js/reports-charts.js:11 | `drawCharts` | | | | | unread |
| IN-330 | public/inspect-idf/js/reports-trend.js:3 | `drawTrendChart` | | | | | unread |
| IN-331 | public/inspect-idf/js/reports.js:3 | `fmt` | | | | | unread |
| IN-332 | public/inspect-idf/js/reports.js:4 | `startOfWeek` | | | | | unread |
| IN-333 | public/inspect-idf/js/reports.js:5 | `startOfMonth` | | | | | unread |
| IN-334 | public/inspect-idf/js/reports.js:6 | `endOfMonth` | | | | | unread |
| IN-335 | public/inspect-idf/js/reports.js:7 | `applyQuickRange` | | | | | unread |
| IN-336 | public/inspect-idf/js/reports.js:18 | `getMulti` | | | | | unread |
| IN-337 | public/inspect-idf/js/reports.js:21 | `syncWeekdayChipsFromSelect` | | | | | unread |
| IN-338 | public/inspect-idf/js/reports.js:31 | `initWeekdayChips` | | | | | unread |
| IN-339 | public/inspect-idf/js/reports.js:47 | `api` | | | | | unread |
| IN-340 | public/inspect-idf/js/reports.js:60 | `setReportStatus` | | | | | unread |
| IN-341 | public/inspect-idf/js/reports.js:64 | `reportRequest` | | | | | unread |
| IN-342 | public/inspect-idf/js/reports.js:84 | `loadSets` | | | | | unread |
| IN-343 | public/inspect-idf/js/reports.js:107 | `populateGroupByOptions` | | | | | unread |
| IN-344 | public/inspect-idf/js/reports.js:125 | `loadIDFs` | | | | | unread |
| IN-345 | public/inspect-idf/js/reports.js:146 | `addFilterRow` | | | | | unread |
| IN-346 | public/inspect-idf/js/reports.js:162 | `updateVals` | | | | | unread |
| IN-347 | public/inspect-idf/js/reports.js:174 | `collectFilters` | | | | | unread |
| IN-348 | public/inspect-idf/js/reports.js:187 | `search` | | | | | unread |
| IN-349 | public/inspect-idf/js/reports.js:216 | `labelOf` | | | | | unread |
| IN-350 | public/inspect-idf/js/reports.js:230 | `prettyKey` | | | | | unread |
| IN-351 | public/inspect-idf/js/reports.js:250 | `slugOf` | | | | | unread |
| IN-352 | public/inspect-idf/js/reports.js:272 | `headerLabelForKey` | | | | | unread |
| IN-353 | public/inspect-idf/js/reports.js:339 | `loadPresets` | | | | | unread |
| IN-354 | public/inspect-idf/js/reports.js:346 | `currentPayload` | | | | | unread |
| IN-355 | public/inspect-idf/js/reports.js:399 | `groupReportRows` | | | | | unread |
| IN-356 | public/inspect-idf/js/reports.js:402 | `labelOfLocal` | | | | | unread |
| IN-357 | public/inspect-idf/js/reports.js:475 | `renderGrouped` | | | | | unread |
| IN-358 | public/inspect-idf/js/reports.js:507 | `compliancePayload` | | | | | unread |
| IN-359 | public/inspect-idf/js/reports.js:514 | `loadCompliance` | | | | | unread |
| IN-360 | public/inspect-idf/js/reports.js:541 | `exportGroupedCSV` | | | | | unread |
| IN-361 | public/inspect-idf/js/reports.js:555 | `copyCurl` | | | | | unread |
| IN-362 | public/inspect-idf/js/reports.js:557 | `quote` | | | | | unread |
| IN-363 | public/inspect-idf/js/reports.js:577 | `buildTrend` | | | | | unread |
| IN-364 | public/inspect-idf/js/safe-render.js:2 | `escapeHtml` | | | | | unread |
| IN-365 | public/inspect-idf/js/safe-render.js:7 | `csvCell` | | | | | unread |
| IN-366 | test/inspect-idf-idempotency.test.js:12 | `pngFixture` | | | | | unread |
| IN-367 | test/inspect-idf-idempotency.test.js:17 | `withServer` | | | | | unread |
| IN-368 | test/inspect-idf-idempotency.test.js:29 | `clearInspectModules` | | | | | unread |
| IN-369 | test/inspect-idf-idempotency.test.js:69 | `createInspection` | | | | | unread |
| IN-370 | test/inspect-idf-idempotency.test.js:97 | `createInspection` | | | | | unread |
| IN-371 | test/inspect-idf-idempotency.test.js:112 | `createInspection` | | | | | unread |
| IN-372 | test/inspect-idf-idempotency.test.js:241 | `postSave` | | | | | unread |
| IN-373 | test/inspect-idf-idempotency.test.js:242 | `post` | | | | | unread |
| IN-374 | test/inspect-idf-idempotency.test.js:324 | `uploadPhoto` | | | | | unread |
| IN-375 | test/inspect-idf-idempotency.test.js:369 | `uploadForSizeRetry` | | | | | unread |
| IN-376 | test/inspect-idf-option-values.test.js:13 | `open` | | | | | unread |
| IN-377 | test/inspect-idf-option-values.test.js:14 | `inactive` | | | | | unread |
| IN-378 | test/inspect-idf-reports.test.js:34 | `post` | | | | | unread |
| IN-379 | test/inspect-idf-reports.test.js:40 | `expectError` | | | | | unread |
| IN-380 | test/inspect-idf-required-fields.test.js:9 | `database` | | | | | unread |
| IN-381 | test/inspect-idf-rereview.test.js:12 | `read` | | | | | unread |
| IN-382 | test/inspect-idf-rereview.test.js:13 | `adminSource` | | | | | unread |
| IN-383 | test/inspect-idf-rereview.test.js:63 | `request` | | | | | unread |
| IN-384 | test/inspect-idf-rereview.test.js:67 | `json` | | | | | unread |
| IN-385 | test/inspect-idf-rereview.test.js:72 | `idf` | | | | | unread |
| IN-386 | test/inspect-idf-rereview.test.js:77 | `insert` | | | | | unread |
| IN-387 | test/inspect-idf-rereview.test.js:114 | `api` | | | | | unread |
| IN-388 | test/inspect-idf-rereview.test.js:217 | `fetch` | | | | | unread |
| IN-389 | test/inspect-idf-review-remediation.test.js:60 | `put` | | | | | unread |
| IN-390 | test/inspect-idf-rotation-media.test.js:36 | `json` | | | | | unread |
| IN-391 | test/inspect-idf-rotation-media.test.js:41 | `write` | | | | | unread |
| IN-392 | test/inspect-idf-storage-cache.test.js:12 | `serve` | | | | | unread |
| IN-393 | test/inspect-idf-storage-cache.test.js:70 | `request` | | | | | unread |
| IN-394 | test/inspect-idf-storage-cache.test.js:151 | `request` | | | | | unread |
