# Function ledger: CL

Process: docs/process/PORTING.md. Verify with `node tools/ledger.mjs check <this file>`.

## Files

| File | Lines | Read ranges | State |
|---|---|---|---|
| routes/submission.js | 914 | | unread |
| routes/evidence.js | 305 | | unread |
| routes/formEditor.js | 57 | | unread |
| routes/history.js | 283 | | unread |
| routes/config.js | 31 | | unread |
| utils/checklistEvidenceProviders.js | 113 | | unread |
| utils/checklistSubmissionStore.js | 179 | | unread |
| utils/evidencePolicy.js | 24 | | unread |
| utils/pdfUtil.js | 1057 | | unread |
| utils/validators.js | 76 | | unread |
| test/checklist-idempotency.test.js | 129 | | unread |
| test/history-access.test.js | 47 | | unread |
| test/history.test.js | 144 | | unread |
| test/pdf-injection.test.js | 53 | | unread |
| test/pdfUtil.test.js | 625 | | unread |
| test/v7-lot10.test.js | 443 | | unread |
| public/app.js | 3748 | | unread |

## Functions

| ID | V7 (file:line) | What it does | Decision | Approved | V8 | Test | Status |
|---|---|---|---|---|---|---|---|
| CL-001 | routes/submission.js:82 | `safeName` | | | | | unread |
| CL-002 | routes/submission.js:118 | `tsNow` | | | | | unread |
| CL-003 | routes/submission.js:120 | `pad` | | | | | unread |
| CL-004 | routes/submission.js:131 | `summarizeFields` | | | | | unread |
| CL-005 | routes/submission.js:135 | `resolveLogoPath` | | | | | unread |
| CL-006 | routes/submission.js:149 | `buildPdfAndZipPaths` | | | | | unread |
| CL-007 | routes/submission.js:163 | `unlinkIfExists` | | | | | unread |
| CL-008 | routes/submission.js:170 | `cleanupGeneratedArtifacts` | | | | | unread |
| CL-009 | routes/submission.js:176 | `cleanupDirectEvidenceFiles` | | | | | unread |
| CL-010 | routes/submission.js:180 | `makeConfigError` | | | | | unread |
| CL-011 | routes/submission.js:188 | `makeSubmissionError` | | | | | unread |
| CL-012 | routes/submission.js:196 | `getSubmissionOwner` | | | | | unread |
| CL-013 | routes/submission.js:201 | `readExecutionId` | | | | | unread |
| CL-014 | routes/submission.js:214 | `submissionRequestHash` | | | | | unread |
| CL-015 | routes/submission.js:232 | `toSmtpConfig` | | | | | unread |
| CL-016 | routes/submission.js:245 | `parseEvidenceRefs` | | | | | unread |
| CL-017 | routes/submission.js:271 | `resolveEvidenceRefFiles` | | | | | unread |
| CL-018 | routes/submission.js:287 | `parseRowNotes` | | | | | unread |
| CL-019 | routes/submission.js:298 | `joinNotes` | | | | | unread |
| CL-020 | routes/submission.js:308 | `safeBaseURL` | | | | | unread |
| CL-021 | routes/submission.js:321 | `buildPublicUrls` | | | | | unread |
| CL-022 | routes/submission.js:336 | `GET /:executionId/status` | | | | | unread |
| CL-023 | routes/submission.js:358 | `POST /` | | | | | unread |
| CL-024 | routes/submission.js:499 | `requireSourceNote` | | | | | unread |
| CL-025 | routes/submission.js:660 | `pad` | | | | | unread |
| CL-026 | routes/evidence.js:37 | `safeId` | | | | | unread |
| CL-027 | routes/evidence.js:44 | `generateUploadId` | | | | | unread |
| CL-028 | routes/evidence.js:48 | `uploadOwner` | | | | | unread |
| CL-029 | routes/evidence.js:55 | `safeName` | | | | | unread |
| CL-030 | routes/evidence.js:65 | `chunkDir` | | | | | unread |
| CL-031 | routes/evidence.js:69 | `metaPath` | | | | | unread |
| CL-032 | routes/evidence.js:75 | `cleanupExpiredUploads` | | | | | unread |
| CL-033 | routes/evidence.js:93 | `pendingUploads` | | | | | unread |
| CL-034 | routes/evidence.js:96 | `readMeta` | | | | | unread |
| CL-035 | routes/evidence.js:113 | `receivedBytes` | | | | | unread |
| CL-036 | routes/evidence.js:120 | `POST /init` | | | | | unread |
| CL-037 | routes/evidence.js:215 | `POST /complete` | | | | | unread |
| CL-038 | routes/evidence.js:283 | `POST /abort` | | | | | unread |
| CL-039 | routes/formEditor.js:21 | `readForm` | | | | | unread |
| CL-040 | routes/formEditor.js:22 | `revisionOf` | | | | | unread |
| CL-041 | routes/formEditor.js:25 | `GET /` | | | | | unread |
| CL-042 | routes/formEditor.js:32 | `POST /` | | | | | unread |
| CL-043 | routes/history.js:15 | `isInside` | | | | | unread |
| CL-044 | routes/history.js:20 | `safeUnlink` | | | | | unread |
| CL-045 | routes/history.js:34 | `readHistory` | | | | | unread |
| CL-046 | routes/history.js:39 | `classifyHistoryRecord` | | | | | unread |
| CL-047 | routes/history.js:82 | `isDateInput` | | | | | unread |
| CL-048 | routes/history.js:86 | `toLocalDateKey` | | | | | unread |
| CL-049 | routes/history.js:99 | `historyDateKey` | | | | | unread |
| CL-050 | routes/history.js:113 | `normalizeHistoryQuery` | | | | | unread |
| CL-051 | routes/history.js:126 | `filterHistory` | | | | | unread |
| CL-052 | routes/history.js:146 | `GET /` | | | | | unread |
| CL-053 | routes/history.js:157 | `GET /download/:filename` | | | | | unread |
| CL-054 | routes/history.js:171 | `storedFile` | | | | | unread |
| CL-055 | routes/history.js:180 | `writeHistoryArchive` | | | | | unread |
| CL-056 | routes/history.js:186 | `abort` | | | | | unread |
| CL-057 | routes/history.js:214 | `removeArchivedEntries` | | | | | unread |
| CL-058 | routes/history.js:251 | `DELETE /` | | | | | unread |
| CL-059 | routes/config.js:17 | `GET /public` | | | | | unread |
| CL-060 | utils/checklistEvidenceProviders.js:12 | `allowedInputTypes` | | | | | unread |
| CL-061 | utils/checklistEvidenceProviders.js:16 | `isNetworkWatchInput` | | | | | unread |
| CL-062 | utils/checklistEvidenceProviders.js:20 | `isPduEnvironmentInput` | | | | | unread |
| CL-063 | utils/checklistEvidenceProviders.js:24 | `normalizeChecklistFormSpec` | | | | | unread |
| CL-064 | utils/checklistEvidenceProviders.js:45 | `validateChecklistAnswers` | | | | | unread |
| CL-065 | utils/checklistEvidenceProviders.js:83 | `describePduSnapshot` | | | | | unread |
| CL-066 | utils/checklistEvidenceProviders.js:84 | `counts` | | | | | unread |
| CL-067 | utils/checklistEvidenceProviders.js:94 | `hasOperatorAnswer` | | | | | unread |
| CL-068 | utils/checklistEvidenceProviders.js:95 | `isManual` | | | | | unread |
| CL-069 | utils/checklistSubmissionStore.js:8 | `parseJson` | | | | | unread |
| CL-070 | utils/checklistSubmissionStore.js:12 | `publicRecord` | | | | | unread |
| CL-071 | utils/checklistSubmissionStore.js:25 | `makeConflict` | | | | | unread |
| CL-072 | utils/checklistSubmissionStore.js:34 | `interruptedResponse` | | | | | unread |
| CL-073 | utils/checklistSubmissionStore.js:45 | `isAbandoned` | | | | | unread |
| CL-074 | utils/checklistSubmissionStore.js:49 | `createChecklistSubmissionStore` | | | | | unread |
| CL-075 | utils/checklistSubmissionStore.js:137 | `claim` | | | | | unread |
| CL-076 | utils/checklistSubmissionStore.js:141 | `get` | | | | | unread |
| CL-077 | utils/checklistSubmissionStore.js:145 | `complete` | | | | | unread |
| CL-078 | utils/checklistSubmissionStore.js:149 | `fail` | | | | | unread |
| CL-079 | utils/evidencePolicy.js:15 | `isAllowedEvidenceName` | | | | | unread |
| CL-080 | utils/evidencePolicy.js:19 | `evidenceTypeMessage` | | | | | unread |
| CL-081 | utils/pdfUtil.js:29 | `commonCSS` | | | | | unread |
| CL-082 | utils/pdfUtil.js:97 | `pad` | | | | | unread |
| CL-083 | utils/pdfUtil.js:102 | `pad` | | | | | unread |
| CL-084 | utils/pdfUtil.js:123 | `inlineImageAsDataURL` | | | | | unread |
| CL-085 | utils/pdfUtil.js:143 | `isIssueStatus` | | | | | unread |
| CL-086 | utils/pdfUtil.js:166 | `statusBadge` | | | | | unread |
| CL-087 | utils/pdfUtil.js:189 | `statusPill` | | | | | unread |
| CL-088 | utils/pdfUtil.js:198 | `buildKpiRow` | | | | | unread |
| CL-089 | utils/pdfUtil.js:208 | `buildMetaGrid` | | | | | unread |
| CL-090 | utils/pdfUtil.js:216 | `buildNoteCallout` | | | | | unread |
| CL-091 | utils/pdfUtil.js:232 | `classifyChecklistField` | | | | | unread |
| CL-092 | utils/pdfUtil.js:243 | `powerBreakdown` | | | | | unread |
| CL-093 | utils/pdfUtil.js:247 | `upsBreakdown` | | | | | unread |
| CL-094 | utils/pdfUtil.js:257 | `checklistStatusDot` | | | | | unread |
| CL-095 | utils/pdfUtil.js:261 | `buildChecklistStatusCell` | | | | | unread |
| CL-096 | utils/pdfUtil.js:273 | `buildChecklistResultCell` | | | | | unread |
| CL-097 | utils/pdfUtil.js:316 | `buildLibrenmsSection` | | | | | unread |
| CL-098 | utils/pdfUtil.js:339 | `buildPduRow` | | | | | unread |
| CL-099 | utils/pdfUtil.js:364 | `buildPduTable` | | | | | unread |
| CL-100 | utils/pdfUtil.js:381 | `buildUpsRow` | | | | | unread |
| CL-101 | utils/pdfUtil.js:405 | `buildUpsTable` | | | | | unread |
| CL-102 | utils/pdfUtil.js:500 | `buildNetworkWatchSection` | | | | | unread |
| CL-103 | utils/pdfUtil.js:608 | `buildHTML` | | | | | unread |
| CL-104 | utils/pdfUtil.js:889 | `openPage` | | | | | unread |
| CL-105 | utils/pdfUtil.js:913 | `openReportPage` | | | | | unread |
| CL-106 | utils/pdfUtil.js:927 | `renderPdf` | | | | | unread |
| CL-107 | utils/pdfUtil.js:937 | `createPDF` | | | | | unread |
| CL-108 | utils/pdfUtil.js:974 | `createIDFPDFChecklistStyle` | | | | | unread |
| CL-109 | utils/pdfUtil.js:977 | `esc` | | | | | unread |
| CL-110 | utils/pdfUtil.js:979 | `pad` | | | | | unread |
| CL-111 | utils/validators.js:9 | `sanitizeString` | | | | | unread |
| CL-112 | utils/validators.js:14 | `plainText` | | | | | unread |
| CL-113 | utils/validators.js:21 | `handleValidation` | | | | | unread |
| CL-114 | test/checklist-idempotency.test.js:17 | `fixtureStore` | | | | | unread |
| CL-115 | test/pdf-injection.test.js:12 | `listener` | | | | | unread |
| CL-116 | test/pdf-injection.test.js:20 | `outputFile` | | | | | unread |
| CL-117 | test/pdfUtil.test.js:18 | `pduRow` | | | | | unread |
| CL-118 | test/pdfUtil.test.js:31 | `upsRow` | | | | | unread |
| CL-119 | test/pdfUtil.test.js:44 | `pduSnapshot` | | | | | unread |
| CL-120 | test/pdfUtil.test.js:63 | `networkWatchSnapshot` | | | | | unread |
| CL-121 | test/pdfUtil.test.js:80 | `countPdfPages` | | | | | unread |
| CL-122 | test/pdfUtil.test.js:101 | `buildRepresentativeArgs` | | | | | unread |
| CL-123 | test/v7-lot10.test.js:17 | `read` | | | | | unread |
| CL-124 | test/v7-lot10.test.js:50 | `serve` | | | | | unread |
| CL-125 | test/v7-lot10.test.js:58 | `call` | | | | | unread |
| CL-126 | test/v7-lot10.test.js:70 | `keepFiles` | | | | | unread |
| CL-127 | test/v7-lot10.test.js:78 | `checklist` | | | | | unread |
| CL-128 | test/v7-lot10.test.js:99 | `fakeLibreNms` | | | | | unread |
| CL-129 | test/v7-lot10.test.js:112 | `powerRoutes` | | | | | unread |
| CL-130 | test/v7-lot10.test.js:152 | `chunk` | | | | | unread |
| CL-131 | test/v7-lot10.test.js:345 | `color` | | | | | unread |
| CL-132 | test/v7-lot10.test.js:346 | `rgb` | | | | | unread |
| CL-133 | test/v7-lot10.test.js:347 | `luminance` | | | | | unread |
| CL-134 | test/v7-lot10.test.js:375 | `idfApp` | | | | | unread |
| CL-135 | test/v7-lot10.test.js:426 | `control` | | | | | unread |
| CL-136 | public/app.js:2137 | `checklistTabIcon` | | | | | unread |
| CL-137 | public/app.js:2140 | `renderChecklist` | | | | | unread |
| CL-138 | public/app.js:2175 | `setView` | | | | | unread |
| CL-139 | public/app.js:2202 | `formRowTemplate` | | | | | unread |
| CL-140 | public/app.js:2232 | `renderFormEditor` | | | | | unread |
| CL-141 | public/app.js:2283 | `updateTotals` | | | | | unread |
| CL-142 | public/app.js:2295 | `wireInputsForRow` | | | | | unread |
| CL-143 | public/app.js:2307 | `renderRows` | | | | | unread |
| CL-144 | public/app.js:2328 | `loadForm` | | | | | unread |
| CL-145 | public/app.js:2365 | `renderFillForm` | | | | | unread |
| CL-146 | public/app.js:2370 | `__escHtml` | | | | | unread |
| CL-147 | public/app.js:2378 | `__escAttr` | | | | | unread |
| CL-148 | public/app.js:2379 | `__normUrl` | | | | | unread |
| CL-149 | public/app.js:2472 | `rowLabel` | | | | | unread |
| CL-150 | public/app.js:2474 | `rowKey` | | | | | unread |
| CL-151 | public/app.js:2480 | `readDraft` | | | | | unread |
| CL-152 | public/app.js:2486 | `clearDraft` | | | | | unread |
| CL-153 | public/app.js:2487 | `rowNote` | | | | | unread |
| CL-154 | public/app.js:2493 | `saveDraft` | | | | | unread |
| CL-155 | public/app.js:2511 | `restoredNotes` | | | | | unread |
| CL-156 | public/app.js:2538 | `pduFmtDate` | | | | | unread |
| CL-157 | public/app.js:2543 | `pduStatusClass` | | | | | unread |
| CL-158 | public/app.js:2548 | `pduRowClass` | | | | | unread |
| CL-159 | public/app.js:2556 | `_pduRow` | | | | | unread |
| CL-160 | public/app.js:2590 | `_upsRow` | | | | | unread |
| CL-161 | public/app.js:2621 | `_pduTable` | | | | | unread |
| CL-162 | public/app.js:2637 | `_upsTable` | | | | | unread |
| CL-163 | public/app.js:2652 | `_pill` | | | | | unread |
| CL-164 | public/app.js:2657 | `operatorNoteLabel` | | | | | unread |
| CL-165 | public/app.js:2663 | `pduRenderData` | | | | | unread |
| CL-166 | public/app.js:2787 | `initPduWidget` | | | | | unread |
| CL-167 | public/app.js:2792 | `loadPduData` | | | | | unread |
| CL-168 | public/app.js:2811 | `wireControls` | | | | | unread |
| CL-169 | public/app.js:2856 | `nwStatusText` | | | | | unread |
| CL-170 | public/app.js:2864 | `renderNetworkWatchData` | | | | | unread |
| CL-171 | public/app.js:2889 | `initNetworkWatchWidget` | | | | | unread |
| CL-172 | public/app.js:2893 | `saveCurrentNote` | | | | | unread |
| CL-173 | public/app.js:2898 | `loadNetworkWatchData` | | | | | unread |
| CL-174 | public/app.js:2961 | `createSubmissionId` | | | | | unread |
| CL-175 | public/app.js:2969 | `readPendingSubmission` | | | | | unread |
| CL-176 | public/app.js:2976 | `savePendingSubmission` | | | | | unread |
| CL-177 | public/app.js:2980 | `clearPendingSubmission` | | | | | unread |
| CL-178 | public/app.js:2987 | `mayHaveBeenEmailed` | | | | | unread |
| CL-179 | public/app.js:2992 | `lookUpSubmission` | | | | | unread |
| CL-180 | public/app.js:3007 | `showRecovery` | | | | | unread |
| CL-181 | public/app.js:3011 | `recoveredText` | | | | | unread |
| CL-182 | public/app.js:3016 | `recoverPendingSubmission` | | | | | unread |
| CL-183 | public/app.js:3043 | `resumeSubmission` | | | | | unread |
| CL-184 | public/app.js:3068 | `bytesHuman` | | | | | unread |
| CL-185 | public/app.js:3076 | `escapeHtml` | | | | | unread |
| CL-186 | public/app.js:3085 | `fileKey` | | | | | unread |
| CL-187 | public/app.js:3087 | `renderEvidenceList` | | | | | unread |
| CL-188 | public/app.js:3117 | `addFiles` | | | | | unread |
| CL-189 | public/app.js:3138 | `uploadEvidenceChunked` | | | | | unread |
| CL-190 | public/app.js:3191 | `uploadAllEvidence` | | | | | unread |
| CL-191 | public/app.js:3387 | `renderHistory` | | | | | unread |
| CL-192 | public/app.js:3435 | `hasActiveFilters` | | | | | unread |
| CL-193 | public/app.js:3439 | `historyTypeKey` | | | | | unread |
| CL-194 | public/app.js:3455 | `historyTypeLabel` | | | | | unread |
| CL-195 | public/app.js:3462 | `historyFilterQuery` | | | | | unread |
| CL-196 | public/app.js:3473 | `renderItems` | | | | | unread |
| CL-197 | public/app.js:3500 | `updateInfo` | | | | | unread |
| CL-198 | public/app.js:3506 | `slicePage` | | | | | unread |
| CL-199 | public/app.js:3511 | `tryServerPage` | | | | | unread |
| CL-200 | public/app.js:3523 | `load` | | | | | unread |
| CL-201 | public/app.js:3557 | `showPage` | | | | | unread |
| CL-202 | public/app.js:1714 | Zona de peligro del admin: archiva y borra historial por tipo escribiendo CLEAR | | | | | unread |
| CL-203 | public/app.js:3214 | envío del checklist: recoge respuestas, valida, confirma filas y llama POST /api/submission | | | | | unread |
| CL-204 | public/app.js:3693 | capa de ocupado "Guardando checklist" durante el envío | | | | | unread |
