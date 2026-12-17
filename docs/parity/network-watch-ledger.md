# Function ledger: NW

Process: docs/process/PORTING.md. Verify with `node tools/ledger.mjs check <this file>`.

## Files

| File | Lines | Read ranges | State |
|---|---|---|---|
| routes/librenms.js | 807 | | unread |
| routes/networkWatch.js | 97 | | unread |
| utils/librenmsClient.js | 120 | | unread |
| utils/networkWatchAssessment.js | 263 | | unread |
| utils/networkWatchScope.js | 225 | | unread |
| utils/networkWatchStore.js | 103 | | unread |
| utils/pingHistoryStore.js | 64 | | unread |
| utils/heartbeat.js | 50 | | unread |
| test/network-watch.test.js | 200 | | unread |

## Functions

| ID | V7 (file:line) | What it does | Decision | Approved | V8 | Test | Status |
|---|---|---|---|---|---|---|---|
| NW-001 | routes/librenms.js:45 | `clearCache` | | | | | unread |
| NW-002 | routes/librenms.js:50 | `nowISO` | | | | | unread |
| NW-003 | routes/librenms.js:53 | `unavailableError` | | | | | unread |
| NW-004 | routes/librenms.js:63 | `libFetch` | | | | | unread |
| NW-005 | routes/librenms.js:68 | `batchAll` | | | | | unread |
| NW-006 | routes/librenms.js:79 | `extractGroupDevices` | | | | | unread |
| NW-007 | routes/librenms.js:96 | `extractFirstSensor` | | | | | unread |
| NW-008 | routes/librenms.js:109 | `readingTime` | | | | | unread |
| NW-009 | routes/librenms.js:110 | `time` | | | | | unread |
| NW-010 | routes/librenms.js:116 | `isSensorStale` | | | | | unread |
| NW-011 | routes/librenms.js:124 | `calcSensorStatus` | | | | | unread |
| NW-012 | routes/librenms.js:145 | `sensorDirection` | | | | | unread |
| NW-013 | routes/librenms.js:169 | `describeCondition` | | | | | unread |
| NW-014 | routes/librenms.js:181 | `getDeviceLocation` | | | | | unread |
| NW-015 | routes/librenms.js:189 | `getDeviceLastUpdate` | | | | | unread |
| NW-016 | routes/librenms.js:195 | `isDeviceUp` | | | | | unread |
| NW-017 | routes/librenms.js:203 | `isDeviceDown` | | | | | unread |
| NW-018 | routes/librenms.js:213 | `fetchSensorList` | | | | | unread |
| NW-019 | routes/librenms.js:219 | `fetchSensorDetail` | | | | | unread |
| NW-020 | routes/librenms.js:229 | `resolveSensor` | | | | | unread |
| NW-021 | routes/librenms.js:248 | `classifyPowerDevice` | | | | | unread |
| NW-022 | routes/librenms.js:258 | `named` | | | | | unread |
| NW-023 | routes/librenms.js:266 | `cToF` | | | | | unread |
| NW-024 | routes/librenms.js:274 | `getLocation` | | | | | unread |
| NW-025 | routes/librenms.js:297 | `fetchPduEnvironment` | | | | | unread |
| NW-026 | routes/librenms.js:440 | `needsFallback` | | | | | unread |
| NW-027 | routes/librenms.js:446 | `resolveMain` | | | | | unread |
| NW-028 | routes/librenms.js:503 | `hasReading` | | | | | unread |
| NW-029 | routes/librenms.js:511 | `buildField` | | | | | unread |
| NW-030 | routes/librenms.js:526 | `buildTempField` | | | | | unread |
| NW-031 | routes/librenms.js:599 | `noSensor` | | | | | unread |
| NW-032 | routes/librenms.js:601 | `unread` | | | | | unread |
| NW-033 | routes/librenms.js:743 | `sortKey` | | | | | unread |
| NW-034 | routes/librenms.js:768 | `GET /pdu-environment` | | | | | unread |
| NW-035 | routes/networkWatch.js:12 | `userName` | | | | | unread |
| NW-036 | routes/networkWatch.js:17 | `sendError` | | | | | unread |
| NW-037 | routes/networkWatch.js:27 | `GET /assessment/current` | | | | | unread |
| NW-038 | routes/networkWatch.js:36 | `POST /assessment/capture` | | | | | unread |
| NW-039 | routes/networkWatch.js:55 | `GET /findings` | | | | | unread |
| NW-040 | routes/networkWatch.js:64 | `GET /scope` | | | | | unread |
| NW-041 | routes/networkWatch.js:82 | `GET /settings` | | | | | unread |
| NW-042 | routes/networkWatch.js:86 | `PUT /settings` | | | | | unread |
| NW-043 | utils/librenmsClient.js:14 | `normalizeBaseUrl` | | | | | unread |
| NW-044 | utils/librenmsClient.js:20 | `getLibreNmsConfig` | | | | | unread |
| NW-045 | utils/librenmsClient.js:31 | `resolveVerifyTls` | | | | | unread |
| NW-046 | utils/librenmsClient.js:36 | `getLibreNmsTls` | | | | | unread |
| NW-047 | utils/librenmsClient.js:43 | `normalizeLibreNmsError` | | | | | unread |
| NW-048 | utils/librenmsClient.js:51 | `requestJson` | | | | | unread |
| NW-049 | utils/librenmsClient.js:105 | `buildDeviceUrl` | | | | | unread |
| NW-050 | utils/networkWatchAssessment.js:20 | `parseTime` | | | | | unread |
| NW-051 | utils/networkWatchAssessment.js:26 | `labelStatus` | | | | | unread |
| NW-052 | utils/networkWatchAssessment.js:30 | `sanitizeOperatorNote` | | | | | unread |
| NW-053 | utils/networkWatchAssessment.js:38 | `findingId` | | | | | unread |
| NW-054 | utils/networkWatchAssessment.js:42 | `isStale` | | | | | unread |
| NW-055 | utils/networkWatchAssessment.js:48 | `appendNote` | | | | | unread |
| NW-056 | utils/networkWatchAssessment.js:55 | `buildResultText` | | | | | unread |
| NW-057 | utils/networkWatchAssessment.js:66 | `buildPdfConclusion` | | | | | unread |
| NW-058 | utils/networkWatchAssessment.js:78 | `buildUnavailableAssessment` | | | | | unread |
| NW-059 | utils/networkWatchAssessment.js:113 | `buildCurrentAssessment` | | | | | unread |
| NW-060 | utils/networkWatchAssessment.js:245 | `captureAssessment` | | | | | unread |
| NW-061 | utils/networkWatchScope.js:5 | `boolishDown` | | | | | unread |
| NW-062 | utils/networkWatchScope.js:9 | `boolishTrue` | | | | | unread |
| NW-063 | utils/networkWatchScope.js:13 | `textOf` | | | | | unread |
| NW-064 | utils/networkWatchScope.js:31 | `makeScopeMatch` | | | | | unread |
| NW-065 | utils/networkWatchScope.js:35 | `classifyLibreNmsDevice` | | | | | unread |
| NW-066 | utils/networkWatchScope.js:90 | `normalizeDevice` | | | | | unread |
| NW-067 | utils/networkWatchScope.js:130 | `applyExplicitExclusions` | | | | | unread |
| NW-068 | utils/networkWatchScope.js:146 | `summarizeScope` | | | | | unread |
| NW-069 | utils/networkWatchScope.js:169 | `resolveNetworkAssessmentScope` | | | | | unread |
| NW-070 | utils/networkWatchStore.js:29 | `cleanString` | | | | | unread |
| NW-071 | utils/networkWatchStore.js:33 | `cleanStringList` | | | | | unread |
| NW-072 | utils/networkWatchStore.js:49 | `markerList` | | | | | unread |
| NW-073 | utils/networkWatchStore.js:54 | `readSettings` | | | | | unread |
| NW-074 | utils/networkWatchStore.js:74 | `saveSettings` | | | | | unread |
| NW-075 | utils/pingHistoryStore.js:17 | `summarizeWindow` | | | | | unread |
| NW-076 | utils/heartbeat.js:22 | `now` | | | | | unread |
| NW-077 | utils/heartbeat.js:26 | `getHeartbeatStatus` | | | | | unread |
| NW-078 | utils/heartbeat.js:35 | `getLast24hSummary` | | | | | unread |
| NW-079 | test/network-watch.test.js:13 | `lnmsDevice` | | | | | unread |
| NW-080 | test/network-watch.test.js:32 | `assess` | | | | | unread |
