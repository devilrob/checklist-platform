# Function ledger: IM

Process: docs/process/PORTING.md. Verify with `node tools/ledger.mjs check <this file>`.

## Files

| File | Lines | Read ranges | State |
|---|---|---|---|
| inventory-master/backend/email-renderer.js | 79 | 1-79 | read |
| inventory-master/backend/endpoint-notes.js | 650 | 1-650 | read |
| inventory-master/backend/greenbone-client.js | 557 | 1-557 | read |
| inventory-master/backend/greenbone-secret.js | 163 | 1-163 | read |
| inventory-master/backend/greenbone-transport-ssh.js | 250 | 1-250 | read |
| inventory-master/backend/history-store.js | 245 | 1-245 | read |
| inventory-master/backend/live-inventory.js | 354 | 1-354 | read |
| inventory-master/backend/location-logic-client.js | 72 | 1-72 | read |
| inventory-master/backend/location-logic-secret.js | 30 | 1-30 | read |
| inventory-master/backend/mailBridge.js | 112 | 1-112 | read |
| inventory-master/backend/manageengine-client.js | 155 | 1-155 | read |
| inventory-master/backend/manageengine-secret.js | 67 | 1-67 | read |
| inventory-master/backend/module.js | 4578 | 1-4578 | read |
| inventory-master/backend/note-store.js | 194 | 1-194 | read |
| inventory-master/backend/pipeline/classifier.js | 739 | | unread |
| inventory-master/backend/pipeline/consolidator.js | 692 | | unread |
| inventory-master/backend/pipeline/excel-exporter.js | 571 | | unread |
| inventory-master/backend/pipeline/hostname-parser.js | 77 | | unread |
| inventory-master/backend/pipeline/ip-validator.js | 142 | | unread |
| inventory-master/backend/pipeline/normalizers.js | 110 | | unread |
| inventory-master/backend/pipeline/pipeline.js | 956 | | unread |
| inventory-master/backend/pipeline/readers.js | 189 | | unread |
| inventory-master/backend/pipeline/sequence-matcher.js | 50 | | unread |
| inventory-master/backend/pipeline/source-detector.js | 122 | | unread |
| inventory-master/backend/pipeline/source-registry.js | 134 | | unread |
| inventory-master/backend/pipeline/summary-builder.js | 849 | | unread |
| inventory-master/backend/pipeline/vulnerability-coverage-sheets.js | 355 | | unread |
| inventory-master/backend/pipeline/vulnerability-coverage.js | 2522 | | unread |
| inventory-master/backend/report-naming.js | 28 | 1-28 | read |
| inventory-master/backend/settings-validators.js | 368 | 1-368 | read |
| inventory-master/backend/sophos-secret.js | 30 | 1-30 | read |
| inventory-master/backend/source-adapters/ad-live.js | 66 | 1-66 | read |
| inventory-master/backend/source-adapters/ad-manual.js | 10 | 1-10 | read |
| inventory-master/backend/source-adapters/defender-api.js | 364 | 1-364 | read |
| inventory-master/backend/source-adapters/greenbone-api.js | 360 | 1-360 | read |
| inventory-master/backend/source-adapters/intune-api.js | 235 | 1-235 | read |
| inventory-master/backend/source-adapters/location-logic-api.js | 134 | 1-134 | read |
| inventory-master/backend/source-adapters/manageengine-api.js | 62 | 1-62 | read |
| inventory-master/backend/source-adapters/sophos-api.js | 294 | 1-294 | read |
| inventory-master/backend/source-settings.js | 547 | 1-547 | read |
| inventory-master/backend/vulnerability-analytics.js | 727 | | unread |
| inventory-master/backend/vulnerability-automation.js | 126 | 1-126 | read |
| inventory-master/backend/vulnerability-coverage-notes.js | 390 | | unread |
| inventory-master/backend/vulnerability-documents.js | 193 | | unread |
| inventory-master/backend/vulnerability-exception-policy.js | 291 | | unread |
| inventory-master/backend/vulnerability-lifecycle.js | 61 | 1-61 | read |
| inventory-master/backend/vulnerability-operations.js | 162 | | unread |
| inventory-master/backend/vulnerability-policy-engine.js | 293 | 1-293 | read |
| inventory-master/backend/vulnerability-policy-store.js | 235 | 1-235 | read |
| inventory-master/backend/vulnerability-store.js | 408 | | unread |
| public/inventory-master/app.js | 6996 | | unread |
| public/inventory-master/index.html | 1396 | | unread |
| public/inventory-master/run-state-machine.js | 286 | | unread |
| public/inventory-master/source-authority.js | 136 | | unread |
| public/inventory-master/style.css | 1750 | | unread |
| public/inventory-master/view-state.js | 52 | | unread |
| test/inventory-audit-fix-a-authority.test.js | 155 | | unread |
| test/inventory-audit-fix-b-run-state.test.js | 265 | | unread |
| test/inventory-audit-fix-c-required-notes.test.js | 129 | | unread |
| test/inventory-audit-fix-d-reporting-config.test.js | 157 | | unread |
| test/inventory-audit-fix-f-frontend-css.test.js | 109 | | unread |
| test/inventory-audit-fix-g-dead-code.test.js | 122 | | unread |
| test/inventory-background-sync.test.js | 83 | | unread |
| test/inventory-batch1-fixes.test.js | 52 | | unread |
| test/inventory-batch2-fixes.test.js | 62 | | unread |
| test/inventory-batch3-fixes.test.js | 84 | | unread |
| test/inventory-defender-coverage.test.js | 80 | | unread |
| test/inventory-defender-linux.test.js | 70 | | unread |
| test/inventory-greenbone-results-pagination.test.js | 105 | | unread |
| test/inventory-lot4.test.js | 327 | | unread |
| test/inventory-lot9.test.js | 377 | | unread |
| test/inventory-manageengine-errors.test.js | 39 | | unread |
| test/inventory-master-live-run-workflow.test.js | 823 | | unread |
| test/inventory-master.test.js | 10602 | | unread |
| test/inventory-note-lifecycle.test.js | 75 | | unread |
| test/inventory-phase11-ux-hardening.test.js | 276 | | unread |
| test/inventory-phase11c-ui-unification.test.js | 160 | | unread |
| test/inventory-phase11d-admin-safe-landing.test.js | 157 | | unread |
| test/inventory-release-7019.test.js | 101 | | unread |
| test/inventory-source-run-persistence.test.js | 37 | | unread |
| test/inventory-upload-id.test.js | 19 | | unread |
| test/inventory-vulnerability-analytics-phase14.test.js | 336 | | unread |
| test/inventory-vulnerability-assignment-phase9.test.js | 194 | | unread |
| test/inventory-vulnerability-coverage-phase4c.test.js | 314 | | unread |
| test/inventory-vulnerability-coverage-phase4d.test.js | 217 | | unread |
| test/inventory-vulnerability-coverage-workspace.test.js | 864 | | unread |
| test/inventory-vulnerability-coverage.test.js | 1565 | | unread |
| test/inventory-vulnerability-exception-policy.test.js | 80 | | unread |
| test/inventory-vulnerability-final-audit.test.js | 23 | | unread |
| test/inventory-vulnerability-lifecycle-phase5.test.js | 141 | | unread |
| test/inventory-vulnerability-lifecycle.test.js | 38 | | unread |
| test/inventory-vulnerability-network-projection.test.js | 180 | | unread |
| test/inventory-vulnerability-notes-reporting.test.js | 746 | | unread |
| test/inventory-vulnerability-operations-phase10.test.js | 396 | | unread |
| test/inventory-vulnerability-policy-automation-phase11.test.js | 218 | | unread |
| test/inventory-vulnerability-workbook-metadata.test.js | 129 | | unread |

## Functions

| ID | V7 (file:line) | What it does | Decision | Approved | V8 | Test | Status |
|---|---|---|---|---|---|---|---|
| IM-001 | inventory-master/backend/email-renderer.js:6 | `escapeHtml`: ayudas de HTML y de política de secciones del correo; React y la plantilla de correo de la plataforma las reemplazan | drop | eng |  |  | dropped |
| IM-002 | inventory-master/backend/email-renderer.js:15 | `displayValue`: ayudas de HTML y de política de secciones del correo; React y la plantilla de correo de la plataforma las reemplazan | drop | eng |  |  | dropped |
| IM-003 | inventory-master/backend/email-renderer.js:20 | `effectiveDisplayPolicy`: ayudas de HTML y de política de secciones del correo; React y la plantilla de correo de la plataforma las reemplazan | drop | eng |  |  | dropped |
| IM-004 | inventory-master/backend/email-renderer.js:27 | `renderEmailBody`: arma el correo mensual con secciones elegibles (resumen ejecutivo, cola de acciones, cobertura, excepciones aprobadas, salud de vulnerabilidades, principales abiertos), con libro adjunto o enlace protegido; V8 no envía el reporte por correo. Propongo agregar el envío con las secciones elegibles y el libro adjunto | improve | ask | modules/inventory/src/report.ts:21 |  | read |
| IM-005 | inventory-master/backend/email-renderer.js:61 | `sectionKey`: clave de sección del correo según su título | drop | eng |  |  | dropped |
| IM-006 | inventory-master/backend/endpoint-notes.js:93 | `normalizeSummaryPolicy`: política del resumen y de notas: categorías con nota obligatoria, categorías prioritarias, umbrales de cobertura, sección de excepciones aprobadas, resumen de red, nota en bloque y estado de excepción aprobada; V8 conserva obligatorias, prioritarias, umbrales, bloquear el reporte sin nota y excluir lo aprobado, y no tiene los interruptores de nota en bloque, de estado "excepción aprobada", de mostrar la sección de excepciones aprobadas ni los del resumen de red. Propongo mantener lo de V8 | keep | ask | modules/inventory/src/model.ts:86 |  | read |
| IM-007 | inventory-master/backend/endpoint-notes.js:120 | `validateSummaryPolicy`: política del resumen y de notas: categorías con nota obligatoria, categorías prioritarias, umbrales de cobertura, sección de excepciones aprobadas, resumen de red, nota en bloque y estado de excepción aprobada; V8 conserva obligatorias, prioritarias, umbrales, bloquear el reporte sin nota y excluir lo aprobado, y no tiene los interruptores de nota en bloque, de estado "excepción aprobada", de mostrar la sección de excepciones aprobadas ni los del resumen de red. Propongo mantener lo de V8 | keep | ask | modules/inventory/src/model.ts:86 |  | read |
| IM-008 | inventory-master/backend/endpoint-notes.js:138 | `boolYes`: ayudas de lectura: Sí/No, valor vacío y nombre de equipo normalizado | keep | eng | modules/inventory/src/notes.ts:57 |  | implemented |
| IM-009 | inventory-master/backend/endpoint-notes.js:139 | `hasValue`: ayudas de lectura: Sí/No, valor vacío y nombre de equipo normalizado | keep | eng | modules/inventory/src/notes.ts:57 |  | implemented |
| IM-010 | inventory-master/backend/endpoint-notes.js:140 | `normalizePart`: ayudas de lectura: Sí/No, valor vacío y nombre de equipo normalizado | keep | eng | modules/inventory/src/notes.ts:57 |  | implemented |
| IM-011 | inventory-master/backend/endpoint-notes.js:143 | `issueKey`: clave de la nota por equipo y conjunto de problemas, en mayúsculas y ordenados | keep | eng | modules/inventory/src/notes.ts:57 |  | implemented |
| IM-012 | inventory-master/backend/endpoint-notes.js:147 | `groupedIssueKey`: clave de la nota por equipo y conjunto de problemas, en mayúsculas y ordenados | keep | eng | modules/inventory/src/notes.ts:57 |  | implemented |
| IM-013 | inventory-master/backend/endpoint-notes.js:151 | `normalizeNoteStatus`: estados antiguos (Open, Remediated, False Positive, Retired, Not Applicable) pasan a los dos vigentes; V8 solo importa notas de V7 por el importador | keep | eng | modules/inventory/src/notes.ts:57 |  | implemented |
| IM-014 | inventory-master/backend/endpoint-notes.js:160 | `validateEndpointNoteEntries`: valida notas guardadas: estado, texto obligatorio y límite de 5.000 caracteres y 5.000 notas | keep | eng | modules/inventory/src/notes.ts:57 |  | implemented |
| IM-015 | inventory-master/backend/endpoint-notes.js:174 | `isClosedStatus`: una excepción aprobada se cierra según la política; una nota vale si tiene estado y texto | keep | eng | modules/inventory/src/notes.ts:100 |  | implemented |
| IM-016 | inventory-master/backend/endpoint-notes.js:178 | `isNoteSatisfied`: una excepción aprobada se cierra según la política; una nota vale si tiene estado y texto | keep | eng | modules/inventory/src/notes.ts:100 |  | implemented |
| IM-017 | inventory-master/backend/endpoint-notes.js:182 | `formatEndpointNote`: una excepción aprobada se cierra según la política; una nota vale si tiene estado y texto | keep | eng | modules/inventory/src/notes.ts:100 |  | implemented |
| IM-018 | inventory-master/backend/endpoint-notes.js:192 | `presentSystems`: qué sistemas ven al equipo | keep | eng | modules/inventory/src/notes.ts:7 |  | implemented |
| IM-019 | inventory-master/backend/endpoint-notes.js:208 | `introducedBySystems`: qué sistemas ven al equipo | keep | eng | modules/inventory/src/notes.ts:7 |  | implemented |
| IM-020 | inventory-master/backend/endpoint-notes.js:221 | `expectedSystemsForDevice`: qué sistemas se esperan de un equipo y cuáles faltan de verdad frente a los que no aplican | keep | eng | modules/inventory/src/notes.ts:7 |  | implemented |
| IM-021 | inventory-master/backend/endpoint-notes.js:232 | `expectedSystemCodesForDevice`: qué sistemas se esperan de un equipo y cuáles faltan de verdad frente a los que no aplican | keep | eng | modules/inventory/src/notes.ts:7 |  | implemented |
| IM-022 | inventory-master/backend/endpoint-notes.js:243 | `determineExpectedSources`: qué sistemas se esperan de un equipo y cuáles faltan de verdad frente a los que no aplican | keep | eng | modules/inventory/src/notes.ts:7 |  | implemented |
| IM-023 | inventory-master/backend/endpoint-notes.js:247 | `determinePresentSources`: qué sistemas se esperan de un equipo y cuáles faltan de verdad frente a los que no aplican | keep | eng | modules/inventory/src/notes.ts:7 |  | implemented |
| IM-024 | inventory-master/backend/endpoint-notes.js:256 | `classifyMissingSystems`: qué sistemas se esperan de un equipo y cuáles faltan de verdad frente a los que no aplican | keep | eng | modules/inventory/src/notes.ts:7 |  | implemented |
| IM-025 | inventory-master/backend/endpoint-notes.js:274 | `canonicalIssueCategory`: problemas del equipo: falta AD, Location Logic, ManageEngine, MDR, Intune, IP válida y cobertura de vulnerabilidades, con si bloquean el reporte | keep | eng | modules/inventory/src/notes.ts:62 |  | implemented |
| IM-026 | inventory-master/backend/endpoint-notes.js:284 | `issueForMissingSource`: problemas del equipo: falta AD, Location Logic, ManageEngine, MDR, Intune, IP válida y cobertura de vulnerabilidades, con si bloquean el reporte | keep | eng | modules/inventory/src/notes.ts:62 |  | implemented |
| IM-027 | inventory-master/backend/endpoint-notes.js:294 | `canonicalIssue`: problemas del equipo: falta AD, Location Logic, ManageEngine, MDR, Intune, IP válida y cobertura de vulnerabilidades, con si bloquean el reporte | keep | eng | modules/inventory/src/notes.ts:62 |  | implemented |
| IM-028 | inventory-master/backend/endpoint-notes.js:316 | `buildCanonicalIssuesForDevice`: problemas del equipo: falta AD, Location Logic, ManageEngine, MDR, Intune, IP válida y cobertura de vulnerabilidades, con si bloquean el reporte | keep | eng | modules/inventory/src/notes.ts:62 |  | implemented |
| IM-029 | inventory-master/backend/endpoint-notes.js:404 | `canonicalIssueToken`: nota compatible con el mismo equipo si cambió el orden o el nombre de los problemas | keep | eng | modules/inventory/src/notes.ts:57 |  | implemented |
| IM-030 | inventory-master/backend/endpoint-notes.js:422 | `canonicalIssueSet`: nota compatible con el mismo equipo si cambió el orden o el nombre de los problemas | keep | eng | modules/inventory/src/notes.ts:57 |  | implemented |
| IM-031 | inventory-master/backend/endpoint-notes.js:426 | `noteIssueCandidates`: nota compatible con el mismo equipo si cambió el orden o el nombre de los problemas | keep | eng | modules/inventory/src/notes.ts:57 |  | implemented |
| IM-032 | inventory-master/backend/endpoint-notes.js:435 | `sameIssueSet`: nota compatible con el mismo equipo si cambió el orden o el nombre de los problemas | keep | eng | modules/inventory/src/notes.ts:57 |  | implemented |
| IM-033 | inventory-master/backend/endpoint-notes.js:441 | `compatibleStoredNoteForGroup`: nota compatible con el mismo equipo si cambió el orden o el nombre de los problemas | keep | eng | modules/inventory/src/notes.ts:57 |  | implemented |
| IM-034 | inventory-master/backend/endpoint-notes.js:458 | `legacyNoteForGroup`: nota compatible con el mismo equipo si cambió el orden o el nombre de los problemas | keep | eng | modules/inventory/src/notes.ts:57 |  | implemented |
| IM-035 | inventory-master/backend/endpoint-notes.js:479 | `noteAgeDays`: edad de la nota (aviso a los 30 días) y aviso si dice que ya hay protección cuando el dato dice que no | keep | eng | modules/inventory/src/notes.ts:18 |  | implemented |
| IM-036 | inventory-master/backend/endpoint-notes.js:488 | `noteEvidenceWarning`: edad de la nota (aviso a los 30 días) y aviso si dice que ya hay protección cuando el dato dice que no | keep | eng | modules/inventory/src/notes.ts:18 |  | implemented |
| IM-037 | inventory-master/backend/endpoint-notes.js:496 | `buildEndpointNoteItems`: arma los elementos de nota por equipo con tipo, SO, IP, sistemas presentes y faltantes, estado y quién y cuándo; ordena primero lo que falta | keep | eng | modules/inventory/src/notes.ts:62 |  | implemented |
| IM-038 | inventory-master/backend/endpoint-notes.js:561 | `statusRank`: arma los elementos de nota por equipo con tipo, SO, IP, sistemas presentes y faltantes, estado y quién y cuándo; ordena primero lo que falta | keep | eng | modules/inventory/src/notes.ts:62 |  | implemented |
| IM-039 | inventory-master/backend/endpoint-notes.js:568 | `buildSavedResolvedExceptions`: notas guardadas que ya no tienen problema actual, sin duplicados y archivadas a los 90 días | keep | eng | modules/inventory/src/notes.ts:91 |  | implemented |
| IM-040 | inventory-master/backend/endpoint-notes.js:602 | `itemHasCategory`: notas obligatorias faltantes y qué entra al resumen | keep | eng | modules/inventory/src/notes.ts:100 |  | implemented |
| IM-041 | inventory-master/backend/endpoint-notes.js:606 | `requiredItems`: notas obligatorias faltantes y qué entra al resumen | keep | eng | modules/inventory/src/notes.ts:100 |  | implemented |
| IM-042 | inventory-master/backend/endpoint-notes.js:611 | `missingRequiredItems`: notas obligatorias faltantes y qué entra al resumen | keep | eng | modules/inventory/src/notes.ts:100 |  | implemented |
| IM-043 | inventory-master/backend/endpoint-notes.js:615 | `includeInSummary`: notas obligatorias faltantes y qué entra al resumen | keep | eng | modules/inventory/src/notes.ts:100 |  | implemented |
| IM-044 | inventory-master/backend/greenbone-client.js:43 | `parseGmpXml`: lee y arma las respuestas XML de Greenbone, sabe cuándo una respuesta está completa y traduce errores de conexión y de certificado a mensajes claros; Greenbone es de solo lectura y se construye con el conector (IM-845) | improve | eng | modules/inventory/src/greenbone.ts:1 |  | decided |
| IM-045 | inventory-master/backend/greenbone-client.js:51 | `escapeXml`: lee y arma las respuestas XML de Greenbone, sabe cuándo una respuesta está completa y traduce errores de conexión y de certificado a mensajes claros; Greenbone es de solo lectura y se construye con el conector (IM-845) | improve | eng | modules/inventory/src/greenbone.ts:1 |  | decided |
| IM-046 | inventory-master/backend/greenbone-client.js:65 | `isXmlDocumentComplete`: lee y arma las respuestas XML de Greenbone, sabe cuándo una respuesta está completa y traduce errores de conexión y de certificado a mensajes claros; Greenbone es de solo lectura y se construye con el conector (IM-845) | improve | eng | modules/inventory/src/greenbone.ts:1 |  | decided |
| IM-047 | inventory-master/backend/greenbone-client.js:112 | `findTagEnd`: lee y arma las respuestas XML de Greenbone, sabe cuándo una respuesta está completa y traduce errores de conexión y de certificado a mensajes claros; Greenbone es de solo lectura y se construye con el conector (IM-845) | improve | eng | modules/inventory/src/greenbone.ts:1 |  | decided |
| IM-048 | inventory-master/backend/greenbone-client.js:136 | `mapSocketError`: lee y arma las respuestas XML de Greenbone, sabe cuándo una respuesta está completa y traduce errores de conexión y de certificado a mensajes claros; Greenbone es de solo lectura y se construye con el conector (IM-845) | improve | eng | modules/inventory/src/greenbone.ts:1 |  | decided |
| IM-049 | inventory-master/backend/greenbone-client.js:155 | `connectViaTls`: conexión TLS a Greenbone con límite de tamaño de 50 MB y de tiempo, un solo comando a la vez y certificado propio opcional; Greenbone es de solo lectura y se construye con el conector (IM-845) | improve | eng | modules/inventory/src/greenbone.ts:1 |  | decided |
| IM-050 | inventory-master/backend/greenbone-client.js:172 | `failAll`: conexión TLS a Greenbone con límite de tamaño de 50 MB y de tiempo, un solo comando a la vez y certificado propio opcional; Greenbone es de solo lectura y se construye con el conector (IM-845) | improve | eng | modules/inventory/src/greenbone.ts:1 |  | decided |
| IM-051 | inventory-master/backend/greenbone-client.js:181 | `send`: conexión TLS a Greenbone con límite de tamaño de 50 MB y de tiempo, un solo comando a la vez y certificado propio opcional; Greenbone es de solo lectura y se construye con el conector (IM-845) | improve | eng | modules/inventory/src/greenbone.ts:1 |  | decided |
| IM-052 | inventory-master/backend/greenbone-client.js:190 | `close`: conexión TLS a Greenbone con límite de tamaño de 50 MB y de tiempo, un solo comando a la vez y certificado propio opcional; Greenbone es de solo lectura y se construye con el conector (IM-845) | improve | eng | modules/inventory/src/greenbone.ts:1 |  | decided |
| IM-053 | inventory-master/backend/greenbone-client.js:239 | `resolveTransportConnect`: elige TLS o SSH por socket; Greenbone es de solo lectura y se construye con el conector (IM-845) | improve | eng | modules/inventory/src/greenbone.ts:1 |  | decided |
| IM-054 | inventory-master/backend/greenbone-client.js:249 | `assertGmpOk`: rechaza cualquier comando que no esté en la lista permitida de lectura y explica permiso denegado o rechazo; Greenbone es de solo lectura y se construye con el conector (IM-845) | improve | eng | modules/inventory/src/greenbone.ts:1 |  | decided |
| IM-055 | inventory-master/backend/greenbone-client.js:267 | `sendGmpCommand`: rechaza cualquier comando que no esté en la lista permitida de lectura y explica permiso denegado o rechazo; Greenbone es de solo lectura y se construye con el conector (IM-845) | improve | eng | modules/inventory/src/greenbone.ts:1 |  | decided |
| IM-056 | inventory-master/backend/greenbone-client.js:272 | `authenticate`: inicia sesión con usuario y contraseña y lee la versión del escáner; Greenbone es de solo lectura y se construye con el conector (IM-845) | improve | eng | modules/inventory/src/greenbone.ts:1 |  | decided |
| IM-057 | inventory-master/backend/greenbone-client.js:284 | `getVersion`: inicia sesión con usuario y contraseña y lee la versión del escáner; Greenbone es de solo lectura y se construye con el conector (IM-845) | improve | eng | modules/inventory/src/greenbone.ts:1 |  | decided |
| IM-058 | inventory-master/backend/greenbone-client.js:294 | `assertEveryRow`: lee tareas y objetivos completos, falla si recibe menos filas de las declaradas, y detalle de informe con páginas, reintentos, tope de resultados y comprobación de equipos completos; Greenbone es de solo lectura y se construye con el conector (IM-845) | improve | eng | modules/inventory/src/greenbone.ts:1 |  | decided |
| IM-059 | inventory-master/backend/greenbone-client.js:302 | `getTasks`: lee tareas y objetivos completos, falla si recibe menos filas de las declaradas, y detalle de informe con páginas, reintentos, tope de resultados y comprobación de equipos completos; Greenbone es de solo lectura y se construye con el conector (IM-845) | improve | eng | modules/inventory/src/greenbone.ts:1 |  | decided |
| IM-060 | inventory-master/backend/greenbone-client.js:311 | `getTargets`: lee tareas y objetivos completos, falla si recibe menos filas de las declaradas, y detalle de informe con páginas, reintentos, tope de resultados y comprobación de equipos completos; Greenbone es de solo lectura y se construye con el conector (IM-845) | improve | eng | modules/inventory/src/greenbone.ts:1 |  | decided |
| IM-061 | inventory-master/backend/greenbone-client.js:342 | `getReportDetail`: lee tareas y objetivos completos, falla si recibe menos filas de las declaradas, y detalle de informe con páginas, reintentos, tope de resultados y comprobación de equipos completos; Greenbone es de solo lectura y se construye con el conector (IM-845) | improve | eng | modules/inventory/src/greenbone.ts:1 |  | decided |
| IM-062 | inventory-master/backend/greenbone-client.js:344 | `fetchPageOnce`: pide cada página de un informe con reintento y sin duplicar resultados; Greenbone es de solo lectura y se construye con el conector (IM-845) | improve | eng | modules/inventory/src/greenbone.ts:1 |  | decided |
| IM-063 | inventory-master/backend/greenbone-client.js:356 | `fetchPage`: pide cada página de un informe con reintento y sin duplicar resultados; Greenbone es de solo lectura y se construye con el conector (IM-845) | improve | eng | modules/inventory/src/greenbone.ts:1 |  | decided |
| IM-064 | inventory-master/backend/greenbone-client.js:385 | `addPage`: pide cada página de un informe con reintento y sin duplicar resultados; Greenbone es de solo lectura y se construye con el conector (IM-845) | improve | eng | modules/inventory/src/greenbone.ts:1 |  | decided |
| IM-065 | inventory-master/backend/greenbone-client.js:423 | `testConnection`: probar conexión: conecta, autentica, lee versión y cuenta tareas, y devuelve la huella de la llave SSH capturada; Greenbone es de solo lectura y se construye con el conector (IM-845) | improve | eng | modules/inventory/src/greenbone.ts:1 |  | decided |
| IM-066 | inventory-master/backend/greenbone-client.js:452 | `sync`: sincronizar: tareas, objetivos, último informe de cada tarea, equipos del informe y resultados, informes truncados y recursos que fallaron; Greenbone es de solo lectura y se construye con el conector (IM-845) | improve | eng | modules/inventory/src/greenbone.ts:1 |  | decided |
| IM-067 | inventory-master/backend/greenbone-secret.js:28 | `loadPassword`: guarda cifrado, comprueba al guardar y borra la contraseña de Greenbone y las credenciales SSH (contraseña, llave privada de hasta 64 KB y su frase); se construye con el conector de Greenbone usando los secretos de la plataforma y sin devolver nunca el valor | improve | eng | modules/inventory/src/connectors-api.ts:39 |  | decided |
| IM-068 | inventory-master/backend/greenbone-secret.js:33 | `passwordConfigured`: indica si hay secreto o certificado configurado, sin mostrarlo | platform | eng | modules/inventory/src/connectors-api.ts:39 |  | implemented |
| IM-069 | inventory-master/backend/greenbone-secret.js:37 | `savePassword`: guarda cifrado, comprueba al guardar y borra la contraseña de Greenbone y las credenciales SSH (contraseña, llave privada de hasta 64 KB y su frase); se construye con el conector de Greenbone usando los secretos de la plataforma y sin devolver nunca el valor | improve | eng | modules/inventory/src/connectors-api.ts:39 |  | decided |
| IM-070 | inventory-master/backend/greenbone-secret.js:45 | `clearPassword`: guarda cifrado, comprueba al guardar y borra la contraseña de Greenbone y las credenciales SSH (contraseña, llave privada de hasta 64 KB y su frase); se construye con el conector de Greenbone usando los secretos de la plataforma y sin devolver nunca el valor | improve | eng | modules/inventory/src/connectors-api.ts:39 |  | decided |
| IM-071 | inventory-master/backend/greenbone-secret.js:50 | `loadTrustedCa`: certificado de confianza propio del proveedor (solo bloques PEM, hasta 256 KB, comprobado al guardar) para Greenbone y ManageEngine; se construye con cada conector | improve | eng | modules/inventory/src/connectors-api.ts:39 |  | decided |
| IM-072 | inventory-master/backend/greenbone-secret.js:55 | `caConfigured`: indica si hay secreto o certificado configurado, sin mostrarlo | platform | eng | modules/inventory/src/connectors-api.ts:39 |  | implemented |
| IM-073 | inventory-master/backend/greenbone-secret.js:59 | `normalizeCaPem`: certificado de confianza propio del proveedor (solo bloques PEM, hasta 256 KB, comprobado al guardar) para Greenbone y ManageEngine; se construye con cada conector | improve | eng | modules/inventory/src/connectors-api.ts:39 |  | decided |
| IM-074 | inventory-master/backend/greenbone-secret.js:70 | `saveTrustedCa`: certificado de confianza propio del proveedor (solo bloques PEM, hasta 256 KB, comprobado al guardar) para Greenbone y ManageEngine; se construye con cada conector | improve | eng | modules/inventory/src/connectors-api.ts:39 |  | decided |
| IM-075 | inventory-master/backend/greenbone-secret.js:77 | `clearTrustedCa`: certificado de confianza propio del proveedor (solo bloques PEM, hasta 256 KB, comprobado al guardar) para Greenbone y ManageEngine; se construye con cada conector | improve | eng | modules/inventory/src/connectors-api.ts:39 |  | decided |
| IM-076 | inventory-master/backend/greenbone-secret.js:82 | `loadSshPassword`: guarda cifrado, comprueba al guardar y borra la contraseña de Greenbone y las credenciales SSH (contraseña, llave privada de hasta 64 KB y su frase); se construye con el conector de Greenbone usando los secretos de la plataforma y sin devolver nunca el valor | improve | eng | modules/inventory/src/connectors-api.ts:39 |  | decided |
| IM-077 | inventory-master/backend/greenbone-secret.js:87 | `sshPasswordConfigured`: indica si hay secreto o certificado configurado, sin mostrarlo | platform | eng | modules/inventory/src/connectors-api.ts:39 |  | implemented |
| IM-078 | inventory-master/backend/greenbone-secret.js:91 | `saveSshPassword`: guarda cifrado, comprueba al guardar y borra la contraseña de Greenbone y las credenciales SSH (contraseña, llave privada de hasta 64 KB y su frase); se construye con el conector de Greenbone usando los secretos de la plataforma y sin devolver nunca el valor | improve | eng | modules/inventory/src/connectors-api.ts:39 |  | decided |
| IM-079 | inventory-master/backend/greenbone-secret.js:99 | `clearSshPassword`: guarda cifrado, comprueba al guardar y borra la contraseña de Greenbone y las credenciales SSH (contraseña, llave privada de hasta 64 KB y su frase); se construye con el conector de Greenbone usando los secretos de la plataforma y sin devolver nunca el valor | improve | eng | modules/inventory/src/connectors-api.ts:39 |  | decided |
| IM-080 | inventory-master/backend/greenbone-secret.js:104 | `loadSshPrivateKey`: carga y estado de la llave privada SSH y su frase de Greenbone; se construye con el conector de Greenbone | improve | eng | modules/inventory/src/connectors-api.ts:39 |  | decided |
| IM-081 | inventory-master/backend/greenbone-secret.js:109 | `sshPrivateKeyConfigured`: indica si hay secreto o certificado configurado, sin mostrarlo | platform | eng | modules/inventory/src/connectors-api.ts:39 |  | implemented |
| IM-082 | inventory-master/backend/greenbone-secret.js:113 | `loadSshPrivateKeyPassphrase`: carga y estado de la llave privada SSH y su frase de Greenbone; se construye con el conector de Greenbone | improve | eng | modules/inventory/src/connectors-api.ts:39 |  | decided |
| IM-083 | inventory-master/backend/greenbone-secret.js:118 | `sshPrivateKeyPassphraseConfigured`: indica si hay secreto o certificado configurado, sin mostrarlo | platform | eng | modules/inventory/src/connectors-api.ts:39 |  | implemented |
| IM-084 | inventory-master/backend/greenbone-secret.js:129 | `saveSshPrivateKey`: guarda cifrado, comprueba al guardar y borra la contraseña de Greenbone y las credenciales SSH (contraseña, llave privada de hasta 64 KB y su frase); se construye con el conector de Greenbone usando los secretos de la plataforma y sin devolver nunca el valor | improve | eng | modules/inventory/src/connectors-api.ts:39 |  | decided |
| IM-085 | inventory-master/backend/greenbone-secret.js:138 | `clearSshPrivateKey`: guarda cifrado, comprueba al guardar y borra la contraseña de Greenbone y las credenciales SSH (contraseña, llave privada de hasta 64 KB y su frase); se construye con el conector de Greenbone usando los secretos de la plataforma y sin devolver nunca el valor | improve | eng | modules/inventory/src/connectors-api.ts:39 |  | decided |
| IM-086 | inventory-master/backend/greenbone-secret.js:143 | `saveSshPrivateKeyPassphrase`: guarda cifrado, comprueba al guardar y borra la contraseña de Greenbone y las credenciales SSH (contraseña, llave privada de hasta 64 KB y su frase); se construye con el conector de Greenbone usando los secretos de la plataforma y sin devolver nunca el valor | improve | eng | modules/inventory/src/connectors-api.ts:39 |  | decided |
| IM-087 | inventory-master/backend/greenbone-secret.js:151 | `clearSshPrivateKeyPassphrase`: guarda cifrado, comprueba al guardar y borra la contraseña de Greenbone y las credenciales SSH (contraseña, llave privada de hasta 64 KB y su frase); se construye con el conector de Greenbone usando los secretos de la plataforma y sin devolver nunca el valor | improve | eng | modules/inventory/src/connectors-api.ts:39 |  | decided |
| IM-088 | inventory-master/backend/greenbone-transport-ssh.js:42 | `shellQuoteSingle`: transporte SSH a Greenbone: entra por SSH con contraseña o llave privada, verifica la huella del servidor (o confía en la primera), y ejecuta en el servidor remoto gvm-cli contra el socket de gvmd por cada comando, con la contraseña por entrada estándar, límite de tamaño y de tiempo y errores claros. Es una ejecución remota en el servidor del escáner. Propongo no reconstruirlo y usar solo TLS; si Producción usa SSH, dímelo y lo construyo de solo lectura | drop | ask | modules/inventory/src/greenbone.ts:1 |  | read |
| IM-089 | inventory-master/backend/greenbone-transport-ssh.js:49 | `classifySshConnectError`: transporte SSH a Greenbone: entra por SSH con contraseña o llave privada, verifica la huella del servidor (o confía en la primera), y ejecuta en el servidor remoto gvm-cli contra el socket de gvmd por cada comando, con la contraseña por entrada estándar, límite de tamaño y de tiempo y errores claros. Es una ejecución remota en el servidor del escáner. Propongo no reconstruirlo y usar solo TLS; si Producción usa SSH, dímelo y lo construyo de solo lectura | drop | ask | modules/inventory/src/greenbone.ts:1 |  | read |
| IM-090 | inventory-master/backend/greenbone-transport-ssh.js:68 | `classifyGvmCliFailure`: transporte SSH a Greenbone: entra por SSH con contraseña o llave privada, verifica la huella del servidor (o confía en la primera), y ejecuta en el servidor remoto gvm-cli contra el socket de gvmd por cada comando, con la contraseña por entrada estándar, límite de tamaño y de tiempo y errores claros. Es una ejecución remota en el servidor del escáner. Propongo no reconstruirlo y usar solo TLS; si Producción usa SSH, dímelo y lo construyo de solo lectura | drop | ask | modules/inventory/src/greenbone.ts:1 |  | read |
| IM-091 | inventory-master/backend/greenbone-transport-ssh.js:102 | `connectViaSshSocket`: transporte SSH a Greenbone: entra por SSH con contraseña o llave privada, verifica la huella del servidor (o confía en la primera), y ejecuta en el servidor remoto gvm-cli contra el socket de gvmd por cada comando, con la contraseña por entrada estándar, límite de tamaño y de tiempo y errores claros. Es una ejecución remota en el servidor del escáner. Propongo no reconstruirlo y usar solo TLS; si Producción usa SSH, dímelo y lo construyo de solo lectura | drop | ask | modules/inventory/src/greenbone.ts:1 |  | read |
| IM-092 | inventory-master/backend/greenbone-transport-ssh.js:144 | `fail`: transporte SSH a Greenbone: entra por SSH con contraseña o llave privada, verifica la huella del servidor (o confía en la primera), y ejecuta en el servidor remoto gvm-cli contra el socket de gvmd por cada comando, con la contraseña por entrada estándar, límite de tamaño y de tiempo y errores claros. Es una ejecución remota en el servidor del escáner. Propongo no reconstruirlo y usar solo TLS; si Producción usa SSH, dímelo y lo construyo de solo lectura | drop | ask | modules/inventory/src/greenbone.ts:1 |  | read |
| IM-093 | inventory-master/backend/greenbone-transport-ssh.js:156 | `send`: transporte SSH a Greenbone: entra por SSH con contraseña o llave privada, verifica la huella del servidor (o confía en la primera), y ejecuta en el servidor remoto gvm-cli contra el socket de gvmd por cada comando, con la contraseña por entrada estándar, límite de tamaño y de tiempo y errores claros. Es una ejecución remota en el servidor del escáner. Propongo no reconstruirlo y usar solo TLS; si Producción usa SSH, dímelo y lo construyo de solo lectura | drop | ask | modules/inventory/src/greenbone.ts:1 |  | read |
| IM-094 | inventory-master/backend/greenbone-transport-ssh.js:230 | `close`: transporte SSH a Greenbone: entra por SSH con contraseña o llave privada, verifica la huella del servidor (o confía en la primera), y ejecuta en el servidor remoto gvm-cli contra el socket de gvmd por cada comando, con la contraseña por entrada estándar, límite de tamaño y de tiempo y errores claros. Es una ejecución remota en el servidor del escáner. Propongo no reconstruirlo y usar solo TLS; si Producción usa SSH, dímelo y lo construyo de solo lectura | drop | ask | modules/inventory/src/greenbone.ts:1 |  | read |
| IM-095 | inventory-master/backend/history-store.js:11 | `getDb`: base SQLite propia del historial; V8 usa PostgreSQL con la organización | platform | eng | modules/inventory/src/schema.ts:7 |  | implemented |
| IM-096 | inventory-master/backend/history-store.js:65 | `closeDb`: base SQLite propia del historial; V8 usa PostgreSQL con la organización | platform | eng | modules/inventory/src/schema.ts:7 |  | implemented |
| IM-097 | inventory-master/backend/history-store.js:72 | `setDbPathForTests`: base SQLite propia del historial; V8 usa PostgreSQL con la organización | platform | eng | modules/inventory/src/schema.ts:7 |  | implemented |
| IM-098 | inventory-master/backend/history-store.js:83 | `createRun`: historial de ejecuciones del reporte mensual: quién, cuándo, estado, archivos usados, conteos, resumen, libro guardado, error, duración y estado del correo; se puede listar (el administrador ve todas) y borrar. V8 no guarda ejecuciones: genera el libro al pedirlo desde la última carga de cada fuente. Propongo agregar una lista de reportes generados que guarde el libro, quién lo pidió y con qué cargas, para poder bajarlo de nuevo | improve | ask | modules/inventory/src/insights-api.ts:59 |  | read |
| IM-099 | inventory-master/backend/history-store.js:105 | `updateRun`: historial de ejecuciones del reporte mensual: quién, cuándo, estado, archivos usados, conteos, resumen, libro guardado, error, duración y estado del correo; se puede listar (el administrador ve todas) y borrar. V8 no guarda ejecuciones: genera el libro al pedirlo desde la última carga de cada fuente. Propongo agregar una lista de reportes generados que guarde el libro, quién lo pidió y con qué cargas, para poder bajarlo de nuevo | improve | ask | modules/inventory/src/insights-api.ts:59 |  | read |
| IM-100 | inventory-master/backend/history-store.js:145 | `rowToRun`: historial de ejecuciones del reporte mensual: quién, cuándo, estado, archivos usados, conteos, resumen, libro guardado, error, duración y estado del correo; se puede listar (el administrador ve todas) y borrar. V8 no guarda ejecuciones: genera el libro al pedirlo desde la última carga de cada fuente. Propongo agregar una lista de reportes generados que guarde el libro, quién lo pidió y con qué cargas, para poder bajarlo de nuevo | improve | ask | modules/inventory/src/insights-api.ts:59 |  | read |
| IM-101 | inventory-master/backend/history-store.js:169 | `getRun`: historial de ejecuciones del reporte mensual: quién, cuándo, estado, archivos usados, conteos, resumen, libro guardado, error, duración y estado del correo; se puede listar (el administrador ve todas) y borrar. V8 no guarda ejecuciones: genera el libro al pedirlo desde la última carga de cada fuente. Propongo agregar una lista de reportes generados que guarde el libro, quién lo pidió y con qué cargas, para poder bajarlo de nuevo | improve | ask | modules/inventory/src/insights-api.ts:59 |  | read |
| IM-102 | inventory-master/backend/history-store.js:178 | `listRuns`: historial de ejecuciones del reporte mensual: quién, cuándo, estado, archivos usados, conteos, resumen, libro guardado, error, duración y estado del correo; se puede listar (el administrador ve todas) y borrar. V8 no guarda ejecuciones: genera el libro al pedirlo desde la última carga de cada fuente. Propongo agregar una lista de reportes generados que guarde el libro, quién lo pidió y con qué cargas, para poder bajarlo de nuevo | improve | ask | modules/inventory/src/insights-api.ts:59 |  | read |
| IM-103 | inventory-master/backend/history-store.js:187 | `getAllRuns`: historial de ejecuciones del reporte mensual: quién, cuándo, estado, archivos usados, conteos, resumen, libro guardado, error, duración y estado del correo; se puede listar (el administrador ve todas) y borrar. V8 no guarda ejecuciones: genera el libro al pedirlo desde la última carga de cada fuente. Propongo agregar una lista de reportes generados que guarde el libro, quién lo pidió y con qué cargas, para poder bajarlo de nuevo | improve | ask | modules/inventory/src/insights-api.ts:59 |  | read |
| IM-104 | inventory-master/backend/history-store.js:191 | `clearRuns`: historial de ejecuciones del reporte mensual: quién, cuándo, estado, archivos usados, conteos, resumen, libro guardado, error, duración y estado del correo; se puede listar (el administrador ve todas) y borrar. V8 no guarda ejecuciones: genera el libro al pedirlo desde la última carga de cada fuente. Propongo agregar una lista de reportes generados que guarde el libro, quién lo pidió y con qué cargas, para poder bajarlo de nuevo | improve | ask | modules/inventory/src/insights-api.ts:59 |  | read |
| IM-105 | inventory-master/backend/history-store.js:195 | `saveSourceRun`: copia temporal de los datos de las fuentes de una ejecución con vencimiento; V8 conserva las cargas por días de retención y siempre la más reciente de cada fuente | improve | eng | modules/inventory/src/schema.ts:7 |  | implemented |
| IM-106 | inventory-master/backend/history-store.js:202 | `sourceRunRow`: copia temporal de los datos de las fuentes de una ejecución con vencimiento; V8 conserva las cargas por días de retención y siempre la más reciente de cada fuente | improve | eng | modules/inventory/src/schema.ts:7 |  | implemented |
| IM-107 | inventory-master/backend/history-store.js:203 | `getSourceRun`: copia temporal de los datos de las fuentes de una ejecución con vencimiento; V8 conserva las cargas por días de retención y siempre la más reciente de cada fuente | improve | eng | modules/inventory/src/schema.ts:7 |  | implemented |
| IM-108 | inventory-master/backend/history-store.js:204 | `listSourceRuns`: copia temporal de los datos de las fuentes de una ejecución con vencimiento; V8 conserva las cargas por días de retención y siempre la más reciente de cada fuente | improve | eng | modules/inventory/src/schema.ts:7 |  | implemented |
| IM-109 | inventory-master/backend/history-store.js:206 | `listAllSourceRuns`: copia temporal de los datos de las fuentes de una ejecución con vencimiento; V8 conserva las cargas por días de retención y siempre la más reciente de cada fuente | improve | eng | modules/inventory/src/schema.ts:7 |  | implemented |
| IM-110 | inventory-master/backend/history-store.js:208 | `discardExpiredSourceData`: copia temporal de los datos de las fuentes de una ejecución con vencimiento; V8 conserva las cargas por días de retención y siempre la más reciente de cada fuente | improve | eng | modules/inventory/src/schema.ts:7 |  | implemented |
| IM-111 | inventory-master/backend/history-store.js:212 | `getSetting`: ajustes del módulo guardados como clave y valor con quién y cuándo; V8 los guarda como ajustes de la organización con auditoría | platform | eng | modules/inventory/src/api.ts:156 |  | implemented |
| IM-112 | inventory-master/backend/history-store.js:218 | `getSettingRecord`: ajustes del módulo guardados como clave y valor con quién y cuándo; V8 los guarda como ajustes de la organización con auditoría | platform | eng | modules/inventory/src/api.ts:156 |  | implemented |
| IM-113 | inventory-master/backend/history-store.js:225 | `setSetting`: ajustes del módulo guardados como clave y valor con quién y cuándo; V8 los guarda como ajustes de la organización con auditoría | platform | eng | modules/inventory/src/api.ts:156 |  | implemented |
| IM-114 | inventory-master/backend/history-store.js:237 | `inTransaction`: ejecuta varias escrituras en una transacción | platform | eng | modules/inventory/src/schema.ts:7 |  | implemented |
| IM-115 | inventory-master/backend/live-inventory.js:24 | `splitList`: arma las filas del inventario en vivo por equipo: clase, SO, IP, fuente de IP, validación, en qué fuentes está, esperadas, presentes, faltantes, problemas, estado y texto de la nota, proveedor MDR y hallazgos | keep | eng | modules/inventory/src/api.ts:109 |  | implemented |
| IM-116 | inventory-master/backend/live-inventory.js:31 | `noteStatusFor`: arma las filas del inventario en vivo por equipo: clase, SO, IP, fuente de IP, validación, en qué fuentes está, esperadas, presentes, faltantes, problemas, estado y texto de la nota, proveedor MDR y hallazgos | keep | eng | modules/inventory/src/api.ts:109 |  | implemented |
| IM-117 | inventory-master/backend/live-inventory.js:44 | `buildLiveRows`: arma las filas del inventario en vivo por equipo: clase, SO, IP, fuente de IP, validación, en qué fuentes está, esperadas, presentes, faltantes, problemas, estado y texto de la nota, proveedor MDR y hallazgos | keep | eng | modules/inventory/src/api.ts:109 |  | implemented |
| IM-118 | inventory-master/backend/live-inventory.js:100 | `buildStatusSummary`: estado de cada fuente: modo (manual, API) y cuándo se capturó; las manuales llevan la fecha del archivo subido; V8 muestra la fecha de cada carga | keep | eng | modules/inventory/src/api.ts:84 |  | implemented |
| IM-119 | inventory-master/backend/live-inventory.js:101 | `sourceMode`: estado de cada fuente: modo (manual, API) y cuándo se capturó; las manuales llevan la fecha del archivo subido; V8 muestra la fecha de cada carga | keep | eng | modules/inventory/src/api.ts:84 |  | implemented |
| IM-120 | inventory-master/backend/live-inventory.js:118 | `dateManualSources`: estado de cada fuente: modo (manual, API) y cuándo se capturó; las manuales llevan la fecha del archivo subido; V8 muestra la fecha de cada carga | keep | eng | modules/inventory/src/api.ts:84 |  | implemented |
| IM-121 | inventory-master/backend/live-inventory.js:126 | `buildCache`: copia del inventario en vivo con conteos, fecha de generación y estado Fresco, Viejo, Sin copia o Actualizando (viejo a las 24 horas); V8 lee siempre de la última carga de cada fuente y muestra su fecha, sin copia aparte | improve | eng | modules/inventory/src/api.ts:84 |  | implemented |
| IM-122 | inventory-master/backend/live-inventory.js:146 | `loadLiveCache`: copia del inventario en vivo con conteos, fecha de generación y estado Fresco, Viejo, Sin copia o Actualizando (viejo a las 24 horas); V8 lee siempre de la última carga de cada fuente y muestra su fecha, sin copia aparte | improve | eng | modules/inventory/src/api.ts:84 |  | implemented |
| IM-123 | inventory-master/backend/live-inventory.js:150 | `saveLiveCache`: copia del inventario en vivo con conteos, fecha de generación y estado Fresco, Viejo, Sin copia o Actualizando (viejo a las 24 horas); V8 lee siempre de la última carga de cada fuente y muestra su fecha, sin copia aparte | improve | eng | modules/inventory/src/api.ts:84 |  | implemented |
| IM-124 | inventory-master/backend/live-inventory.js:157 | `cacheStatus`: copia del inventario en vivo con conteos, fecha de generación y estado Fresco, Viejo, Sin copia o Actualizando (viejo a las 24 horas); V8 lee siempre de la última carga de cada fuente y muestra su fecha, sin copia aparte | improve | eng | modules/inventory/src/api.ts:84 |  | implemented |
| IM-125 | inventory-master/backend/live-inventory.js:164 | `noStoreHeaders`: cabeceras para que el navegador no guarde la respuesta; las pone la plataforma | platform | eng | modules/inventory/src/api.ts:109 |  | implemented |
| IM-126 | inventory-master/backend/live-inventory.js:175 | `trimPipelineOptsForPersistence`: guarda los archivos y opciones del último trabajo para refrescar sin volver a subir; V8 vuelve a calcular desde las cargas guardadas | improve | eng | modules/inventory/src/api.ts:84 |  | implemented |
| IM-127 | inventory-master/backend/live-inventory.js:183 | `saveLastJobForRefresh`: guarda los archivos y opciones del último trabajo para refrescar sin volver a subir; V8 vuelve a calcular desde las cargas guardadas | improve | eng | modules/inventory/src/api.ts:84 |  | implemented |
| IM-128 | inventory-master/backend/live-inventory.js:191 | `loadLastJobForRefresh`: guarda los archivos y opciones del último trabajo para refrescar sin volver a subir; V8 vuelve a calcular desde las cargas guardadas | improve | eng | modules/inventory/src/api.ts:84 |  | implemented |
| IM-129 | inventory-master/backend/live-inventory.js:195 | `clearLiveCache`: guarda los archivos y opciones del último trabajo para refrescar sin volver a subir; V8 vuelve a calcular desde las cargas guardadas | improve | eng | modules/inventory/src/api.ts:84 |  | implemented |
| IM-130 | inventory-master/backend/live-inventory.js:206 | `hasAnyLiveApiSourceConfigured`: si hay alguna fuente en vivo configurada | keep | eng | modules/inventory/src/connectors-api.ts:19 |  | implemented |
| IM-131 | inventory-master/backend/live-inventory.js:219 | `matchesFilters`: filtros del inventario: texto en nombre, IP y SO, clase, subclase, validación de IP, hallazgos, proveedor MDR, estado de nota, problema, presente o faltante por fuente, orden y página de hasta 1.000 filas; V8 filtra por texto, fuente, faltante, problema y clase con páginas | keep | eng | modules/inventory/src/web/inventory.tsx:97 |  | implemented |
| IM-132 | inventory-master/backend/live-inventory.js:259 | `sourceLabelToKey`: filtros del inventario: texto en nombre, IP y SO, clase, subclase, validación de IP, hallazgos, proveedor MDR, estado de nota, problema, presente o faltante por fuente, orden y página de hasta 1.000 filas; V8 filtra por texto, fuente, faltante, problema y clase con páginas | keep | eng | modules/inventory/src/web/inventory.tsx:97 |  | implemented |
| IM-133 | inventory-master/backend/live-inventory.js:273 | `sortRows`: filtros del inventario: texto en nombre, IP y SO, clase, subclase, validación de IP, hallazgos, proveedor MDR, estado de nota, problema, presente o faltante por fuente, orden y página de hasta 1.000 filas; V8 filtra por texto, fuente, faltante, problema y clase con páginas | keep | eng | modules/inventory/src/web/inventory.tsx:97 |  | implemented |
| IM-134 | inventory-master/backend/live-inventory.js:289 | `filterLiveRows`: filtros del inventario: texto en nombre, IP y SO, clase, subclase, validación de IP, hallazgos, proveedor MDR, estado de nota, problema, presente o faltante por fuente, orden y página de hasta 1.000 filas; V8 filtra por texto, fuente, faltante, problema y clase con páginas | keep | eng | modules/inventory/src/web/inventory.tsx:97 |  | implemented |
| IM-135 | inventory-master/backend/live-inventory.js:294 | `queryLiveRows`: filtros del inventario: texto en nombre, IP y SO, clase, subclase, validación de IP, hallazgos, proveedor MDR, estado de nota, problema, presente o faltante por fuente, orden y página de hasta 1.000 filas; V8 filtra por texto, fuente, faltante, problema y clase con páginas | keep | eng | modules/inventory/src/web/inventory.tsx:97 |  | implemented |
| IM-136 | inventory-master/backend/live-inventory.js:309 | `csvCell`: exporta el inventario en vivo filtrado a CSV con Excel seguro (sin fórmulas); V8 exporta el libro de Excel completo pero no el CSV de la vista filtrada. Propongo agregar la exportación CSV de lo que se ve | improve | ask | modules/inventory/src/insights-api.ts:59 |  | read |
| IM-137 | inventory-master/backend/live-inventory.js:318 | `exportCsv`: exporta el inventario en vivo filtrado a CSV con Excel seguro (sin fórmulas); V8 exporta el libro de Excel completo pero no el CSV de la vista filtrada. Propongo agregar la exportación CSV de lo que se ve | improve | ask | modules/inventory/src/insights-api.ts:59 |  | read |
| IM-138 | inventory-master/backend/location-logic-client.js:15 | `isSafeFilterValue`: filtro de Location Logic por tipo y estado con valores seguros, dirección de la API sin mostrar la clave; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-139 | inventory-master/backend/location-logic-client.js:21 | `quoteValue`: filtro de Location Logic por tipo y estado con valores seguros, dirección de la API sin mostrar la clave; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-140 | inventory-master/backend/location-logic-client.js:31 | `buildFilterExpression`: filtro de Location Logic por tipo y estado con valores seguros, dirección de la API sin mostrar la clave; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-141 | inventory-master/backend/location-logic-client.js:51 | `buildRequestUrl`: filtro de Location Logic por tipo y estado con valores seguros, dirección de la API sin mostrar la clave; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-142 | inventory-master/backend/location-logic-client.js:66 | `sanitizedEndpoint`: filtro de Location Logic por tipo y estado con valores seguros, dirección de la API sin mostrar la clave; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-143 | inventory-master/backend/location-logic-secret.js:8 | `loadKey`: guarda, comprueba y borra la clave de la API de Location Logic; se construye con su conector | improve | eng | modules/inventory/src/connectors-api.ts:39 |  | decided |
| IM-144 | inventory-master/backend/location-logic-secret.js:13 | `keyConfigured`: indica si hay secreto o certificado configurado, sin mostrarlo | platform | eng | modules/inventory/src/connectors-api.ts:39 |  | implemented |
| IM-145 | inventory-master/backend/location-logic-secret.js:17 | `saveKey`: guarda, comprueba y borra la clave de la API de Location Logic; se construye con su conector | improve | eng | modules/inventory/src/connectors-api.ts:39 |  | decided |
| IM-146 | inventory-master/backend/location-logic-secret.js:25 | `clearKey`: guarda, comprueba y borra la clave de la API de Location Logic; se construye con su conector | improve | eng | modules/inventory/src/connectors-api.ts:39 |  | decided |
| IM-147 | inventory-master/backend/mailBridge.js:14 | `tryRequire`: ayudas para cargar el correo global de V7 y leer su configuración; V8 usa el correo de la plataforma | drop | eng |  |  | dropped |
| IM-148 | inventory-master/backend/mailBridge.js:35 | `readJsonSafe`: ayudas para cargar el correo global de V7 y leer su configuración; V8 usa el correo de la plataforma | drop | eng |  |  | dropped |
| IM-149 | inventory-master/backend/mailBridge.js:42 | `firstNonEmpty`: ayudas para cargar el correo global de V7 y leer su configuración; V8 usa el correo de la plataforma | drop | eng |  |  | dropped |
| IM-150 | inventory-master/backend/mailBridge.js:57 | `buildSmtpConfig`: lee el SMTP global, envía y verifica; V8 envía con el servicio de correo de la plataforma | platform | eng | packages/mailer/src/index.ts:1 |  | implemented |
| IM-151 | inventory-master/backend/mailBridge.js:81 | `sendMail`: lee el SMTP global, envía y verifica; V8 envía con el servicio de correo de la plataforma | platform | eng | packages/mailer/src/index.ts:1 |  | implemented |
| IM-152 | inventory-master/backend/mailBridge.js:97 | `verifySmtp`: lee el SMTP global, envía y verifica; V8 envía con el servicio de correo de la plataforma | platform | eng | packages/mailer/src/index.ts:1 |  | implemented |
| IM-153 | inventory-master/backend/manageengine-client.js:9 | `normalizeBaseUrl`: ManageEngine solo por HTTPS y sin credenciales en la dirección; verificación de certificado con la CA propia; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-154 | inventory-master/backend/manageengine-client.js:16 | `buildRequestOptions`: ManageEngine solo por HTTPS y sin credenciales en la dirección; verificación de certificado con la CA propia; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-155 | inventory-master/backend/manageengine-client.js:27 | `providerDetail`: el error de ManageEngine conserva el código y el texto del proveedor sin mostrar el token (por ejemplo el código 1010 de clave no autorizada); se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-156 | inventory-master/backend/manageengine-client.js:28 | `clean`: el error de ManageEngine conserva el código y el texto del proveedor sin mostrar el token (por ejemplo el código 1010 de clave no autorizada); se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-157 | inventory-master/backend/manageengine-client.js:38 | `providerError`: el error de ManageEngine conserva el código y el texto del proveedor sin mostrar el token (por ejemplo el código 1010 de clave no autorizada); se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-158 | inventory-master/backend/manageengine-client.js:43 | `requestJson`: petición con límite de tamaño (25 MB) y de tiempo, y lectura de la respuesta sin distinguir mayúsculas; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-159 | inventory-master/backend/manageengine-client.js:76 | `objectValueCaseInsensitive`: petición con límite de tamaño (25 MB) y de tiempo, y lectura de la respuesta sin distinguir mayúsculas; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-160 | inventory-master/backend/manageengine-client.js:82 | `responseContainer`: petición con límite de tamaño (25 MB) y de tiempo, y lectura de la respuesta sin distinguir mayúsculas; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-161 | inventory-master/backend/manageengine-client.js:86 | `parsePage`: petición con límite de tamaño (25 MB) y de tiempo, y lectura de la respuesta sin distinguir mayúsculas; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-162 | inventory-master/backend/manageengine-client.js:97 | `fetchAll`: lee todas las páginas de ManageEngine hasta 500 y falla si se pasan; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-163 | inventory-master/backend/manageengine-client.js:110 | `probe`: probar la conexión de ManageEngine con los dos endpoints (scancomputers y som/computers) y falla si cualquiera falla; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-164 | inventory-master/backend/manageengine-client.js:129 | `sync`: sincronizar ManageEngine pidiendo los dos endpoints, solo equipos instalados; sigue con uno si el otro falla y lo dice; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-165 | inventory-master/backend/manageengine-client.js:133 | `query`: sincronizar ManageEngine pidiendo los dos endpoints, solo equipos instalados; sigue con uno si el otro falla y lo dice; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-166 | inventory-master/backend/manageengine-secret.js:10 | `loadToken`: guarda, comprueba y borra el token de la API de ManageEngine; se construye con su conector | improve | eng | modules/inventory/src/connectors-api.ts:39 |  | decided |
| IM-167 | inventory-master/backend/manageengine-secret.js:15 | `tokenConfigured`: indica si hay secreto o certificado configurado, sin mostrarlo | platform | eng | modules/inventory/src/connectors-api.ts:39 |  | implemented |
| IM-168 | inventory-master/backend/manageengine-secret.js:19 | `saveToken`: guarda, comprueba y borra el token de la API de ManageEngine; se construye con su conector | improve | eng | modules/inventory/src/connectors-api.ts:39 |  | decided |
| IM-169 | inventory-master/backend/manageengine-secret.js:27 | `clearToken`: guarda, comprueba y borra el token de la API de ManageEngine; se construye con su conector | improve | eng | modules/inventory/src/connectors-api.ts:39 |  | decided |
| IM-170 | inventory-master/backend/manageengine-secret.js:32 | `loadTrustedCa`: certificado de confianza propio del proveedor (solo bloques PEM, hasta 256 KB, comprobado al guardar) para Greenbone y ManageEngine; se construye con cada conector | improve | eng | modules/inventory/src/connectors-api.ts:39 |  | decided |
| IM-171 | inventory-master/backend/manageengine-secret.js:37 | `caConfigured`: indica si hay secreto o certificado configurado, sin mostrarlo | platform | eng | modules/inventory/src/connectors-api.ts:39 |  | implemented |
| IM-172 | inventory-master/backend/manageengine-secret.js:41 | `normalizeCaPem`: certificado de confianza propio del proveedor (solo bloques PEM, hasta 256 KB, comprobado al guardar) para Greenbone y ManageEngine; se construye con cada conector | improve | eng | modules/inventory/src/connectors-api.ts:39 |  | decided |
| IM-173 | inventory-master/backend/manageengine-secret.js:52 | `saveTrustedCa`: certificado de confianza propio del proveedor (solo bloques PEM, hasta 256 KB, comprobado al guardar) para Greenbone y ManageEngine; se construye con cada conector | improve | eng | modules/inventory/src/connectors-api.ts:39 |  | decided |
| IM-174 | inventory-master/backend/manageengine-secret.js:59 | `clearTrustedCa`: certificado de confianza propio del proveedor (solo bloques PEM, hasta 256 KB, comprobado al guardar) para Greenbone y ManageEngine; se construye con cada conector | improve | eng | modules/inventory/src/connectors-api.ts:39 |  | decided |
| IM-175 | inventory-master/backend/module.js:76 | `forgetFinishedJobs`: olvida trabajos terminados tras 24 horas; V8 usa la cola de trabajos de la plataforma | platform | eng | modules/inventory/src/job.ts:6 |  | implemented |
| IM-176 | inventory-master/backend/module.js:83 | `closeInterruptedRuns`: marca como error las ejecuciones que quedaron "en curso" cuando el servidor se detuvo; V8 la cola de trabajos las reintenta o las cierra | platform | eng | modules/inventory/src/job.ts:6 |  | implemented |
| IM-177 | inventory-master/backend/module.js:98 | `deadlineUsers`: limpieza cada hora: borra cargas de más de 30 días que no se usan, descarta datos vencidos de ejecuciones y refresca plazos; V8 limpia cada día por días de retención y deja siempre la carga más reciente de cada fuente | improve | eng | modules/inventory/src/tasks.ts:32 |  | implemented |
| IM-178 | inventory-master/backend/module.js:100 | `pruneUploads`: limpieza cada hora: borra cargas de más de 30 días que no se usan, descarta datos vencidos de ejecuciones y refresca plazos; V8 limpia cada día por días de retención y deja siempre la carga más reciente de cada fuente | improve | eng | modules/inventory/src/tasks.ts:32 |  | implemented |
| IM-179 | inventory-master/backend/module.js:121 | `runHousekeeping`: limpieza cada hora: borra cargas de más de 30 días que no se usan, descarta datos vencidos de ejecuciones y refresca plazos; V8 limpia cada día por días de retención y deja siempre la carga más reciente de cada fuente | improve | eng | modules/inventory/src/tasks.ts:32 |  | implemented |
| IM-180 | inventory-master/backend/module.js:144 | `loadSourceSettings`: lee los ajustes de fuentes y compara destinos | platform | eng | modules/inventory/src/api.ts:138 |  | implemented |
| IM-181 | inventory-master/backend/module.js:148 | `destination`: lee los ajustes de fuentes y compara destinos | platform | eng | modules/inventory/src/api.ts:138 |  | implemented |
| IM-182 | inventory-master/backend/module.js:168 | `withSecretFlags`: guarda los ajustes de fuentes y borra los secretos de un proveedor si cambia su dirección (para que no se envíen a otro destino), con banderas de si hay secreto; no devuelve secretos; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-183 | inventory-master/backend/module.js:184 | `storeSourceSettings`: guarda los ajustes de fuentes y borra los secretos de un proveedor si cambia su dirección (para que no se envíen a otro destino), con banderas de si hay secreto; no devuelve secretos; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-184 | inventory-master/backend/module.js:201 | `publicSourceSettings`: guarda los ajustes de fuentes y borra los secretos de un proveedor si cambia su dirección (para que no se envíen a otro destino), con banderas de si hay secreto; no devuelve secretos; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-185 | inventory-master/backend/module.js:267 | `safeAdError`: error de AD en vivo sin detalles internos, estado de la última sincronización y guarda las filas de AD; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-186 | inventory-master/backend/module.js:273 | `saveSourceStatus`: error de AD en vivo sin detalles internos, estado de la última sincronización y guarda las filas de AD; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-187 | inventory-master/backend/module.js:283 | `syncLiveAd`: error de AD en vivo sin detalles internos, estado de la última sincronización y guarda las filas de AD; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-188 | inventory-master/backend/module.js:317 | `isManageEngineTlsError`: ManageEngine: error de certificado, mensaje con la consulta fallida y lo que dice el proveedor, aviso de sincronización parcial que dice si queda la copia anterior, dirección y configuración con token y CA; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-189 | inventory-master/backend/module.js:321 | `safeManageEngineError`: ManageEngine: error de certificado, mensaje con la consulta fallida y lo que dice el proveedor, aviso de sincronización parcial que dice si queda la copia anterior, dirección y configuración con token y CA; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-190 | inventory-master/backend/module.js:331 | `manageEngineErrorLogFields`: ManageEngine: error de certificado, mensaje con la consulta fallida y lo que dice el proveedor, aviso de sincronización parcial que dice si queda la copia anterior, dirección y configuración con token y CA; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-191 | inventory-master/backend/module.js:336 | `manageEnginePartialError`: ManageEngine: error de certificado, mensaje con la consulta fallida y lo que dice el proveedor, aviso de sincronización parcial que dice si queda la copia anterior, dirección y configuración con token y CA; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-192 | inventory-master/backend/module.js:344 | `sanitizedManageEngineBaseUrl`: ManageEngine: error de certificado, mensaje con la consulta fallida y lo que dice el proveedor, aviso de sincronización parcial que dice si queda la copia anterior, dirección y configuración con token y CA; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-193 | inventory-master/backend/module.js:349 | `loadManageEngineConfig`: ManageEngine: error de certificado, mensaje con la consulta fallida y lo que dice el proveedor, aviso de sincronización parcial que dice si queda la copia anterior, dirección y configuración con token y CA; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-194 | inventory-master/backend/module.js:365 | `syncManageEngine`: ManageEngine: error de certificado, mensaje con la consulta fallida y lo que dice el proveedor, aviso de sincronización parcial que dice si queda la copia anterior, dirección y configuración con token y CA; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-195 | inventory-master/backend/module.js:404 | `loadSophosConfig`: Sophos: configuración con ID y secreto, estado de la última sincronización con conteos de computadoras y servidores y la copia de filas; un fallo parcial queda como parcial; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-196 | inventory-master/backend/module.js:413 | `syncSophos`: Sophos: configuración con ID y secreto, estado de la última sincronización con conteos de computadoras y servidores y la copia de filas; un fallo parcial queda como parcial; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-197 | inventory-master/backend/module.js:454 | `safeLocationLogicSyncError`: Location Logic: errores y configuración con cuenta, clave, filtros y tiempo; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-198 | inventory-master/backend/module.js:461 | `loadLocationLogicConfig`: Location Logic: errores y configuración con cuenta, clave, filtros y tiempo; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-199 | inventory-master/backend/module.js:480 | `syncLocationLogic`: Location Logic: errores y configuración con cuenta, clave, filtros y tiempo; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-200 | inventory-master/backend/module.js:509 | `syncIntune`: Intune y Defender: estado de la sincronización con importados, excluidos y motivos y plataformas excluidas, y copia de filas; un fallo parcial dice cuántos equipos y páginas se leyeron; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-201 | inventory-master/backend/module.js:552 | `syncDefender`: Intune y Defender: estado de la sincronización con importados, excluidos y motivos y plataformas excluidas, y copia de filas; un fallo parcial dice cuántos equipos y páginas se leyeron; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-202 | inventory-master/backend/module.js:599 | `safeGreenboneError`: Greenbone: mensajes de error por tipo (TLS, autenticación, permiso, tiempo, conexión, SSH), configuración TLS o SSH que exige la huella del servidor o confiar en la primera, y guarda la huella la primera vez; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-203 | inventory-master/backend/module.js:625 | `greenboneErrorLogFields`: Greenbone: mensajes de error por tipo (TLS, autenticación, permiso, tiempo, conexión, SSH), configuración TLS o SSH que exige la huella del servidor o confiar en la primera, y guarda la huella la primera vez; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-204 | inventory-master/backend/module.js:637 | `loadGreenboneConfig`: Greenbone: mensajes de error por tipo (TLS, autenticación, permiso, tiempo, conexión, SSH), configuración TLS o SSH que exige la huella del servidor o confiar en la primera, y guarda la huella la primera vez; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-205 | inventory-master/backend/module.js:709 | `persistGreenboneHostKeyFingerprintIfNeeded`: Greenbone: mensajes de error por tipo (TLS, autenticación, permiso, tiempo, conexión, SSH), configuración TLS o SSH que exige la huella del servidor o confiar en la primera, y guarda la huella la primera vez; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-206 | inventory-master/backend/module.js:725 | `syncGreenbone`: sincroniza Greenbone: guarda tareas, objetivos, informes, equipos y resultados; un fallo parcial no reemplaza la copia anterior; arrastra el historial de informes; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-207 | inventory-master/backend/module.js:793 | `syncOrUseSnapshot`: al generar el reporte sincroniza cada fuente o, si la sincronización automática está apagada, usa la última copia y falla si no existe; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-208 | inventory-master/backend/module.js:826 | `normalizeRunOwner`: una ejecución de reporte tiene un dueño, un avance temporal de 10 minutos por sesión y una copia de las fuentes que vive 2 horas; V8 trabaja con las cargas guardadas de cada fuente y no necesita esa copia temporal | improve | eng | modules/inventory/src/api.ts:84 |  | implemented |
| IM-209 | inventory-master/backend/module.js:830 | `normalizeProgressId`: una ejecución de reporte tiene un dueño, un avance temporal de 10 minutos por sesión y una copia de las fuentes que vive 2 horas; V8 trabaja con las cargas guardadas de cada fuente y no necesita esa copia temporal | improve | eng | modules/inventory/src/api.ts:84 |  | implemented |
| IM-210 | inventory-master/backend/module.js:835 | `pruneSourceRunProgress`: una ejecución de reporte tiene un dueño, un avance temporal de 10 minutos por sesión y una copia de las fuentes que vive 2 horas; V8 trabaja con las cargas guardadas de cada fuente y no necesita esa copia temporal | improve | eng | modules/inventory/src/api.ts:84 |  | implemented |
| IM-211 | inventory-master/backend/module.js:842 | `saveSourceRunProgress`: una ejecución de reporte tiene un dueño, un avance temporal de 10 minutos por sesión y una copia de las fuentes que vive 2 horas; V8 trabaja con las cargas guardadas de cada fuente y no necesita esa copia temporal | improve | eng | modules/inventory/src/api.ts:84 |  | implemented |
| IM-212 | inventory-master/backend/module.js:858 | `publicSourceRunProgress`: una ejecución de reporte tiene un dueño, un avance temporal de 10 minutos por sesión y una copia de las fuentes que vive 2 horas; V8 trabaja con las cargas guardadas de cada fuente y no necesita esa copia temporal | improve | eng | modules/inventory/src/api.ts:84 |  | implemented |
| IM-213 | inventory-master/backend/module.js:864 | `loadVulnerabilityExceptionPolicy`: política de excepciones de vulnerabilidades (categorías de cobertura, notas obligatorias y qué bloquea el reporte) con versión, quién y cuándo, historial de 20 versiones y restaurar la anterior; V8 guarda la política con auditoría | improve | eng | modules/inventory/src/api.ts:138 |  | implemented |
| IM-214 | inventory-master/backend/module.js:871 | `vulnerabilityExceptionPolicyState`: política de excepciones de vulnerabilidades (categorías de cobertura, notas obligatorias y qué bloquea el reporte) con versión, quién y cuándo, historial de 20 versiones y restaurar la anterior; V8 guarda la política con auditoría | improve | eng | modules/inventory/src/api.ts:138 |  | implemented |
| IM-215 | inventory-master/backend/module.js:882 | `settingsCapabilities`: política de excepciones de vulnerabilidades (categorías de cobertura, notas obligatorias y qué bloquea el reporte) con versión, quién y cuándo, historial de 20 versiones y restaurar la anterior; V8 guarda la política con auditoría | improve | eng | modules/inventory/src/api.ts:138 |  | implemented |
| IM-216 | inventory-master/backend/module.js:896 | `saveVulnerabilityExceptionPolicy`: política de excepciones de vulnerabilidades (categorías de cobertura, notas obligatorias y qué bloquea el reporte) con versión, quién y cuándo, historial de 20 versiones y restaurar la anterior; V8 guarda la política con auditoría | improve | eng | modules/inventory/src/api.ts:138 |  | implemented |
| IM-217 | inventory-master/backend/module.js:922 | `summarizeSourceProgress`: avance por fuente (completadas, fallidas, fuente actual), error resumido sin secretos y limpieza de secretos antes de guardar la copia | improve | eng | modules/inventory/src/api.ts:84 |  | implemented |
| IM-218 | inventory-master/backend/module.js:931 | `conciseProgressError`: avance por fuente (completadas, fallidas, fuente actual), error resumido sin secretos y limpieza de secretos antes de guardar la copia | improve | eng | modules/inventory/src/api.ts:84 |  | implemented |
| IM-219 | inventory-master/backend/module.js:937 | `sanitizePersistedRunValue`: avance por fuente (completadas, fallidas, fuente actual), error resumido sin secretos y limpieza de secretos antes de guardar la copia | improve | eng | modules/inventory/src/api.ts:84 |  | implemented |
| IM-220 | inventory-master/backend/module.js:947 | `persistRunSnapshot`: una ejecución está lista para revisión si todas las fuentes activas se sincronizaron y la cobertura de vulnerabilidades corresponde a esa ejecución, está completa, coincide con la configuración actual y está lista; si Greenbone está apagado la cobertura no aplica; V8 evalúa la cobertura sobre los datos cargados y no permite generar sin ella | improve | eng | modules/inventory/src/coverage.ts:1 |  | implemented |
| IM-221 | inventory-master/backend/module.js:954 | `enabledRunSourceKeys`: una ejecución está lista para revisión si todas las fuentes activas se sincronizaron y la cobertura de vulnerabilidades corresponde a esa ejecución, está completa, coincide con la configuración actual y está lista; si Greenbone está apagado la cobertura no aplica; V8 evalúa la cobertura sobre los datos cargados y no permite generar sin ella | improve | eng | modules/inventory/src/coverage.ts:1 |  | implemented |
| IM-222 | inventory-master/backend/module.js:958 | `sourceRunSyncValidation`: una ejecución está lista para revisión si todas las fuentes activas se sincronizaron y la cobertura de vulnerabilidades corresponde a esa ejecución, está completa, coincide con la configuración actual y está lista; si Greenbone está apagado la cobertura no aplica; V8 evalúa la cobertura sobre los datos cargados y no permite generar sin ella | improve | eng | modules/inventory/src/coverage.ts:1 |  | implemented |
| IM-223 | inventory-master/backend/module.js:968 | `coverageNotApplicable`: una ejecución está lista para revisión si todas las fuentes activas se sincronizaron y la cobertura de vulnerabilidades corresponde a esa ejecución, está completa, coincide con la configuración actual y está lista; si Greenbone está apagado la cobertura no aplica; V8 evalúa la cobertura sobre los datos cargados y no permite generar sin ella | improve | eng | modules/inventory/src/coverage.ts:1 |  | implemented |
| IM-224 | inventory-master/backend/module.js:976 | `persistedCoverageValidation`: una ejecución está lista para revisión si todas las fuentes activas se sincronizaron y la cobertura de vulnerabilidades corresponde a esa ejecución, está completa, coincide con la configuración actual y está lista; si Greenbone está apagado la cobertura no aplica; V8 evalúa la cobertura sobre los datos cargados y no permite generar sin ella | improve | eng | modules/inventory/src/coverage.ts:1 |  | implemented |
| IM-225 | inventory-master/backend/module.js:999 | `requireRunReadyForReview`: exige ejecución lista para revisar; busca la copia en memoria o guardada, expira y comprueba qué fuentes están activas | improve | eng | modules/inventory/src/coverage.ts:1 |  | implemented |
| IM-226 | inventory-master/backend/module.js:1007 | `getRunSnapshot`: exige ejecución lista para revisar; busca la copia en memoria o guardada, expira y comprueba qué fuentes están activas | improve | eng | modules/inventory/src/coverage.ts:1 |  | implemented |
| IM-227 | inventory-master/backend/module.js:1017 | `pruneRunSnapshots`: exige ejecución lista para revisar; busca la copia en memoria o guardada, expira y comprueba qué fuentes están activas | improve | eng | modules/inventory/src/coverage.ts:1 |  | implemented |
| IM-228 | inventory-master/backend/module.js:1024 | `sourceEnabledForRun`: exige ejecución lista para revisar; busca la copia en memoria o guardada, expira y comprueba qué fuentes están activas | improve | eng | modules/inventory/src/coverage.ts:1 |  | implemented |
| IM-229 | inventory-master/backend/module.js:1028 | `runSingleSourceSync`: sincroniza una fuente (AD, ManageEngine, Intune, Sophos, Defender, Location Logic, Greenbone) y devuelve estado y datos; cada una guarda sus conteos, filtros y huella; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-230 | inventory-master/backend/module.js:1118 | `defaultRunSourceStatus`: crea la ejecución sincronizando las fuentes una por una con avance y errores por fuente, y permite refrescar una sola fuente; V8 lo hará con los conectores | improve | eng | modules/inventory/src/job.ts:6 |  | implemented |
| IM-231 | inventory-master/backend/module.js:1123 | `createRunSnapshot`: crea la ejecución sincronizando las fuentes una por una con avance y errores por fuente, y permite refrescar una sola fuente; V8 lo hará con los conectores | improve | eng | modules/inventory/src/job.ts:6 |  | implemented |
| IM-232 | inventory-master/backend/module.js:1162 | `refreshRunSnapshotSource`: crea la ejecución sincronizando las fuentes una por una con avance y errores por fuente, y permite refrescar una sola fuente; V8 lo hará con los conectores | improve | eng | modules/inventory/src/job.ts:6 |  | implemented |
| IM-233 | inventory-master/backend/module.js:1186 | `publicRunSnapshot`: crea la ejecución sincronizando las fuentes una por una con avance y errores por fuente, y permite refrescar una sola fuente; V8 lo hará con los conectores | improve | eng | modules/inventory/src/job.ts:6 |  | implemented |
| IM-234 | inventory-master/backend/module.js:1201 | `validEvidenceDate`: fechas de evidencia de cobertura y metadatos del libro (corrida, fuente de vulnerabilidades, cuándo se sincronizó Greenbone, rango de evidencia, versión de la política de excepciones); falla si la cobertura no es de esa corrida; V8 escribe estos datos en la hoja de resumen del libro | improve | eng | modules/inventory/src/export.ts:134 |  | implemented |
| IM-235 | inventory-master/backend/module.js:1206 | `coverageEvidenceDates`: fechas de evidencia de cobertura y metadatos del libro (corrida, fuente de vulnerabilidades, cuándo se sincronizó Greenbone, rango de evidencia, versión de la política de excepciones); falla si la cobertura no es de esa corrida; V8 escribe estos datos en la hoja de resumen del libro | improve | eng | modules/inventory/src/export.ts:134 |  | implemented |
| IM-236 | inventory-master/backend/module.js:1217 | `buildWorkbookMetadata`: fechas de evidencia de cobertura y metadatos del libro (corrida, fuente de vulnerabilidades, cuándo se sincronizó Greenbone, rango de evidencia, versión de la política de excepciones); falla si la cobertura no es de esa corrida; V8 escribe estos datos en la hoja de resumen del libro | improve | eng | modules/inventory/src/export.ts:134 |  | implemented |
| IM-237 | inventory-master/backend/module.js:1248 | `persistedCoverageForWorkbook`: fechas de evidencia de cobertura y metadatos del libro (corrida, fuente de vulnerabilidades, cuándo se sincronizó Greenbone, rango de evidencia, versión de la política de excepciones); falla si la cobertura no es de esa corrida; V8 escribe estos datos en la hoja de resumen del libro | improve | eng | modules/inventory/src/export.ts:134 |  | implemented |
| IM-238 | inventory-master/backend/module.js:1267 | `runSnapshotEntry`: toma los datos de una fuente de la corrida o falla si esa fuente no se sincronizó; V8 usa la última carga de cada fuente | improve | eng | modules/inventory/src/insights-api.ts:63 |  | implemented |
| IM-239 | inventory-master/backend/module.js:1277 | `requiredRunSnapshotEntry`: toma los datos de una fuente de la corrida o falla si esa fuente no se sincronizó; V8 usa la última carga de cada fuente | improve | eng | modules/inventory/src/insights-api.ts:63 |  | implemented |
| IM-240 | inventory-master/backend/module.js:1299 | `loadCoveragePolicy`: política, asignaciones y excepciones de enrutamiento de la cobertura y su huella de configuración, para saber si la cobertura quedó vieja; V8 guarda esa política en los ajustes | improve | eng | modules/inventory/src/coverage.ts:22 |  | implemented |
| IM-241 | inventory-master/backend/module.js:1304 | `loadCoverageMappings`: política, asignaciones y excepciones de enrutamiento de la cobertura y su huella de configuración, para saber si la cobertura quedó vieja; V8 guarda esa política en los ajustes | improve | eng | modules/inventory/src/coverage.ts:22 |  | implemented |
| IM-242 | inventory-master/backend/module.js:1307 | `loadCoverageRoutingOverrides`: política, asignaciones y excepciones de enrutamiento de la cobertura y su huella de configuración, para saber si la cobertura quedó vieja; V8 guarda esa política en los ajustes | improve | eng | modules/inventory/src/coverage.ts:22 |  | implemented |
| IM-243 | inventory-master/backend/module.js:1310 | `currentCoverageConfigFingerprint`: política, asignaciones y excepciones de enrutamiento de la cobertura y su huella de configuración, para saber si la cobertura quedó vieja; V8 guarda esa política en los ajustes | improve | eng | modules/inventory/src/coverage.ts:22 |  | implemented |
| IM-244 | inventory-master/backend/module.js:1336 | `resolveGreenboneSnapshotForCoverage`: evalúa la cobertura con el inventario y la copia de Greenbone de la corrida; sólo si queda lista se concilian los hallazgos; una evaluación a la vez por corrida; diagnóstico y descubrimiento de tareas y objetivos con recomendaciones; V8 calcula la cobertura al leer y concilia al cargar el informe | improve | eng | modules/inventory/src/coverage.ts:22 |  | implemented |
| IM-245 | inventory-master/backend/module.js:1368 | `evaluateVulnerabilityCoverage`: evalúa la cobertura con el inventario y la copia de Greenbone de la corrida; sólo si queda lista se concilian los hallazgos; una evaluación a la vez por corrida; diagnóstico y descubrimiento de tareas y objetivos con recomendaciones; V8 calcula la cobertura al leer y concilia al cargar el informe | improve | eng | modules/inventory/src/coverage.ts:22 |  | implemented |
| IM-246 | inventory-master/backend/module.js:1394 | `ensureRunCoverageEvaluation`: evalúa la cobertura con el inventario y la copia de Greenbone de la corrida; sólo si queda lista se concilian los hallazgos; una evaluación a la vez por corrida; diagnóstico y descubrimiento de tareas y objetivos con recomendaciones; V8 calcula la cobertura al leer y concilia al cargar el informe | improve | eng | modules/inventory/src/coverage.ts:22 |  | implemented |
| IM-247 | inventory-master/backend/module.js:1403 | `evaluation`: evalúa la cobertura con el inventario y la copia de Greenbone de la corrida; sólo si queda lista se concilian los hallazgos; una evaluación a la vez por corrida; diagnóstico y descubrimiento de tareas y objetivos con recomendaciones; V8 calcula la cobertura al leer y concilia al cargar el informe | improve | eng | modules/inventory/src/coverage.ts:22 |  | implemented |
| IM-248 | inventory-master/backend/module.js:1431 | `resolveVulnerabilityCoverageForDiagnostics`: evalúa la cobertura con el inventario y la copia de Greenbone de la corrida; sólo si queda lista se concilian los hallazgos; una evaluación a la vez por corrida; diagnóstico y descubrimiento de tareas y objetivos con recomendaciones; V8 calcula la cobertura al leer y concilia al cargar el informe | improve | eng | modules/inventory/src/coverage.ts:22 |  | implemented |
| IM-249 | inventory-master/backend/module.js:1444 | `buildVulnerabilityCoverageReadiness`: evalúa la cobertura con el inventario y la copia de Greenbone de la corrida; sólo si queda lista se concilian los hallazgos; una evaluación a la vez por corrida; diagnóstico y descubrimiento de tareas y objetivos con recomendaciones; V8 calcula la cobertura al leer y concilia al cargar el informe | improve | eng | modules/inventory/src/coverage.ts:22 |  | implemented |
| IM-250 | inventory-master/backend/module.js:1479 | `buildVulnerabilityCoverageDiscovery`: evalúa la cobertura con el inventario y la copia de Greenbone de la corrida; sólo si queda lista se concilian los hallazgos; una evaluación a la vez por corrida; diagnóstico y descubrimiento de tareas y objetivos con recomendaciones; V8 calcula la cobertura al leer y concilia al cargar el informe | improve | eng | modules/inventory/src/coverage.ts:22 |  | implemented |
| IM-251 | inventory-master/backend/module.js:1498 | `resolveAdSource`: elige las filas de cada fuente (AD, ManageEngine, Intune, Location Logic, Sophos, Defender): de la corrida, de la última copia o manual si la fuente no es en vivo; V8 usa siempre la última carga y, con los conectores, la última lectura | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-252 | inventory-master/backend/module.js:1506 | `resolveMeSource`: elige las filas de cada fuente (AD, ManageEngine, Intune, Location Logic, Sophos, Defender): de la corrida, de la última copia o manual si la fuente no es en vivo; V8 usa siempre la última carga y, con los conectores, la última lectura | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-253 | inventory-master/backend/module.js:1519 | `resolveIntuneSource`: elige las filas de cada fuente (AD, ManageEngine, Intune, Location Logic, Sophos, Defender): de la corrida, de la última copia o manual si la fuente no es en vivo; V8 usa siempre la última carga y, con los conectores, la última lectura | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-254 | inventory-master/backend/module.js:1540 | `resolveLlSource`: elige las filas de cada fuente (AD, ManageEngine, Intune, Location Logic, Sophos, Defender): de la corrida, de la última copia o manual si la fuente no es en vivo; V8 usa siempre la última carga y, con los conectores, la última lectura | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-255 | inventory-master/backend/module.js:1550 | `resolveSophosSource`: elige las filas de cada fuente (AD, ManageEngine, Intune, Location Logic, Sophos, Defender): de la corrida, de la última copia o manual si la fuente no es en vivo; V8 usa siempre la última carga y, con los conectores, la última lectura | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-256 | inventory-master/backend/module.js:1571 | `resolveMdrSource`: elige las filas de cada fuente (AD, ManageEngine, Intune, Location Logic, Sophos, Defender): de la corrida, de la última copia o manual si la fuente no es en vivo; V8 usa siempre la última carga y, con los conectores, la última lectura | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-257 | inventory-master/backend/module.js:1613 | `assignUploadId`: arma el id de cada carga | platform | eng | modules/inventory/src/api.ts:55 |  | implemented |
| IM-258 | inventory-master/backend/module.js:1618 | `isPathInside`: comprueba que una ruta quede dentro de la carpeta permitida; V8 no recibe rutas, guarda los archivos por organización | improve | eng | modules/inventory/src/api.ts:55 |  | implemented |
| IM-259 | inventory-master/backend/module.js:1626 | `requiredAssignmentKeys`: qué archivos faltan según las fuentes que no son en vivo (AD, Location Logic, Sophos equipos y servidores, ManageEngine); V8 pide solo las fuentes sin conector | improve | eng | modules/inventory/src/api.ts:40 |  | implemented |
| IM-260 | inventory-master/backend/module.js:1636 | `resolveUploadedPath`: resuelve un archivo subido sin salir de su carpeta; V8 identifica cada archivo por su id guardado | improve | eng | modules/inventory/src/api.ts:55 |  | implemented |
| IM-261 | inventory-master/backend/module.js:1659 | `buildRawArchive`: arma un ZIP con los archivos originales de la corrida; V8 los conserva en cada carga y se descargan uno a uno | improve | eng | modules/inventory/src/api.ts:55 |  | implemented |
| IM-262 | inventory-master/backend/module.js:1693 | `canAccessJob`: sólo el dueño o un administrador abre un trabajo o una corrida; V8 filtra por organización y por permiso del módulo | improve | eng | modules/inventory/src/api.ts:55 |  | implemented |
| IM-263 | inventory-master/backend/module.js:1699 | `canAccessRun`: sólo el dueño o un administrador abre un trabajo o una corrida; V8 filtra por organización y por permiso del módulo | improve | eng | modules/inventory/src/api.ts:55 |  | implemented |
| IM-264 | inventory-master/backend/module.js:1712 | `planReportAttachment`: adjunta el libro al correo si la política de adjuntos lo permite y avisa por qué no; envía el reporte solo al terminar y guarda estado enviado, fallido u omitido; misma pregunta que IM-004 (correo mensual) | add | ask | packages/mailer/src/index.ts:26 |  | read |
| IM-265 | inventory-master/backend/module.js:1728 | `maybeAutoSendReport`: adjunta el libro al correo si la política de adjuntos lo permite y avisa por qué no; envía el reporte solo al terminar y guarda estado enviado, fallido u omitido; misma pregunta que IM-004 (correo mensual) | add | ask | packages/mailer/src/index.ts:26 |  | read |
| IM-266 | inventory-master/backend/module.js:1770 | `publicRun`: devuelve la corrida con sus conteos, estado del correo y si el reporte y el archivo original existen; misma pregunta que IM-098 (historial de reportes) | add | ask | modules/inventory/src/api.ts:55 |  | read |
| IM-267 | inventory-master/backend/module.js:1792 | `clearInventoryHistoryFiles`: borrar el historial elimina los archivos de reportes y cargas sin salir de la carpeta del módulo, cuenta y reporta los fallos, y no toca corridas en curso; V8 borra por retención y con auditoría | improve | eng | modules/inventory/src/api.ts:55 |  | implemented |
| IM-268 | inventory-master/backend/module.js:1801 | `removeLinkedFile`: borrar el historial elimina los archivos de reportes y cargas sin salir de la carpeta del módulo, cuenta y reporta los fallos, y no toca corridas en curso; V8 borra por retención y con auditoría | improve | eng | modules/inventory/src/api.ts:55 |  | implemented |
| IM-269 | inventory-master/backend/module.js:1823 | `isJobId`: valida el id de carga y arma las rutas de cada archivo asignado (AD, Location Logic, Sophos, ManageEngine, Intune, red, vulnerabilidades) | improve | eng | modules/inventory/src/api.ts:55 |  | implemented |
| IM-270 | inventory-master/backend/module.js:1847 | `resolveAssignmentPaths`: valida el id de carga y arma las rutas de cada archivo asignado (AD, Location Logic, Sophos, ManageEngine, Intune, red, vulnerabilidades) | improve | eng | modules/inventory/src/api.ts:55 |  | implemented |
| IM-271 | inventory-master/backend/module.js:1869 | `buildRequiredEndpointNotesPreview`: vista previa de las notas obligatorias que faltan para los equipos de esa corrida con las fuentes, la cobertura y la política de excepciones; V8 las calcula con las notas guardadas | improve | eng | modules/inventory/src/notes.ts:100 |  | implemented |
| IM-272 | inventory-master/backend/module.js:1927 | `buildCurrentRunPipelineOptions`: arma las opciones del pipeline para la corrida combinando las seis fuentes en paralelo | improve | eng | modules/inventory/src/api.ts:55 |  | implemented |
| IM-273 | inventory-master/backend/module.js:1959 | `checklistUserId`: lista de personas que pueden recibir hallazgos (grupo de vulnerabilidades o administrador, activas); V8 usa los usuarios de la organización con el permiso del módulo | improve | eng | modules/inventory/src/vulnerabilities-api.ts:163 |  | implemented |
| IM-274 | inventory-master/backend/module.js:1966 | `normalizeChecklistUsers`: lista de personas que pueden recibir hallazgos (grupo de vulnerabilidades o administrador, activas); V8 usa los usuarios de la organización con el permiso del módulo | improve | eng | modules/inventory/src/vulnerabilities-api.ts:163 |  | implemented |
| IM-275 | inventory-master/backend/module.js:1977 | `suggestedAssignmentTeam`: sugiere el equipo (redes, sistemas, soporte) según la clasificación del equipo y el responsable según variables de entorno; misma pregunta que IM-888 (V8 asigna a mano) | keep | ask | modules/inventory/src/vulnerabilities-api.ts:163 |  | read |
| IM-276 | inventory-master/backend/module.js:1987 | `suggestedOwner`: sugiere el equipo (redes, sistemas, soporte) según la clasificación del equipo y el responsable según variables de entorno; misma pregunta que IM-888 (V8 asigna a mano) | keep | ask | modules/inventory/src/vulnerabilities-api.ts:163 |  | read |
| IM-277 | inventory-master/backend/module.js:2007 | `buildRouter`: arma las rutas con los proveedores, exige rol admin o fill, y resuelve el actor y si es administrador; V8 usa el guardia de permisos del módulo por organización y grupo | improve | eng | modules/inventory/src/api.ts:19 |  | implemented |
| IM-278 | inventory-master/backend/module.js:2025 | `checklistUsers`: arma las rutas con los proveedores, exige rol admin o fill, y resuelve el actor y si es administrador; V8 usa el guardia de permisos del módulo por organización y grupo | improve | eng | modules/inventory/src/api.ts:19 |  | implemented |
| IM-279 | inventory-master/backend/module.js:2030 | `findChecklistUser`: arma las rutas con los proveedores, exige rol admin o fill, y resuelve el actor y si es administrador; V8 usa el guardia de permisos del módulo por organización y grupo | improve | eng | modules/inventory/src/api.ts:19 |  | implemented |
| IM-280 | inventory-master/backend/module.js:2031 | `actorFromRequest`: arma las rutas con los proveedores, exige rol admin o fill, y resuelve el actor y si es administrador; V8 usa el guardia de permisos del módulo por organización y grupo | improve | eng | modules/inventory/src/api.ts:19 |  | implemented |
| IM-281 | inventory-master/backend/module.js:2036 | `requestIsAdmin`: arma las rutas con los proveedores, exige rol admin o fill, y resuelve el actor y si es administrador; V8 usa el guardia de permisos del módulo por organización y grupo | improve | eng | modules/inventory/src/api.ts:19 |  | implemented |
| IM-282 | inventory-master/backend/module.js:2042 | `saveNotesForRequest`: arma las rutas con los proveedores, exige rol admin o fill, y resuelve el actor y si es administrador; V8 usa el guardia de permisos del módulo por organización y grupo | improve | eng | modules/inventory/src/api.ts:19 |  | implemented |
| IM-283 | inventory-master/backend/module.js:2059 | `decorateVulnerabilityResult`: añade a cada hallazgo el responsable sugerido, las acciones permitidas y la automatización con la carga de trabajo; misma pregunta que IM-888 | keep | ask | modules/inventory/src/vulnerabilities-api.ts:163 |  | read |
| IM-284 | inventory-master/backend/module.js:2062 | `automationFor`: añade a cada hallazgo el responsable sugerido, las acciones permitidas y la automatización con la carga de trabajo; misma pregunta que IM-888 | keep | ask | modules/inventory/src/vulnerabilities-api.ts:163 |  | read |
| IM-285 | inventory-master/backend/module.js:2080 | `requestOwnsRun`: una corrida sólo la ve quien la creó; V8 las cargas pertenecen a la organización y las ve quien tenga el permiso | improve | eng | modules/inventory/src/api.ts:55 |  | implemented |
| IM-286 | inventory-master/backend/module.js:2099 | `GET /api/source-settings/public`: entrega los ajustes de fuentes sin secretos, la política de excepciones y qué puede configurarse | improve | eng | modules/inventory/src/api.ts:138 |  | implemented |
| IM-287 | inventory-master/backend/module.js:2107 | `GET /api/source-runs`: últimas 20 corridas del usuario y avance de una corrida en curso; V8 muestra las cargas en la lista de cargas y el avance de la tarea | improve | eng | modules/inventory/src/api.ts:55 |  | implemented |
| IM-288 | inventory-master/backend/module.js:2119 | `GET /api/source-run-progress/: últimas 20 corridas del usuario y avance de una corrida en curso; V8 muestra las cargas en la lista de cargas y el avance de la tarea | improve | eng | modules/inventory/src/api.ts:55 |  | implemented |
| IM-289 | inventory-master/backend/module.js:2134 | `runSourceRunSync`: sincroniza todas las fuentes activas de una vez con avance, evalúa la cobertura y avisa si falla; solo una sincronización a la vez (límite 20 minutos), en primer plano o en segundo plano; V8 lo hará con la cola de tareas cuando existan los conectores | improve | eng | modules/inventory/src/api.ts:49 |  | implemented |
| IM-290 | inventory-master/backend/module.js:2189 | `POST /api/source-run/sync`: sincroniza todas las fuentes activas de una vez con avance, evalúa la cobertura y avisa si falla; solo una sincronización a la vez (límite 20 minutos), en primer plano o en segundo plano; V8 lo hará con la cola de tareas cuando existan los conectores | improve | eng | modules/inventory/src/api.ts:49 |  | implemented |
| IM-291 | inventory-master/backend/module.js:2209 | `POST /api/source-run/: vuelve a sincronizar una sola fuente de la corrida y reevalúa la cobertura | improve | eng | modules/inventory/src/api.ts:49 |  | implemented |
| IM-292 | inventory-master/backend/module.js:2238 | `GET /api/source-run/: abre una corrida y evalúa su cobertura de vulnerabilidades; V8 calcula la cobertura al leer | improve | eng | modules/inventory/src/coverage.ts:22 |  | implemented |
| IM-293 | inventory-master/backend/module.js:2245 | `POST /api/source-run/: abre una corrida y evalúa su cobertura de vulnerabilidades; V8 calcula la cobertura al leer | improve | eng | modules/inventory/src/coverage.ts:22 |  | implemented |
| IM-294 | inventory-master/backend/module.js:2271 | `POST /api/vulnerability-coverage/evaluate`: abre una corrida y evalúa su cobertura de vulnerabilidades; V8 calcula la cobertura al leer | improve | eng | modules/inventory/src/coverage.ts:22 |  | implemented |
| IM-295 | inventory-master/backend/module.js:2290 | `POST /api/vulnerability-coverage/readiness`: qué falta para que la cobertura esté lista (equipos esperados por clase, tareas y objetivos de Greenbone, recomendaciones de mapeo); V8 muestra la cobertura con los equipos sin escanear | improve | eng | modules/inventory/src/insights-api.ts:63 |  | implemented |
| IM-296 | inventory-master/backend/module.js:2314 | `POST /api/admin/vulnerability-coverage/discovery`: qué falta para que la cobertura esté lista (equipos esperados por clase, tareas y objetivos de Greenbone, recomendaciones de mapeo); V8 muestra la cobertura con los equipos sin escanear | improve | eng | modules/inventory/src/insights-api.ts:63 |  | implemented |
| IM-297 | inventory-master/backend/module.js:2337 | `GET /api/vulnerability-coverage/: lee la cobertura ya evaluada de una corrida y avisa si la configuración cambió desde entonces; V8 la calcula en cada lectura con la configuración actual | improve | eng | modules/inventory/src/coverage.ts:22 |  | implemented |
| IM-298 | inventory-master/backend/module.js:2353 | `analyticsInput`: analítica de vulnerabilidades con rango (7, 30, 90 días o propio) y filtros de clase, alcance, severidad y estado; vistas de resumen ejecutivo, técnica, calendario de riesgo, anomalías del escáner, excepciones recurrentes y exportación CSV; V8 muestra las mismas medidas en pantalla y exporta el libro | improve | eng | modules/inventory/src/insights-api.ts:40 |  | implemented |
| IM-299 | inventory-master/backend/module.js:2369 | `analyticsError`: analítica de vulnerabilidades con rango (7, 30, 90 días o propio) y filtros de clase, alcance, severidad y estado; vistas de resumen ejecutivo, técnica, calendario de riesgo, anomalías del escáner, excepciones recurrentes y exportación CSV; V8 muestra las mismas medidas en pantalla y exporta el libro | improve | eng | modules/inventory/src/insights-api.ts:40 |  | implemented |
| IM-300 | inventory-master/backend/module.js:2374 | `analyticsPayload`: analítica de vulnerabilidades con rango (7, 30, 90 días o propio) y filtros de clase, alcance, severidad y estado; vistas de resumen ejecutivo, técnica, calendario de riesgo, anomalías del escáner, excepciones recurrentes y exportación CSV; V8 muestra las mismas medidas en pantalla y exporta el libro | improve | eng | modules/inventory/src/insights-api.ts:40 |  | implemented |
| IM-301 | inventory-master/backend/module.js:2377 | `GET /api/analytics/summary`: analítica de vulnerabilidades con rango (7, 30, 90 días o propio) y filtros de clase, alcance, severidad y estado; vistas de resumen ejecutivo, técnica, calendario de riesgo, anomalías del escáner, excepciones recurrentes y exportación CSV; V8 muestra las mismas medidas en pantalla y exporta el libro | improve | eng | modules/inventory/src/insights-api.ts:40 |  | implemented |
| IM-302 | inventory-master/backend/module.js:2399 | `GET /api/analytics/technical`: analítica de vulnerabilidades con rango (7, 30, 90 días o propio) y filtros de clase, alcance, severidad y estado; vistas de resumen ejecutivo, técnica, calendario de riesgo, anomalías del escáner, excepciones recurrentes y exportación CSV; V8 muestra las mismas medidas en pantalla y exporta el libro | improve | eng | modules/inventory/src/insights-api.ts:40 |  | implemented |
| IM-303 | inventory-master/backend/module.js:2405 | `GET /api/analytics/risk-calendar`: analítica de vulnerabilidades con rango (7, 30, 90 días o propio) y filtros de clase, alcance, severidad y estado; vistas de resumen ejecutivo, técnica, calendario de riesgo, anomalías del escáner, excepciones recurrentes y exportación CSV; V8 muestra las mismas medidas en pantalla y exporta el libro | improve | eng | modules/inventory/src/insights-api.ts:40 |  | implemented |
| IM-304 | inventory-master/backend/module.js:2411 | `GET /api/analytics/scanner-anomalies`: analítica de vulnerabilidades con rango (7, 30, 90 días o propio) y filtros de clase, alcance, severidad y estado; vistas de resumen ejecutivo, técnica, calendario de riesgo, anomalías del escáner, excepciones recurrentes y exportación CSV; V8 muestra las mismas medidas en pantalla y exporta el libro | improve | eng | modules/inventory/src/insights-api.ts:40 |  | implemented |
| IM-305 | inventory-master/backend/module.js:2417 | `GET /api/analytics/recurring-exceptions`: analítica de vulnerabilidades con rango (7, 30, 90 días o propio) y filtros de clase, alcance, severidad y estado; vistas de resumen ejecutivo, técnica, calendario de riesgo, anomalías del escáner, excepciones recurrentes y exportación CSV; V8 muestra las mismas medidas en pantalla y exporta el libro | improve | eng | modules/inventory/src/insights-api.ts:40 |  | implemented |
| IM-306 | inventory-master/backend/module.js:2423 | `GET /api/analytics/export.csv`: analítica de vulnerabilidades con rango (7, 30, 90 días o propio) y filtros de clase, alcance, severidad y estado; vistas de resumen ejecutivo, técnica, calendario de riesgo, anomalías del escáner, excepciones recurrentes y exportación CSV; V8 muestra las mismas medidas en pantalla y exporta el libro | improve | eng | modules/inventory/src/insights-api.ts:40 |  | implemented |
| IM-307 | inventory-master/backend/module.js:2436 | `GET /api/vulnerabilities/users`: lista de personas y de políticas activas de asignación; misma pregunta que IM-888 | keep | ask | modules/inventory/src/vulnerabilities-api.ts:163 |  | read |
| IM-308 | inventory-master/backend/module.js:2440 | `GET /api/vulnerability-assignment-policy-options`: lista de personas y de políticas activas de asignación; misma pregunta que IM-888 | keep | ask | modules/inventory/src/vulnerabilities-api.ts:163 |  | read |
| IM-309 | inventory-master/backend/module.js:2444 | `policyError`: administración de políticas de asignación y de plazo (crear, editar con versión, clonar, vista previa, cambiar modo, archivar, aplicar) y avisos pendientes con entrega manual; misma pregunta que IM-888 | keep | ask | modules/inventory/src/vulnerabilities-api.ts:169 |  | read |
| IM-310 | inventory-master/backend/module.js:2449 | `GET /api/admin/vulnerability-assignment-policies`: administración de políticas de asignación y de plazo (crear, editar con versión, clonar, vista previa, cambiar modo, archivar, aplicar) y avisos pendientes con entrega manual; misma pregunta que IM-888 | keep | ask | modules/inventory/src/vulnerabilities-api.ts:169 |  | read |
| IM-311 | inventory-master/backend/module.js:2453 | `POST /api/admin/vulnerability-assignment-policies`: administración de políticas de asignación y de plazo (crear, editar con versión, clonar, vista previa, cambiar modo, archivar, aplicar) y avisos pendientes con entrega manual; misma pregunta que IM-888 | keep | ask | modules/inventory/src/vulnerabilities-api.ts:169 |  | read |
| IM-312 | inventory-master/backend/module.js:2456 | `GET /api/admin/vulnerability-assignment-policies/: administración de políticas de asignación y de plazo (crear, editar con versión, clonar, vista previa, cambiar modo, archivar, aplicar) y avisos pendientes con entrega manual; misma pregunta que IM-888 | keep | ask | modules/inventory/src/vulnerabilities-api.ts:169 |  | read |
| IM-313 | inventory-master/backend/module.js:2459 | `PATCH /api/admin/vulnerability-assignment-policies/: administración de políticas de asignación y de plazo (crear, editar con versión, clonar, vista previa, cambiar modo, archivar, aplicar) y avisos pendientes con entrega manual; misma pregunta que IM-888 | keep | ask | modules/inventory/src/vulnerabilities-api.ts:169 |  | read |
| IM-314 | inventory-master/backend/module.js:2462 | `POST /api/admin/vulnerability-assignment-policies/: administración de políticas de asignación y de plazo (crear, editar con versión, clonar, vista previa, cambiar modo, archivar, aplicar) y avisos pendientes con entrega manual; misma pregunta que IM-888 | keep | ask | modules/inventory/src/vulnerabilities-api.ts:169 |  | read |
| IM-315 | inventory-master/backend/module.js:2465 | `POST /api/admin/vulnerability-assignment-policies/: administración de políticas de asignación y de plazo (crear, editar con versión, clonar, vista previa, cambiar modo, archivar, aplicar) y avisos pendientes con entrega manual; misma pregunta que IM-888 | keep | ask | modules/inventory/src/vulnerabilities-api.ts:169 |  | read |
| IM-316 | inventory-master/backend/module.js:2468 | `POST /api/admin/vulnerability-assignment-policies/: administración de políticas de asignación y de plazo (crear, editar con versión, clonar, vista previa, cambiar modo, archivar, aplicar) y avisos pendientes con entrega manual; misma pregunta que IM-888 | keep | ask | modules/inventory/src/vulnerabilities-api.ts:169 |  | read |
| IM-317 | inventory-master/backend/module.js:2471 | `POST /api/admin/vulnerability-assignment-policies/: administración de políticas de asignación y de plazo (crear, editar con versión, clonar, vista previa, cambiar modo, archivar, aplicar) y avisos pendientes con entrega manual; misma pregunta que IM-888 | keep | ask | modules/inventory/src/vulnerabilities-api.ts:169 |  | read |
| IM-318 | inventory-master/backend/module.js:2474 | `POST /api/admin/vulnerability-assignment-policies/apply`: administración de políticas de asignación y de plazo (crear, editar con versión, clonar, vista previa, cambiar modo, archivar, aplicar) y avisos pendientes con entrega manual; misma pregunta que IM-888 | keep | ask | modules/inventory/src/vulnerabilities-api.ts:169 |  | read |
| IM-319 | inventory-master/backend/module.js:2477 | `POST /api/admin/vulnerability-sla-policies`: administración de políticas de asignación y de plazo (crear, editar con versión, clonar, vista previa, cambiar modo, archivar, aplicar) y avisos pendientes con entrega manual; misma pregunta que IM-888 | keep | ask | modules/inventory/src/vulnerabilities-api.ts:169 |  | read |
| IM-320 | inventory-master/backend/module.js:2480 | `GET /api/admin/vulnerability-sla-policies/: administración de políticas de asignación y de plazo (crear, editar con versión, clonar, vista previa, cambiar modo, archivar, aplicar) y avisos pendientes con entrega manual; misma pregunta que IM-888 | keep | ask | modules/inventory/src/vulnerabilities-api.ts:169 |  | read |
| IM-321 | inventory-master/backend/module.js:2483 | `PATCH /api/admin/vulnerability-sla-policies/: administración de políticas de asignación y de plazo (crear, editar con versión, clonar, vista previa, cambiar modo, archivar, aplicar) y avisos pendientes con entrega manual; misma pregunta que IM-888 | keep | ask | modules/inventory/src/vulnerabilities-api.ts:169 |  | read |
| IM-322 | inventory-master/backend/module.js:2486 | `GET /api/admin/vulnerability-notification-intents`: administración de políticas de asignación y de plazo (crear, editar con versión, clonar, vista previa, cambiar modo, archivar, aplicar) y avisos pendientes con entrega manual; misma pregunta que IM-888 | keep | ask | modules/inventory/src/vulnerabilities-api.ts:169 |  | read |
| IM-323 | inventory-master/backend/module.js:2489 | `POST /api/admin/vulnerability-notification-intents/: administración de políticas de asignación y de plazo (crear, editar con versión, clonar, vista previa, cambiar modo, archivar, aplicar) y avisos pendientes con entrega manual; misma pregunta que IM-888 | keep | ask | modules/inventory/src/vulnerabilities-api.ts:169 |  | read |
| IM-324 | inventory-master/backend/module.js:2492 | `GET /api/vulnerabilities`: lista de hallazgos con filtros y detalle con acciones permitidas, historial y documentos | improve | eng | modules/inventory/src/vulnerabilities-api.ts:112 |  | implemented |
| IM-325 | inventory-master/backend/module.js:2496 | `GET /api/vulnerabilities/: lista de hallazgos con filtros y detalle con acciones permitidas, historial y documentos | improve | eng | modules/inventory/src/vulnerabilities-api.ts:112 |  | implemented |
| IM-326 | inventory-master/backend/module.js:2501 | `POST /api/vulnerabilities/: asignar, quitar la asignación e iniciar la remediación, con motivo, quién y llave de idempotencia, y auditoría | improve | eng | modules/inventory/src/vulnerabilities-api.ts:169 |  | implemented |
| IM-327 | inventory-master/backend/module.js:2511 | `POST /api/vulnerabilities/: asignar, quitar la asignación e iniciar la remediación, con motivo, quién y llave de idempotencia, y auditoría | improve | eng | modules/inventory/src/vulnerabilities-api.ts:169 |  | implemented |
| IM-328 | inventory-master/backend/module.js:2519 | `POST /api/vulnerabilities/: asignar, quitar la asignación e iniciar la remediación, con motivo, quién y llave de idempotencia, y auditoría | improve | eng | modules/inventory/src/vulnerabilities-api.ts:169 |  | implemented |
| IM-329 | inventory-master/backend/module.js:2531 | `POST /api/vulnerabilities/: aceptar o descartar sugerencias de responsable, una por una o en bloque; misma pregunta que IM-888 | keep | ask | modules/inventory/src/vulnerabilities-api.ts:169 |  | read |
| IM-330 | inventory-master/backend/module.js:2534 | `POST /api/vulnerabilities/: aceptar o descartar sugerencias de responsable, una por una o en bloque; misma pregunta que IM-888 | keep | ask | modules/inventory/src/vulnerabilities-api.ts:169 |  | read |
| IM-331 | inventory-master/backend/module.js:2537 | `POST /api/vulnerabilities/suggestions/bulk`: aceptar o descartar sugerencias de responsable, una por una o en bloque; misma pregunta que IM-888 | keep | ask | modules/inventory/src/vulnerabilities-api.ts:169 |  | read |
| IM-332 | inventory-master/backend/module.js:2540 | `POST /api/vulnerabilities/: registrar evidencia de remediación (detalles, ticket, nota de implementación) con idempotencia | improve | eng | modules/inventory/src/vulnerabilities-api.ts:169 |  | implemented |
| IM-333 | inventory-master/backend/module.js:2553 | `POST /api/vulnerabilities/: pedir aceptación de riesgo con responsable, justificación, controles compensatorios y fecha de vencimiento obligatorios | improve | eng | modules/inventory/src/vulnerabilities-api.ts:169 |  | implemented |
| IM-334 | inventory-master/backend/module.js:2567 | `POST /api/vulnerabilities/: aprobar la aceptación de riesgo exige solicitud pendiente, responsable, justificación, controles, aprobación y vencimiento; quien la pidió puede aprobarla sólo si no hay otro administrador, y se registra una advertencia; V8 nunca deja aprobar su propia solicitud. Propongo mantener V8 estricto; el riesgo es que una organización con un solo aprobador no pueda aprobar | keep | ask | modules/inventory/src/vulnerabilities-api.ts:250 |  | read |
| IM-335 | inventory-master/backend/module.js:2596 | `GET /api/vulnerability-documents/readiness`: estado de las plantillas, lista de documentos de un hallazgo y validación previa de lo que falta | improve | eng | modules/inventory/src/insights-api.ts:89 |  | implemented |
| IM-336 | inventory-master/backend/module.js:2597 | `GET /api/vulnerabilities/: estado de las plantillas, lista de documentos de un hallazgo y validación previa de lo que falta | improve | eng | modules/inventory/src/insights-api.ts:89 |  | implemented |
| IM-337 | inventory-master/backend/module.js:2601 | `POST /api/vulnerabilities/: estado de las plantillas, lista de documentos de un hallazgo y validación previa de lo que falta | improve | eng | modules/inventory/src/insights-api.ts:89 |  | implemented |
| IM-338 | inventory-master/backend/module.js:2605 | `generateVulnerabilityDocument`: genera el documento de remediación o de riesgo sólo si el hallazgo es elegible, con idempotencia, y lo descarga con nombre seguro | improve | eng | modules/inventory/src/insights-api.ts:97 |  | implemented |
| IM-339 | inventory-master/backend/module.js:2614 | `POST /api/vulnerabilities/: genera el documento de remediación o de riesgo sólo si el hallazgo es elegible, con idempotencia, y lo descarga con nombre seguro | improve | eng | modules/inventory/src/insights-api.ts:97 |  | implemented |
| IM-340 | inventory-master/backend/module.js:2615 | `POST /api/vulnerabilities/: genera el documento de remediación o de riesgo sólo si el hallazgo es elegible, con idempotencia, y lo descarga con nombre seguro | improve | eng | modules/inventory/src/insights-api.ts:97 |  | implemented |
| IM-341 | inventory-master/backend/module.js:2616 | `GET /api/vulnerabilities/: genera el documento de remediación o de riesgo sólo si el hallazgo es elegible, con idempotencia, y lo descarga con nombre seguro | improve | eng | modules/inventory/src/insights-api.ts:97 |  | implemented |
| IM-342 | inventory-master/backend/module.js:2625 | `POST /api/upload`: subir hasta 20 archivos (.csv, .xlsx, .xls, .zip, 100 MB) y detectar de qué fuente es cada uno según las fuentes que no son en vivo; V8 detecta por contenido y no lee .xls | improve | eng | modules/inventory/src/api.ts:40 |  | implemented |
| IM-343 | inventory-master/backend/module.js:2635 | `nameOf`: subir hasta 20 archivos (.csv, .xlsx, .xls, .zip, 100 MB) y detectar de qué fuente es cada uno según las fuentes que no son en vivo; V8 detecta por contenido y no lee .xls | improve | eng | modules/inventory/src/api.ts:40 |  | implemented |
| IM-344 | inventory-master/backend/module.js:2647 | `POST /api/generate`: genera el libro: exige corrida lista y cobertura vigente, archivos obligatorios, notas obligatorias completas y la política de excepciones (bloquea, o pide confirmar advertencias); crea la corrida en el historial con archivos y fuentes, guarda el ZIP original, genera en segundo plano con avance, refresca el inventario en vivo, y envía el correo si está activo; V8 genera el libro al descargarlo, bloquea si faltan notas obligatorias y no guarda la corrida | improve | eng | modules/inventory/src/insights-api.ts:63 |  | implemented |
| IM-345 | inventory-master/backend/module.js:2936 | `POST /api/required-endpoint-notes/preview`: vista previa de notas obligatorias con totales (equipos del libro, bloqueantes, excepciones aprobadas, ya resueltas) y plan previo de la política; V8 muestra el avance de notas en la pantalla de notas | improve | eng | modules/inventory/src/notes-api.ts:31 |  | implemented |
| IM-346 | inventory-master/backend/module.js:3024 | `POST /api/admin/device-trace`: diagnóstico de administrador: por qué un equipo aparece o no en el libro y en las notas obligatorias, en qué grupo cae y si hay notas guardadas de un equipo que ya no está; V8 lo muestra en el detalle del equipo con sus fuentes y notas | improve | eng | modules/inventory/src/api.ts:129 |  | implemented |
| IM-347 | inventory-master/backend/module.js:3071 | `POST /api/admin/required-notes-reconcile`: diagnóstico de administrador: por qué un equipo aparece o no en el libro y en las notas obligatorias, en qué grupo cae y si hay notas guardadas de un equipo que ya no está; V8 lo muestra en el detalle del equipo con sus fuentes y notas | improve | eng | modules/inventory/src/api.ts:129 |  | implemented |
| IM-348 | inventory-master/backend/module.js:3101 | `POST /api/admin/note-trace`: diagnóstico de administrador: por qué un equipo aparece o no en el libro y en las notas obligatorias, en qué grupo cae y si hay notas guardadas de un equipo que ya no está; V8 lo muestra en el detalle del equipo con sus fuentes y notas | improve | eng | modules/inventory/src/api.ts:129 |  | implemented |
| IM-349 | inventory-master/backend/module.js:3156 | `POST /api/endpoint-notes`: guardar notas de equipos con validación; un usuario sin permiso de aprobar no puede dejar una excepción aprobada (queda en "Needs Review") y se avisa de notas de relleno; historial de cada nota; V8 exige el permiso de aprobar y guarda las revisiones | improve | eng | modules/inventory/src/notes-api.ts:86 |  | implemented |
| IM-350 | inventory-master/backend/module.js:3169 | `GET /api/endpoint-notes/: guardar notas de equipos con validación; un usuario sin permiso de aprobar no puede dejar una excepción aprobada (queda en "Needs Review") y se avisa de notas de relleno; historial de cada nota; V8 exige el permiso de aprobar y guarda las revisiones | improve | eng | modules/inventory/src/notes-api.ts:86 |  | implemented |
| IM-351 | inventory-master/backend/module.js:3186 | `allReferencedFilesExist`: elige la última corrida cuyos archivos aún existen para refrescar el inventario en vivo; V8 refresca sobre las últimas cargas | improve | eng | modules/inventory/src/api.ts:55 |  | implemented |
| IM-352 | inventory-master/backend/module.js:3197 | `exists`: elige la última corrida cuyos archivos aún existen para refrescar el inventario en vivo; V8 refresca sobre las últimas cargas | improve | eng | modules/inventory/src/api.ts:55 |  | implemented |
| IM-353 | inventory-master/backend/module.js:3210 | `mostRecentUsableJob`: elige la última corrida cuyos archivos aún existen para refrescar el inventario en vivo; V8 refresca sobre las últimas cargas | improve | eng | modules/inventory/src/api.ts:55 |  | implemented |
| IM-354 | inventory-master/backend/module.js:3226 | `resolveLiveSources`: refresca el inventario en vivo sólo con las fuentes API: si una falla, usa la última copia y lo dice por fuente; V8 lo hará con los conectores | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-355 | inventory-master/backend/module.js:3257 | `liveSourceOptions`: refresca el inventario en vivo sólo con las fuentes API: si una falla, usa la última copia y lo dice por fuente; V8 lo hará con los conectores | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-356 | inventory-master/backend/module.js:3258 | `present`: refresca el inventario en vivo sólo con las fuentes API: si una falla, usa la última copia y lo dice por fuente; V8 lo hará con los conectores | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-357 | inventory-master/backend/module.js:3274 | `liveCacheFrom`: refresca el inventario en vivo sólo con las fuentes API: si una falla, usa la última copia y lo dice por fuente; V8 lo hará con los conectores | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-358 | inventory-master/backend/module.js:3282 | `buildLiveCacheFromSourcesOnly`: refresca el inventario en vivo sólo con las fuentes API: si una falla, usa la última copia y lo dice por fuente; V8 lo hará con los conectores | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-359 | inventory-master/backend/module.js:3291 | `GET /api/inventory/live/status`: estado y lista del inventario en vivo con filtros por fuente presente o faltante, texto, página y mensaje si todavía no hay datos | improve | eng | modules/inventory/src/api.ts:109 |  | implemented |
| IM-360 | inventory-master/backend/module.js:3310 | `GET /api/inventory/live`: estado y lista del inventario en vivo con filtros por fuente presente o faltante, texto, página y mensaje si todavía no hay datos | improve | eng | modules/inventory/src/api.ts:109 |  | implemented |
| IM-361 | inventory-master/backend/module.js:3342 | `POST /api/inventory/live/clear`: vaciar el inventario en vivo (admin); V8 reemplaza el inventario con cada carga nueva y no guarda una copia aparte | improve | eng | modules/inventory/src/api.ts:55 |  | implemented |
| IM-362 | inventory-master/backend/module.js:3349 | `GET /api/inventory/live/filters`: valores posibles de los filtros (clase, subclase, sistema, problemas, proveedor MDR); V8 arma los filtros desde los datos | improve | eng | modules/inventory/src/api.ts:109 |  | implemented |
| IM-363 | inventory-master/backend/module.js:3353 | `uniq`: valores posibles de los filtros (clase, subclase, sistema, problemas, proveedor MDR); V8 arma los filtros desde los datos | improve | eng | modules/inventory/src/api.ts:109 |  | implemented |
| IM-364 | inventory-master/backend/module.js:3364 | `GET /api/inventory/live/export.csv` | | | | | unread |
| IM-365 | inventory-master/backend/module.js:3383 | `GET /api/inventory/live/: detalle de un equipo del inventario en vivo; V8 tiene el detalle del equipo | improve | eng | modules/inventory/src/api.ts:129 |  | implemented |
| IM-366 | inventory-master/backend/module.js:3393 | `POST /api/inventory/live/refresh`: refrescar el inventario en vivo: usa los archivos del último reporte más las fuentes API, o sólo las API; falla si una fuente no responde y dice por qué; mismo tema que IM-845 (conectores) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-367 | inventory-master/backend/module.js:3464 | `GET /api/jobs/: avance y descarga de un trabajo de generación, sólo del dueño o de un administrador; V8 genera el libro al descargarlo | improve | eng | modules/inventory/src/insights-api.ts:59 |  | implemented |
| IM-368 | inventory-master/backend/module.js:3481 | `GET /api/download/: avance y descarga de un trabajo de generación, sólo del dueño o de un administrador; V8 genera el libro al descargarlo | improve | eng | modules/inventory/src/insights-api.ts:59 |  | implemented |
| IM-369 | inventory-master/backend/module.js:3493 | `GET /api/history`: historial de corridas (propias o todas si es admin), detalle, descarga del reporte y del ZIP de archivos originales; misma pregunta que IM-098 (historial de reportes) | add | ask | modules/inventory/src/api.ts:84 |  | read |
| IM-370 | inventory-master/backend/module.js:3499 | `GET /api/history/: historial de corridas (propias o todas si es admin), detalle, descarga del reporte y del ZIP de archivos originales; misma pregunta que IM-098 (historial de reportes) | add | ask | modules/inventory/src/api.ts:84 |  | read |
| IM-371 | inventory-master/backend/module.js:3506 | `GET /api/history/: historial de corridas (propias o todas si es admin), detalle, descarga del reporte y del ZIP de archivos originales; misma pregunta que IM-098 (historial de reportes) | add | ask | modules/inventory/src/api.ts:84 |  | read |
| IM-372 | inventory-master/backend/module.js:3514 | `GET /api/history/: historial de corridas (propias o todas si es admin), detalle, descarga del reporte y del ZIP de archivos originales; misma pregunta que IM-098 (historial de reportes) | add | ask | modules/inventory/src/api.ts:84 |  | read |
| IM-373 | inventory-master/backend/module.js:3522 | `POST /api/admin/history/clear`: borrar el historial pide escribir CLEAR HISTORY, rechaza si hay generación en curso y borra reportes, archivos y cargas viejas; V8 limpia por días de retención y con auditoría | improve | eng | modules/inventory/src/api.ts:84 |  | implemented |
| IM-374 | inventory-master/backend/module.js:3549 | `GET /api/admin/settings`: leer y guardar ajustes con validación por campo en una sola transacción (correo, clasificación, resumen, hojas, política de excepciones, cobertura, enrutamiento con quién y cuándo); V8 los guarda con un solo esquema validado y auditoría | improve | eng | modules/inventory/src/api.ts:156 |  | implemented |
| IM-375 | inventory-master/backend/module.js:3571 | `rejectSettings`: leer y guardar ajustes con validación por campo en una sola transacción (correo, clasificación, resumen, hojas, política de excepciones, cobertura, enrutamiento con quién y cuándo); V8 los guarda con un solo esquema validado y auditoría | improve | eng | modules/inventory/src/api.ts:156 |  | implemented |
| IM-376 | inventory-master/backend/module.js:3574 | `POST /api/admin/settings`: leer y guardar ajustes con validación por campo en una sola transacción (correo, clasificación, resumen, hojas, política de excepciones, cobertura, enrutamiento con quién y cuándo); V8 los guarda con un solo esquema validado y auditoría | improve | eng | modules/inventory/src/api.ts:156 |  | implemented |
| IM-377 | inventory-master/backend/module.js:3579 | `save`: leer y guardar ajustes con validación por campo en una sola transacción (correo, clasificación, resumen, hojas, política de excepciones, cobertura, enrutamiento con quién y cuándo); V8 los guarda con un solo esquema validado y auditoría | improve | eng | modules/inventory/src/api.ts:156 |  | implemented |
| IM-378 | inventory-master/backend/module.js:3660 | `POST /api/admin/settings/restore-vulnerability-exception-policy`: restaurar la política anterior de excepciones, volver a los valores de fábrica de clasificación, expectativas de fuentes y palabras clave, y probar cómo se clasifica un equipo con las reglas actuales; V8 sólo edita y guarda. Propongo añadir botones de restaurar valores por defecto y una prueba de clasificación | add | ask | modules/inventory/src/api.ts:156 |  | read |
| IM-379 | inventory-master/backend/module.js:3681 | `POST /api/admin/settings/reset-classification`: restaurar la política anterior de excepciones, volver a los valores de fábrica de clasificación, expectativas de fuentes y palabras clave, y probar cómo se clasifica un equipo con las reglas actuales; V8 sólo edita y guarda. Propongo añadir botones de restaurar valores por defecto y una prueba de clasificación | add | ask | modules/inventory/src/api.ts:156 |  | read |
| IM-380 | inventory-master/backend/module.js:3695 | `POST /api/admin/settings/reset-source-expectations`: restaurar la política anterior de excepciones, volver a los valores de fábrica de clasificación, expectativas de fuentes y palabras clave, y probar cómo se clasifica un equipo con las reglas actuales; V8 sólo edita y guarda. Propongo añadir botones de restaurar valores por defecto y una prueba de clasificación | add | ask | modules/inventory/src/api.ts:156 |  | read |
| IM-381 | inventory-master/backend/module.js:3705 | `POST /api/admin/settings/reset-keywords`: restaurar la política anterior de excepciones, volver a los valores de fábrica de clasificación, expectativas de fuentes y palabras clave, y probar cómo se clasifica un equipo con las reglas actuales; V8 sólo edita y guarda. Propongo añadir botones de restaurar valores por defecto y una prueba de clasificación | add | ask | modules/inventory/src/api.ts:156 |  | read |
| IM-382 | inventory-master/backend/module.js:3718 | `POST /api/admin/test-classification`: restaurar la política anterior de excepciones, volver a los valores de fábrica de clasificación, expectativas de fuentes y palabras clave, y probar cómo se clasifica un equipo con las reglas actuales; V8 sólo edita y guarda. Propongo añadir botones de restaurar valores por defecto y una prueba de clasificación | add | ask | modules/inventory/src/api.ts:156 |  | read |
| IM-383 | inventory-master/backend/module.js:3766 | `GET /api/admin/source-settings`: guardar los ajustes de todas las fuentes en una sola vez con validación; los secretos viajan aparte, nunca se devuelven y se borran si cambia el destino; V8 guarda los ajustes de cada conector y su contraseña por separado y nunca la devuelve | improve | eng | modules/inventory/src/connectors-api.ts:28 |  | implemented |
| IM-384 | inventory-master/backend/module.js:3770 | `POST /api/admin/source-settings`: guardar los ajustes de todas las fuentes en una sola vez con validación; los secretos viajan aparte, nunca se devuelven y se borran si cambia el destino; V8 guarda los ajustes de cada conector y su contraseña por separado y nunca la devuelve | improve | eng | modules/inventory/src/connectors-api.ts:28 |  | implemented |
| IM-385 | inventory-master/backend/module.js:3884 | `POST /api/admin/ad/test`: probar la conexión con AD, sincronizar y ver la última sincronización con 10 filas de muestra; V8 lee AD de solo lectura con el servicio de directorio y muestra la última carga | improve | eng | modules/inventory/src/connections.ts:6 |  | implemented |
| IM-386 | inventory-master/backend/module.js:3894 | `POST /api/admin/ad/sync`: probar la conexión con AD, sincronizar y ver la última sincronización con 10 filas de muestra; V8 lee AD de solo lectura con el servicio de directorio y muestra la última carga | improve | eng | modules/inventory/src/connections.ts:6 |  | implemented |
| IM-387 | inventory-master/backend/module.js:3904 | `GET /api/admin/ad/last-sync`: probar la conexión con AD, sincronizar y ver la última sincronización con 10 filas de muestra; V8 lee AD de solo lectura con el servicio de directorio y muestra la última carga | improve | eng | modules/inventory/src/connections.ts:6 |  | implemented |
| IM-388 | inventory-master/backend/module.js:3910 | `GET /admin/manageengine/settings`: para cada proveedor (ManageEngine, Sophos, Location Logic, Greenbone, Intune, Defender): ver y guardar ajustes, guardar o borrar su secreto o certificado, probar la conexión (con tiempo de respuesta, muestra y total), sincronizar y ver la última sincronización; una prueba correcta de Sophos limpia el fallo anterior; Greenbone además acepta llave SSH (IM-088); se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connectors-api.ts:19 |  | decided |
| IM-389 | inventory-master/backend/module.js:3914 | `POST /admin/manageengine/settings`: para cada proveedor (ManageEngine, Sophos, Location Logic, Greenbone, Intune, Defender): ver y guardar ajustes, guardar o borrar su secreto o certificado, probar la conexión (con tiempo de respuesta, muestra y total), sincronizar y ver la última sincronización; una prueba correcta de Sophos limpia el fallo anterior; Greenbone además acepta llave SSH (IM-088); se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connectors-api.ts:19 |  | decided |
| IM-390 | inventory-master/backend/module.js:3943 | `POST /admin/manageengine/token`: para cada proveedor (ManageEngine, Sophos, Location Logic, Greenbone, Intune, Defender): ver y guardar ajustes, guardar o borrar su secreto o certificado, probar la conexión (con tiempo de respuesta, muestra y total), sincronizar y ver la última sincronización; una prueba correcta de Sophos limpia el fallo anterior; Greenbone además acepta llave SSH (IM-088); se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connectors-api.ts:19 |  | decided |
| IM-391 | inventory-master/backend/module.js:3955 | `POST /admin/manageengine/ca`: para cada proveedor (ManageEngine, Sophos, Location Logic, Greenbone, Intune, Defender): ver y guardar ajustes, guardar o borrar su secreto o certificado, probar la conexión (con tiempo de respuesta, muestra y total), sincronizar y ver la última sincronización; una prueba correcta de Sophos limpia el fallo anterior; Greenbone además acepta llave SSH (IM-088); se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connectors-api.ts:19 |  | decided |
| IM-392 | inventory-master/backend/module.js:3967 | `POST /admin/manageengine/test`: para cada proveedor (ManageEngine, Sophos, Location Logic, Greenbone, Intune, Defender): ver y guardar ajustes, guardar o borrar su secreto o certificado, probar la conexión (con tiempo de respuesta, muestra y total), sincronizar y ver la última sincronización; una prueba correcta de Sophos limpia el fallo anterior; Greenbone además acepta llave SSH (IM-088); se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connectors-api.ts:19 |  | decided |
| IM-393 | inventory-master/backend/module.js:3977 | `POST /admin/manageengine/sync`: para cada proveedor (ManageEngine, Sophos, Location Logic, Greenbone, Intune, Defender): ver y guardar ajustes, guardar o borrar su secreto o certificado, probar la conexión (con tiempo de respuesta, muestra y total), sincronizar y ver la última sincronización; una prueba correcta de Sophos limpia el fallo anterior; Greenbone además acepta llave SSH (IM-088); se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connectors-api.ts:19 |  | decided |
| IM-394 | inventory-master/backend/module.js:3996 | `GET /admin/manageengine/last-sync`: para cada proveedor (ManageEngine, Sophos, Location Logic, Greenbone, Intune, Defender): ver y guardar ajustes, guardar o borrar su secreto o certificado, probar la conexión (con tiempo de respuesta, muestra y total), sincronizar y ver la última sincronización; una prueba correcta de Sophos limpia el fallo anterior; Greenbone además acepta llave SSH (IM-088); se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connectors-api.ts:19 |  | decided |
| IM-395 | inventory-master/backend/module.js:4002 | `GET /admin/sophos/settings`: para cada proveedor (ManageEngine, Sophos, Location Logic, Greenbone, Intune, Defender): ver y guardar ajustes, guardar o borrar su secreto o certificado, probar la conexión (con tiempo de respuesta, muestra y total), sincronizar y ver la última sincronización; una prueba correcta de Sophos limpia el fallo anterior; Greenbone además acepta llave SSH (IM-088); se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connectors-api.ts:19 |  | decided |
| IM-396 | inventory-master/backend/module.js:4006 | `POST /admin/sophos/settings`: para cada proveedor (ManageEngine, Sophos, Location Logic, Greenbone, Intune, Defender): ver y guardar ajustes, guardar o borrar su secreto o certificado, probar la conexión (con tiempo de respuesta, muestra y total), sincronizar y ver la última sincronización; una prueba correcta de Sophos limpia el fallo anterior; Greenbone además acepta llave SSH (IM-088); se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connectors-api.ts:19 |  | decided |
| IM-397 | inventory-master/backend/module.js:4034 | `POST /admin/sophos/secret`: para cada proveedor (ManageEngine, Sophos, Location Logic, Greenbone, Intune, Defender): ver y guardar ajustes, guardar o borrar su secreto o certificado, probar la conexión (con tiempo de respuesta, muestra y total), sincronizar y ver la última sincronización; una prueba correcta de Sophos limpia el fallo anterior; Greenbone además acepta llave SSH (IM-088); se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connectors-api.ts:19 |  | decided |
| IM-398 | inventory-master/backend/module.js:4046 | `POST /admin/sophos/test`: para cada proveedor (ManageEngine, Sophos, Location Logic, Greenbone, Intune, Defender): ver y guardar ajustes, guardar o borrar su secreto o certificado, probar la conexión (con tiempo de respuesta, muestra y total), sincronizar y ver la última sincronización; una prueba correcta de Sophos limpia el fallo anterior; Greenbone además acepta llave SSH (IM-088); se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connectors-api.ts:19 |  | decided |
| IM-399 | inventory-master/backend/module.js:4064 | `POST /admin/sophos/sync`: para cada proveedor (ManageEngine, Sophos, Location Logic, Greenbone, Intune, Defender): ver y guardar ajustes, guardar o borrar su secreto o certificado, probar la conexión (con tiempo de respuesta, muestra y total), sincronizar y ver la última sincronización; una prueba correcta de Sophos limpia el fallo anterior; Greenbone además acepta llave SSH (IM-088); se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connectors-api.ts:19 |  | decided |
| IM-400 | inventory-master/backend/module.js:4086 | `GET /admin/sophos/last-sync`: para cada proveedor (ManageEngine, Sophos, Location Logic, Greenbone, Intune, Defender): ver y guardar ajustes, guardar o borrar su secreto o certificado, probar la conexión (con tiempo de respuesta, muestra y total), sincronizar y ver la última sincronización; una prueba correcta de Sophos limpia el fallo anterior; Greenbone además acepta llave SSH (IM-088); se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connectors-api.ts:19 |  | decided |
| IM-401 | inventory-master/backend/module.js:4092 | `GET /admin/location-logic/settings`: para cada proveedor (ManageEngine, Sophos, Location Logic, Greenbone, Intune, Defender): ver y guardar ajustes, guardar o borrar su secreto o certificado, probar la conexión (con tiempo de respuesta, muestra y total), sincronizar y ver la última sincronización; una prueba correcta de Sophos limpia el fallo anterior; Greenbone además acepta llave SSH (IM-088); se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connectors-api.ts:19 |  | decided |
| IM-402 | inventory-master/backend/module.js:4096 | `POST /admin/location-logic/settings`: para cada proveedor (ManageEngine, Sophos, Location Logic, Greenbone, Intune, Defender): ver y guardar ajustes, guardar o borrar su secreto o certificado, probar la conexión (con tiempo de respuesta, muestra y total), sincronizar y ver la última sincronización; una prueba correcta de Sophos limpia el fallo anterior; Greenbone además acepta llave SSH (IM-088); se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connectors-api.ts:19 |  | decided |
| IM-403 | inventory-master/backend/module.js:4124 | `POST /admin/location-logic/key`: para cada proveedor (ManageEngine, Sophos, Location Logic, Greenbone, Intune, Defender): ver y guardar ajustes, guardar o borrar su secreto o certificado, probar la conexión (con tiempo de respuesta, muestra y total), sincronizar y ver la última sincronización; una prueba correcta de Sophos limpia el fallo anterior; Greenbone además acepta llave SSH (IM-088); se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connectors-api.ts:19 |  | decided |
| IM-404 | inventory-master/backend/module.js:4136 | `POST /admin/location-logic/test`: para cada proveedor (ManageEngine, Sophos, Location Logic, Greenbone, Intune, Defender): ver y guardar ajustes, guardar o borrar su secreto o certificado, probar la conexión (con tiempo de respuesta, muestra y total), sincronizar y ver la última sincronización; una prueba correcta de Sophos limpia el fallo anterior; Greenbone además acepta llave SSH (IM-088); se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connectors-api.ts:19 |  | decided |
| IM-405 | inventory-master/backend/module.js:4149 | `POST /admin/location-logic/sync`: para cada proveedor (ManageEngine, Sophos, Location Logic, Greenbone, Intune, Defender): ver y guardar ajustes, guardar o borrar su secreto o certificado, probar la conexión (con tiempo de respuesta, muestra y total), sincronizar y ver la última sincronización; una prueba correcta de Sophos limpia el fallo anterior; Greenbone además acepta llave SSH (IM-088); se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connectors-api.ts:19 |  | decided |
| IM-406 | inventory-master/backend/module.js:4168 | `GET /admin/location-logic/last-sync`: para cada proveedor (ManageEngine, Sophos, Location Logic, Greenbone, Intune, Defender): ver y guardar ajustes, guardar o borrar su secreto o certificado, probar la conexión (con tiempo de respuesta, muestra y total), sincronizar y ver la última sincronización; una prueba correcta de Sophos limpia el fallo anterior; Greenbone además acepta llave SSH (IM-088); se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connectors-api.ts:19 |  | decided |
| IM-407 | inventory-master/backend/module.js:4175 | `GET /admin/greenbone/settings`: para cada proveedor (ManageEngine, Sophos, Location Logic, Greenbone, Intune, Defender): ver y guardar ajustes, guardar o borrar su secreto o certificado, probar la conexión (con tiempo de respuesta, muestra y total), sincronizar y ver la última sincronización; una prueba correcta de Sophos limpia el fallo anterior; Greenbone además acepta llave SSH (IM-088); se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connectors-api.ts:19 |  | decided |
| IM-408 | inventory-master/backend/module.js:4179 | `POST /admin/greenbone/settings`: para cada proveedor (ManageEngine, Sophos, Location Logic, Greenbone, Intune, Defender): ver y guardar ajustes, guardar o borrar su secreto o certificado, probar la conexión (con tiempo de respuesta, muestra y total), sincronizar y ver la última sincronización; una prueba correcta de Sophos limpia el fallo anterior; Greenbone además acepta llave SSH (IM-088); se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connectors-api.ts:19 |  | decided |
| IM-409 | inventory-master/backend/module.js:4220 | `POST /admin/greenbone/secret`: para cada proveedor (ManageEngine, Sophos, Location Logic, Greenbone, Intune, Defender): ver y guardar ajustes, guardar o borrar su secreto o certificado, probar la conexión (con tiempo de respuesta, muestra y total), sincronizar y ver la última sincronización; una prueba correcta de Sophos limpia el fallo anterior; Greenbone además acepta llave SSH (IM-088); se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connectors-api.ts:19 |  | decided |
| IM-410 | inventory-master/backend/module.js:4232 | `POST /admin/greenbone/ca`: para cada proveedor (ManageEngine, Sophos, Location Logic, Greenbone, Intune, Defender): ver y guardar ajustes, guardar o borrar su secreto o certificado, probar la conexión (con tiempo de respuesta, muestra y total), sincronizar y ver la última sincronización; una prueba correcta de Sophos limpia el fallo anterior; Greenbone además acepta llave SSH (IM-088); se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connectors-api.ts:19 |  | decided |
| IM-411 | inventory-master/backend/module.js:4245 | `POST /admin/greenbone/ssh-secret`: para cada proveedor (ManageEngine, Sophos, Location Logic, Greenbone, Intune, Defender): ver y guardar ajustes, guardar o borrar su secreto o certificado, probar la conexión (con tiempo de respuesta, muestra y total), sincronizar y ver la última sincronización; una prueba correcta de Sophos limpia el fallo anterior; Greenbone además acepta llave SSH (IM-088); se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connectors-api.ts:19 |  | decided |
| IM-412 | inventory-master/backend/module.js:4261 | `POST /admin/greenbone/ssh-private-key`: para cada proveedor (ManageEngine, Sophos, Location Logic, Greenbone, Intune, Defender): ver y guardar ajustes, guardar o borrar su secreto o certificado, probar la conexión (con tiempo de respuesta, muestra y total), sincronizar y ver la última sincronización; una prueba correcta de Sophos limpia el fallo anterior; Greenbone además acepta llave SSH (IM-088); se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connectors-api.ts:19 |  | decided |
| IM-413 | inventory-master/backend/module.js:4275 | `POST /admin/greenbone/test`: para cada proveedor (ManageEngine, Sophos, Location Logic, Greenbone, Intune, Defender): ver y guardar ajustes, guardar o borrar su secreto o certificado, probar la conexión (con tiempo de respuesta, muestra y total), sincronizar y ver la última sincronización; una prueba correcta de Sophos limpia el fallo anterior; Greenbone además acepta llave SSH (IM-088); se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connectors-api.ts:19 |  | decided |
| IM-414 | inventory-master/backend/module.js:4294 | `POST /admin/greenbone/sync`: para cada proveedor (ManageEngine, Sophos, Location Logic, Greenbone, Intune, Defender): ver y guardar ajustes, guardar o borrar su secreto o certificado, probar la conexión (con tiempo de respuesta, muestra y total), sincronizar y ver la última sincronización; una prueba correcta de Sophos limpia el fallo anterior; Greenbone además acepta llave SSH (IM-088); se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connectors-api.ts:19 |  | decided |
| IM-415 | inventory-master/backend/module.js:4312 | `GET /admin/greenbone/last-sync`: para cada proveedor (ManageEngine, Sophos, Location Logic, Greenbone, Intune, Defender): ver y guardar ajustes, guardar o borrar su secreto o certificado, probar la conexión (con tiempo de respuesta, muestra y total), sincronizar y ver la última sincronización; una prueba correcta de Sophos limpia el fallo anterior; Greenbone además acepta llave SSH (IM-088); se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connectors-api.ts:19 |  | decided |
| IM-416 | inventory-master/backend/module.js:4318 | `GET /admin/intune/settings`: para cada proveedor (ManageEngine, Sophos, Location Logic, Greenbone, Intune, Defender): ver y guardar ajustes, guardar o borrar su secreto o certificado, probar la conexión (con tiempo de respuesta, muestra y total), sincronizar y ver la última sincronización; una prueba correcta de Sophos limpia el fallo anterior; Greenbone además acepta llave SSH (IM-088); se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connectors-api.ts:19 |  | decided |
| IM-417 | inventory-master/backend/module.js:4322 | `POST /admin/intune/test`: para cada proveedor (ManageEngine, Sophos, Location Logic, Greenbone, Intune, Defender): ver y guardar ajustes, guardar o borrar su secreto o certificado, probar la conexión (con tiempo de respuesta, muestra y total), sincronizar y ver la última sincronización; una prueba correcta de Sophos limpia el fallo anterior; Greenbone además acepta llave SSH (IM-088); se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connectors-api.ts:19 |  | decided |
| IM-418 | inventory-master/backend/module.js:4351 | `POST /admin/intune/sync`: para cada proveedor (ManageEngine, Sophos, Location Logic, Greenbone, Intune, Defender): ver y guardar ajustes, guardar o borrar su secreto o certificado, probar la conexión (con tiempo de respuesta, muestra y total), sincronizar y ver la última sincronización; una prueba correcta de Sophos limpia el fallo anterior; Greenbone además acepta llave SSH (IM-088); se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connectors-api.ts:19 |  | decided |
| IM-419 | inventory-master/backend/module.js:4372 | `GET /admin/intune/last-sync`: para cada proveedor (ManageEngine, Sophos, Location Logic, Greenbone, Intune, Defender): ver y guardar ajustes, guardar o borrar su secreto o certificado, probar la conexión (con tiempo de respuesta, muestra y total), sincronizar y ver la última sincronización; una prueba correcta de Sophos limpia el fallo anterior; Greenbone además acepta llave SSH (IM-088); se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connectors-api.ts:19 |  | decided |
| IM-420 | inventory-master/backend/module.js:4378 | `GET /admin/defender/settings`: para cada proveedor (ManageEngine, Sophos, Location Logic, Greenbone, Intune, Defender): ver y guardar ajustes, guardar o borrar su secreto o certificado, probar la conexión (con tiempo de respuesta, muestra y total), sincronizar y ver la última sincronización; una prueba correcta de Sophos limpia el fallo anterior; Greenbone además acepta llave SSH (IM-088); se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connectors-api.ts:19 |  | decided |
| IM-421 | inventory-master/backend/module.js:4382 | `GET /admin/defender/lookup`: para cada proveedor (ManageEngine, Sophos, Location Logic, Greenbone, Intune, Defender): ver y guardar ajustes, guardar o borrar su secreto o certificado, probar la conexión (con tiempo de respuesta, muestra y total), sincronizar y ver la última sincronización; una prueba correcta de Sophos limpia el fallo anterior; Greenbone además acepta llave SSH (IM-088); se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connectors-api.ts:19 |  | decided |
| IM-422 | inventory-master/backend/module.js:4392 | `POST /admin/defender/test`: para cada proveedor (ManageEngine, Sophos, Location Logic, Greenbone, Intune, Defender): ver y guardar ajustes, guardar o borrar su secreto o certificado, probar la conexión (con tiempo de respuesta, muestra y total), sincronizar y ver la última sincronización; una prueba correcta de Sophos limpia el fallo anterior; Greenbone además acepta llave SSH (IM-088); se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connectors-api.ts:19 |  | decided |
| IM-423 | inventory-master/backend/module.js:4410 | `POST /admin/defender/sync`: para cada proveedor (ManageEngine, Sophos, Location Logic, Greenbone, Intune, Defender): ver y guardar ajustes, guardar o borrar su secreto o certificado, probar la conexión (con tiempo de respuesta, muestra y total), sincronizar y ver la última sincronización; una prueba correcta de Sophos limpia el fallo anterior; Greenbone además acepta llave SSH (IM-088); se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connectors-api.ts:19 |  | decided |
| IM-424 | inventory-master/backend/module.js:4435 | `GET /admin/defender/last-sync`: para cada proveedor (ManageEngine, Sophos, Location Logic, Greenbone, Intune, Defender): ver y guardar ajustes, guardar o borrar su secreto o certificado, probar la conexión (con tiempo de respuesta, muestra y total), sincronizar y ver la última sincronización; una prueba correcta de Sophos limpia el fallo anterior; Greenbone además acepta llave SSH (IM-088); se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connectors-api.ts:19 |  | decided |
| IM-425 | inventory-master/backend/module.js:4441 | `POST /api/admin/email-preview`: vista previa del correo del reporte, correo de prueba y reenvío del último reporte con asunto y destinatarios; misma pregunta que IM-004 (correo mensual) | add | ask | packages/mailer/src/index.ts:26 |  | read |
| IM-426 | inventory-master/backend/module.js:4464 | `POST /api/admin/test-email`: vista previa del correo del reporte, correo de prueba y reenvío del último reporte con asunto y destinatarios; misma pregunta que IM-004 (correo mensual) | add | ask | packages/mailer/src/index.ts:26 |  | read |
| IM-427 | inventory-master/backend/module.js:4493 | `POST /api/admin/send-latest`: vista previa del correo del reporte, correo de prueba y reenvío del último reporte con asunto y destinatarios; misma pregunta que IM-004 (correo mensual) | add | ask | packages/mailer/src/index.ts:26 |  | read |
| IM-428 | inventory-master/backend/module.js:4532 | `createModule`: monta la pantalla del módulo con su carpeta estática y redirige a la pestaña; V8 la pantalla es parte de la aplicación | platform | eng | apps/web/src/modules.tsx:1 |  | implemented |
| IM-429 | inventory-master/backend/module.js:4536 | `GET /`: monta la pantalla del módulo con su carpeta estática y redirige a la pestaña; V8 la pantalla es parte de la aplicación | platform | eng | apps/web/src/modules.tsx:1 |  | implemented |
| IM-430 | inventory-master/backend/module.js:4541 | `GET /dashboard`: monta la pantalla del módulo con su carpeta estática y redirige a la pestaña; V8 la pantalla es parte de la aplicación | platform | eng | apps/web/src/modules.tsx:1 |  | implemented |
| IM-431 | inventory-master/backend/module.js:4549 | `attachTo`: registro, salud, arranque y parada del módulo con la limpieza horaria; V8 usa el ciclo de vida de módulos de la plataforma y la tarea diaria | platform | eng | modules/inventory/src/tasks.ts:32 |  | implemented |
| IM-432 | inventory-master/backend/module.js:4553 | `health`: registro, salud, arranque y parada del módulo con la limpieza horaria; V8 usa el ciclo de vida de módulos de la plataforma y la tarea diaria | platform | eng | modules/inventory/src/tasks.ts:32 |  | implemented |
| IM-433 | inventory-master/backend/module.js:4554 | `start`: registro, salud, arranque y parada del módulo con la limpieza horaria; V8 usa el ciclo de vida de módulos de la plataforma y la tarea diaria | platform | eng | modules/inventory/src/tasks.ts:32 |  | implemented |
| IM-434 | inventory-master/backend/module.js:4561 | `stop`: registro, salud, arranque y parada del módulo con la limpieza horaria; V8 usa el ciclo de vida de módulos de la plataforma y la tarea diaria | platform | eng | modules/inventory/src/tasks.ts:32 |  | implemented |
| IM-435 | inventory-master/backend/note-store.js:11 | `getDb`: base SQLite propia de notas; V8 guarda las notas en PostgreSQL con la organización | platform | eng | modules/inventory/src/schema.ts:119 |  | implemented |
| IM-436 | inventory-master/backend/note-store.js:56 | `closeDb`: base SQLite propia de notas; V8 guarda las notas en PostgreSQL con la organización | platform | eng | modules/inventory/src/schema.ts:119 |  | implemented |
| IM-437 | inventory-master/backend/note-store.js:63 | `setDbPathForTests`: base SQLite propia de notas; V8 guarda las notas en PostgreSQL con la organización | platform | eng | modules/inventory/src/schema.ts:119 |  | implemented |
| IM-438 | inventory-master/backend/note-store.js:72 | `loadNotes`: notas antiguas por equipo (nombre del equipo en mayúsculas) y por combinación; V8 guarda una nota por equipo y problema con revisiones | improve | eng | modules/inventory/src/notes-api.ts:19 |  | implemented |
| IM-439 | inventory-master/backend/note-store.js:86 | `saveNotes`: notas antiguas por equipo (nombre del equipo en mayúsculas) y por combinación; V8 guarda una nota por equipo y problema con revisiones | improve | eng | modules/inventory/src/notes-api.ts:19 |  | implemented |
| IM-440 | inventory-master/backend/note-store.js:110 | `rowToEndpointNote`: lee notas por problema (equipo, tipo, problema, estado, nota, quién y cuándo) | keep | eng | modules/inventory/src/notes-api.ts:19 |  | implemented |
| IM-441 | inventory-master/backend/note-store.js:125 | `loadEndpointNotes`: lee notas por problema (equipo, tipo, problema, estado, nota, quién y cuándo) | keep | eng | modules/inventory/src/notes-api.ts:19 |  | implemented |
| IM-442 | inventory-master/backend/note-store.js:134 | `saveEndpointNotes`: guarda notas por problema con límite de 5.000 caracteres y copia la versión anterior al historial cuando cambian el estado o el texto, en una sola transacción | keep | eng | modules/inventory/src/notes-api.ts:19 |  | implemented |
| IM-443 | inventory-master/backend/note-store.js:186 | `loadEndpointNoteHistory`: lee el historial de revisiones de una nota | keep | eng | modules/inventory/src/notes-api.ts:86 |  | implemented |
| IM-444 | inventory-master/backend/pipeline/classifier.js:193 | `low` | | | | | unread |
| IM-445 | inventory-master/backend/pipeline/classifier.js:196 | `matchedKeywords` | | | | | unread |
| IM-446 | inventory-master/backend/pipeline/classifier.js:209 | `classifyByType` | | | | | unread |
| IM-447 | inventory-master/backend/pipeline/classifier.js:249 | `classifyByOS` | | | | | unread |
| IM-448 | inventory-master/backend/pipeline/classifier.js:277 | `classifyByHostname` | | | | | unread |
| IM-449 | inventory-master/backend/pipeline/classifier.js:308 | `classifyDevice` | | | | | unread |
| IM-450 | inventory-master/backend/pipeline/classifier.js:333 | `deviceTypeLabel` | | | | | unread |
| IM-451 | inventory-master/backend/pipeline/classifier.js:337 | `isWindowsServerOS` | | | | | unread |
| IM-452 | inventory-master/backend/pipeline/classifier.js:342 | `isWindowsClientOS` | | | | | unread |
| IM-453 | inventory-master/backend/pipeline/classifier.js:348 | `isLinuxOS` | | | | | unread |
| IM-454 | inventory-master/backend/pipeline/classifier.js:353 | `isUnixOS` | | | | | unread |
| IM-455 | inventory-master/backend/pipeline/classifier.js:358 | `isVmwareEsxiText` | | | | | unread |
| IM-456 | inventory-master/backend/pipeline/classifier.js:363 | `isApplianceLikeText` | | | | | unread |
| IM-457 | inventory-master/backend/pipeline/classifier.js:368 | `listIncludes` | | | | | unread |
| IM-458 | inventory-master/backend/pipeline/classifier.js:376 | `baseMatrixKeyForClassification` | | | | | unread |
| IM-459 | inventory-master/backend/pipeline/classifier.js:397 | `sourceExpectedFor` | | | | | unread |
| IM-460 | inventory-master/backend/pipeline/classifier.js:402 | `intuneEligibility` | | | | | unread |
| IM-461 | inventory-master/backend/pipeline/classifier.js:416 | `sophosEligibility` | | | | | unread |
| IM-462 | inventory-master/backend/pipeline/classifier.js:425 | `manageEngineEligibility` | | | | | unread |
| IM-463 | inventory-master/backend/pipeline/classifier.js:441 | `adEligibility` | | | | | unread |
| IM-464 | inventory-master/backend/pipeline/classifier.js:463 | `locationLogicEligibility` | | | | | unread |
| IM-465 | inventory-master/backend/pipeline/classifier.js:472 | `normalizeStringList` | | | | | unread |
| IM-466 | inventory-master/backend/pipeline/classifier.js:481 | `normalizeBoolean` | | | | | unread |
| IM-467 | inventory-master/backend/pipeline/classifier.js:490 | `own` | | | | | unread |
| IM-468 | inventory-master/backend/pipeline/classifier.js:494 | `normalizeSummaryEligibility` | | | | | unread |
| IM-469 | inventory-master/backend/pipeline/classifier.js:564 | `buildSourceExpectationsFromLegacy` | | | | | unread |
| IM-470 | inventory-master/backend/pipeline/classifier.js:625 | `normalizeSourceExpectations` | | | | | unread |
| IM-471 | inventory-master/backend/pipeline/classifier.js:650 | `normalizeClassificationRules` | | | | | unread |
| IM-472 | inventory-master/backend/pipeline/classifier.js:671 | `validateClassificationRules` | | | | | unread |
| IM-473 | inventory-master/backend/pipeline/consolidator.js:26 | `mdrProviderLabel` | | | | | unread |
| IM-474 | inventory-master/backend/pipeline/consolidator.js:35 | `extractField` | | | | | unread |
| IM-475 | inventory-master/backend/pipeline/consolidator.js:45 | `normalizeAD` | | | | | unread |
| IM-476 | inventory-master/backend/pipeline/consolidator.js:59 | `normalizeLL` | | | | | unread |
| IM-477 | inventory-master/backend/pipeline/consolidator.js:76 | `normalizeSophos` | | | | | unread |
| IM-478 | inventory-master/backend/pipeline/consolidator.js:91 | `normalizeME` | | | | | unread |
| IM-479 | inventory-master/backend/pipeline/consolidator.js:106 | `normalizeIntune` | | | | | unread |
| IM-480 | inventory-master/backend/pipeline/consolidator.js:122 | `normalizeDefender` | | | | | unread |
| IM-481 | inventory-master/backend/pipeline/consolidator.js:139 | `activityTime` | | | | | unread |
| IM-482 | inventory-master/backend/pipeline/consolidator.js:142 | `supersedes` | | | | | unread |
| IM-483 | inventory-master/backend/pipeline/consolidator.js:147 | `domainOf` | | | | | unread |
| IM-484 | inventory-master/backend/pipeline/consolidator.js:160 | `isNetworkEligibleLL` | | | | | unread |
| IM-485 | inventory-master/backend/pipeline/consolidator.js:165 | `buildNetworkSheet` | | | | | unread |
| IM-486 | inventory-master/backend/pipeline/consolidator.js:199 | `recommendedNote` | | | | | unread |
| IM-487 | inventory-master/backend/pipeline/consolidator.js:225 | `consolidate` | | | | | unread |
| IM-488 | inventory-master/backend/pipeline/consolidator.js:238 | `progress` | | | | | unread |
| IM-489 | inventory-master/backend/pipeline/consolidator.js:246 | `named` | | | | | unread |
| IM-490 | inventory-master/backend/pipeline/consolidator.js:252 | `countRepeat` | | | | | unread |
| IM-491 | inventory-master/backend/pipeline/consolidator.js:260 | `upsert` | | | | | unread |
| IM-492 | inventory-master/backend/pipeline/consolidator.js:421 | `worker` | | | | | unread |
| IM-493 | inventory-master/backend/pipeline/consolidator.js:448 | `bestDisplayName` | | | | | unread |
| IM-494 | inventory-master/backend/pipeline/consolidator.js:460 | `bestOS` | | | | | unread |
| IM-495 | inventory-master/backend/pipeline/excel-exporter.js:12 | `blankSafe` | | | | | unread |
| IM-496 | inventory-master/backend/pipeline/excel-exporter.js:44 | `applyFont` | | | | | unread |
| IM-497 | inventory-master/backend/pipeline/excel-exporter.js:48 | `applyFill` | | | | | unread |
| IM-498 | inventory-master/backend/pipeline/excel-exporter.js:52 | `applyBorder` | | | | | unread |
| IM-499 | inventory-master/backend/pipeline/excel-exporter.js:57 | `autoWidth` | | | | | unread |
| IM-500 | inventory-master/backend/pipeline/excel-exporter.js:120 | `safeSheetName` | | | | | unread |
| IM-501 | inventory-master/backend/pipeline/excel-exporter.js:129 | `displayHeader` | | | | | unread |
| IM-502 | inventory-master/backend/pipeline/excel-exporter.js:133 | `writeMasterSheet` | | | | | unread |
| IM-503 | inventory-master/backend/pipeline/excel-exporter.js:188 | `writeNetworkSheet` | | | | | unread |
| IM-504 | inventory-master/backend/pipeline/excel-exporter.js:219 | `writeDebugSheet` | | | | | unread |
| IM-505 | inventory-master/backend/pipeline/excel-exporter.js:241 | `writeSummarySheet` | | | | | unread |
| IM-506 | inventory-master/backend/pipeline/excel-exporter.js:315 | `writeActionSheet` | | | | | unread |
| IM-507 | inventory-master/backend/pipeline/excel-exporter.js:357 | `writeMetricsRow` | | | | | unread |
| IM-508 | inventory-master/backend/pipeline/excel-exporter.js:370 | `writeCoverageTableRows` | | | | | unread |
| IM-509 | inventory-master/backend/pipeline/excel-exporter.js:402 | `writeVulnerabilityCoverageSheet` | | | | | unread |
| IM-510 | inventory-master/backend/pipeline/excel-exporter.js:455 | `writeVulnerabilityExceptionsSheet` | | | | | unread |
| IM-511 | inventory-master/backend/pipeline/excel-exporter.js:496 | `unlinkOmittedSheets` | | | | | unread |
| IM-512 | inventory-master/backend/pipeline/excel-exporter.js:503 | `exportExcel` | | | | | unread |
| IM-513 | inventory-master/backend/pipeline/excel-exporter.js:547 | `metadataValue` | | | | | unread |
| IM-514 | inventory-master/backend/pipeline/hostname-parser.js:10 | `parseHostname` | | | | | unread |
| IM-515 | inventory-master/backend/pipeline/hostname-parser.js:26 | `sameStructuralClass` | | | | | unread |
| IM-516 | inventory-master/backend/pipeline/hostname-parser.js:37 | `sameNumbers` | | | | | unread |
| IM-517 | inventory-master/backend/pipeline/hostname-parser.js:38 | `numbers` | | | | | unread |
| IM-518 | inventory-master/backend/pipeline/hostname-parser.js:46 | `scoreHostnameCandidates` | | | | | unread |
| IM-519 | inventory-master/backend/pipeline/ip-validator.js:24 | `parseDate` | | | | | unread |
| IM-520 | inventory-master/backend/pipeline/ip-validator.js:45 | `decideIP` | | | | | unread |
| IM-521 | inventory-master/backend/pipeline/ip-validator.js:97 | `resolveIPv4` | | | | | unread |
| IM-522 | inventory-master/backend/pipeline/ip-validator.js:121 | `applyVAFindingStatus` | | | | | unread |
| IM-523 | inventory-master/backend/pipeline/normalizers.js:4 | `normalizeHostname` | | | | | unread |
| IM-524 | inventory-master/backend/pipeline/normalizers.js:21 | `isValidIPv4` | | | | | unread |
| IM-525 | inventory-master/backend/pipeline/normalizers.js:30 | `extractIPs` | | | | | unread |
| IM-526 | inventory-master/backend/pipeline/normalizers.js:46 | `pickFirstValidIP` | | | | | unread |
| IM-527 | inventory-master/backend/pipeline/normalizers.js:54 | `normalizeOS` | | | | | unread |
| IM-528 | inventory-master/backend/pipeline/normalizers.js:61 | `bucketOS` | | | | | unread |
| IM-529 | inventory-master/backend/pipeline/normalizers.js:81 | `osSpecificityScore` | | | | | unread |
| IM-530 | inventory-master/backend/pipeline/normalizers.js:93 | `cleanCell` | | | | | unread |
| IM-531 | inventory-master/backend/pipeline/pipeline.js:27 | `projectionIdentity` | | | | | unread |
| IM-532 | inventory-master/backend/pipeline/pipeline.js:29 | `addUniqueProjection` | | | | | unread |
| IM-533 | inventory-master/backend/pipeline/pipeline.js:37 | `buildCoverageProjectionCollection` | | | | | unread |
| IM-534 | inventory-master/backend/pipeline/pipeline.js:52 | `projectedCoverageForInventoryRow` | | | | | unread |
| IM-535 | inventory-master/backend/pipeline/pipeline.js:68 | `applyProjectedCoverageToInventoryRow` | | | | | unread |
| IM-536 | inventory-master/backend/pipeline/pipeline.js:86 | `withCoverageNoteItems` | | | | | unread |
| IM-537 | inventory-master/backend/pipeline/pipeline.js:101 | `endpointNoteBuildOpts` | | | | | unread |
| IM-538 | inventory-master/backend/pipeline/pipeline.js:147 | `sourceWarnings` | | | | | unread |
| IM-539 | inventory-master/backend/pipeline/pipeline.js:159 | `parseVulnerabilityReports` | | | | | unread |
| IM-540 | inventory-master/backend/pipeline/pipeline.js:180 | `collectKnownAssetIPs` | | | | | unread |
| IM-541 | inventory-master/backend/pipeline/pipeline.js:196 | `applyOutputOptions` | | | | | unread |
| IM-542 | inventory-master/backend/pipeline/pipeline.js:217 | `computeMissingSystems` | | | | | unread |
| IM-543 | inventory-master/backend/pipeline/pipeline.js:244 | `probableGeneratedOutput` | | | | | unread |
| IM-544 | inventory-master/backend/pipeline/pipeline.js:261 | `rankSophosDetection` | | | | | unread |
| IM-545 | inventory-master/backend/pipeline/pipeline.js:270 | `compareRank` | | | | | unread |
| IM-546 | inventory-master/backend/pipeline/pipeline.js:276 | `buildAutoMapping` | | | | | unread |
| IM-547 | inventory-master/backend/pipeline/pipeline.js:379 | `buildInventoryData` | | | | | unread |
| IM-548 | inventory-master/backend/pipeline/pipeline.js:618 | `previewEndpointNotes` | | | | | unread |
| IM-549 | inventory-master/backend/pipeline/pipeline.js:631 | `noteKeyDevice` | | | | | unread |
| IM-550 | inventory-master/backend/pipeline/pipeline.js:635 | `explainNotBlocking` | | | | | unread |
| IM-551 | inventory-master/backend/pipeline/pipeline.js:644 | `reconcileRequiredNotes` | | | | | unread |
| IM-552 | inventory-master/backend/pipeline/pipeline.js:747 | `traceDevice` | | | | | unread |
| IM-553 | inventory-master/backend/pipeline/pipeline.js:835 | `runPipeline` | | | | | unread |
| IM-554 | inventory-master/backend/pipeline/pipeline.js:909 | `detectSources` | | | | | unread |
| IM-555 | inventory-master/backend/pipeline/readers.js:13 | `decodeText` | | | | | unread |
| IM-556 | inventory-master/backend/pipeline/readers.js:24 | `headerDelimiter` | | | | | unread |
| IM-557 | inventory-master/backend/pipeline/readers.js:26 | `count` | | | | | unread |
| IM-558 | inventory-master/backend/pipeline/readers.js:30 | `parseCsv` | | | | | unread |
| IM-559 | inventory-master/backend/pipeline/readers.js:45 | `readCsv` | | | | | unread |
| IM-560 | inventory-master/backend/pipeline/readers.js:51 | `assertWorkbookSize` | | | | | unread |
| IM-561 | inventory-master/backend/pipeline/readers.js:61 | `readXlsx` | | | | | unread |
| IM-562 | inventory-master/backend/pipeline/readers.js:81 | `cellObjectText` | | | | | unread |
| IM-563 | inventory-master/backend/pipeline/readers.js:93 | `worksheetToRows` | | | | | unread |
| IM-564 | inventory-master/backend/pipeline/readers.js:121 | `readIntune` | | | | | unread |
| IM-565 | inventory-master/backend/pipeline/readers.js:149 | `readFile` | | | | | unread |
| IM-566 | inventory-master/backend/pipeline/readers.js:163 | `findIPColumn` | | | | | unread |
| IM-567 | inventory-master/backend/pipeline/readers.js:180 | `readVulnerabilityReport` | | | | | unread |
| IM-568 | inventory-master/backend/pipeline/sequence-matcher.js:7 | `findLongestMatch` | | | | | unread |
| IM-569 | inventory-master/backend/pipeline/sequence-matcher.js:28 | `countMatchingChars` | | | | | unread |
| IM-570 | inventory-master/backend/pipeline/sequence-matcher.js:41 | `ratio` | | | | | unread |
| IM-571 | inventory-master/backend/pipeline/source-detector.js:18 | `normCol` | | | | | unread |
| IM-572 | inventory-master/backend/pipeline/source-detector.js:22 | `columnMatchScore` | | | | | unread |
| IM-573 | inventory-master/backend/pipeline/source-detector.js:41 | `filenameScore` | | | | | unread |
| IM-574 | inventory-master/backend/pipeline/source-detector.js:46 | `locationLogicVariant` | | | | | unread |
| IM-575 | inventory-master/backend/pipeline/source-detector.js:70 | `detectSource` | | | | | unread |
| IM-576 | inventory-master/backend/pipeline/source-registry.js:120 | `isNetworkDevice` | | | | | unread |
| IM-577 | inventory-master/backend/pipeline/source-registry.js:125 | `isComputeDevice` | | | | | unread |
| IM-578 | inventory-master/backend/pipeline/source-registry.js:130 | `getSource` | | | | | unread |
| IM-579 | inventory-master/backend/pipeline/summary-builder.js:23 | `systemPresent` | | | | | unread |
| IM-580 | inventory-master/backend/pipeline/summary-builder.js:28 | `countSystems` | | | | | unread |
| IM-581 | inventory-master/backend/pipeline/summary-builder.js:32 | `pct` | | | | | unread |
| IM-582 | inventory-master/backend/pipeline/summary-builder.js:37 | `severityForCoverage` | | | | | unread |
| IM-583 | inventory-master/backend/pipeline/summary-builder.js:43 | `severityForThreshold` | | | | | unread |
| IM-584 | inventory-master/backend/pipeline/summary-builder.js:64 | `severityForOpenAndActionable` | | | | | unread |
| IM-585 | inventory-master/backend/pipeline/summary-builder.js:80 | `actionableRatio` | | | | | unread |
| IM-586 | inventory-master/backend/pipeline/summary-builder.js:85 | `groupBy` | | | | | unread |
| IM-587 | inventory-master/backend/pipeline/summary-builder.js:94 | `isYes` | | | | | unread |
| IM-588 | inventory-master/backend/pipeline/summary-builder.js:98 | `debugFor` | | | | | unread |
| IM-589 | inventory-master/backend/pipeline/summary-builder.js:102 | `deviceType` | | | | | unread |
| IM-590 | inventory-master/backend/pipeline/summary-builder.js:106 | `displayDeviceType` | | | | | unread |
| IM-591 | inventory-master/backend/pipeline/summary-builder.js:129 | `presentSystems` | | | | | unread |
| IM-592 | inventory-master/backend/pipeline/summary-builder.js:133 | `expectedSystems` | | | | | unread |
| IM-593 | inventory-master/backend/pipeline/summary-builder.js:144 | `expectedMissing` | | | | | unread |
| IM-594 | inventory-master/backend/pipeline/summary-builder.js:148 | `missingSystemsReason` | | | | | unread |
| IM-595 | inventory-master/backend/pipeline/summary-builder.js:155 | `actionLink` | | | | | unread |
| IM-596 | inventory-master/backend/pipeline/summary-builder.js:235 | `applySummaryDisplayPolicy` | | | | | unread |
| IM-597 | inventory-master/backend/pipeline/summary-builder.js:259 | `makeSheet` | | | | | unread |
| IM-598 | inventory-master/backend/pipeline/summary-builder.js:267 | `rowFromObject` | | | | | unread |
| IM-599 | inventory-master/backend/pipeline/summary-builder.js:274 | `yn` | | | | | unread |
| IM-600 | inventory-master/backend/pipeline/summary-builder.js:284 | `vaFindingStats` | | | | | unread |
| IM-601 | inventory-master/backend/pipeline/summary-builder.js:296 | `buildEndpointPairs` | | | | | unread |
| IM-602 | inventory-master/backend/pipeline/summary-builder.js:300 | `buildActionSheets` | | | | | unread |
| IM-603 | inventory-master/backend/pipeline/summary-builder.js:310 | `rowForItem` | | | | | unread |
| IM-604 | inventory-master/backend/pipeline/summary-builder.js:322 | `openItemsFor` | | | | | unread |
| IM-605 | inventory-master/backend/pipeline/summary-builder.js:326 | `sheetForIssue` | | | | | unread |
| IM-606 | inventory-master/backend/pipeline/summary-builder.js:362 | `sheetRowCount` | | | | | unread |
| IM-607 | inventory-master/backend/pipeline/summary-builder.js:366 | `countEndpointItems` | | | | | unread |
| IM-608 | inventory-master/backend/pipeline/summary-builder.js:374 | `buildSummary` | | | | | unread |
| IM-609 | inventory-master/backend/pipeline/summary-builder.js:480 | `actionableFor` | | | | | unread |
| IM-610 | inventory-master/backend/pipeline/summary-builder.js:687 | `sheetForTopIssue` | | | | | unread |
| IM-611 | inventory-master/backend/pipeline/vulnerability-coverage-sheets.js:35 | `rowFromObject` | | | | | unread |
| IM-612 | inventory-master/backend/pipeline/vulnerability-coverage-sheets.js:42 | `taskName` | | | | | unread |
| IM-613 | inventory-master/backend/pipeline/vulnerability-coverage-sheets.js:45 | `targetName` | | | | | unread |
| IM-614 | inventory-master/backend/pipeline/vulnerability-coverage-sheets.js:48 | `scopeLabel` | | | | | unread |
| IM-615 | inventory-master/backend/pipeline/vulnerability-coverage-sheets.js:51 | `scanGroupLabel` | | | | | unread |
| IM-616 | inventory-master/backend/pipeline/vulnerability-coverage-sheets.js:54 | `targetedText` | | | | | unread |
| IM-617 | inventory-master/backend/pipeline/vulnerability-coverage-sheets.js:59 | `targetMembershipText` | | | | | unread |
| IM-618 | inventory-master/backend/pipeline/vulnerability-coverage-sheets.js:67 | `reportDate` | | | | | unread |
| IM-619 | inventory-master/backend/pipeline/vulnerability-coverage-sheets.js:70 | `reportHostEvidenceText` | | | | | unread |
| IM-620 | inventory-master/backend/pipeline/vulnerability-coverage-sheets.js:80 | `findingCount` | | | | | unread |
| IM-621 | inventory-master/backend/pipeline/vulnerability-coverage-sheets.js:85 | `severityCount` | | | | | unread |
| IM-622 | inventory-master/backend/pipeline/vulnerability-coverage-sheets.js:88 | `reportHostMatchMethod` | | | | | unread |
| IM-623 | inventory-master/backend/pipeline/vulnerability-coverage-sheets.js:91 | `workbookStatus` | | | | | unread |
| IM-624 | inventory-master/backend/pipeline/vulnerability-coverage-sheets.js:104 | `scannerHealth` | | | | | unread |
| IM-625 | inventory-master/backend/pipeline/vulnerability-coverage-sheets.js:107 | `projectCoverageAsset` | | | | | unread |
| IM-626 | inventory-master/backend/pipeline/vulnerability-coverage-sheets.js:119 | `candidateSummary` | | | | | unread |
| IM-627 | inventory-master/backend/pipeline/vulnerability-coverage-sheets.js:134 | `coverageRow` | | | | | unread |
| IM-628 | inventory-master/backend/pipeline/vulnerability-coverage-sheets.js:164 | `exceptionRow` | | | | | unread |
| IM-629 | inventory-master/backend/pipeline/vulnerability-coverage-sheets.js:189 | `scanIncompleteExceptionRow` | | | | | unread |
| IM-630 | inventory-master/backend/pipeline/vulnerability-coverage-sheets.js:219 | `buildMetricsRows` | | | | | unread |
| IM-631 | inventory-master/backend/pipeline/vulnerability-coverage-sheets.js:258 | `unavailableMetricsRows` | | | | | unread |
| IM-632 | inventory-master/backend/pipeline/vulnerability-coverage-sheets.js:288 | `buildVulnerabilityCoverageSheetData` | | | | | unread |
| IM-633 | inventory-master/backend/pipeline/vulnerability-coverage-sheets.js:317 | `buildVulnerabilityExceptionsSheetData` | | | | | unread |
| IM-634 | inventory-master/backend/pipeline/vulnerability-coverage.js:238 | `normalizeMinimumFindingQod` | | | | | unread |
| IM-635 | inventory-master/backend/pipeline/vulnerability-coverage.js:244 | `clampInteger` | | | | | unread |
| IM-636 | inventory-master/backend/pipeline/vulnerability-coverage.js:250 | `clampNumber` | | | | | unread |
| IM-637 | inventory-master/backend/pipeline/vulnerability-coverage.js:257 | `normalizeScannerHealthPolicy` | | | | | unread |
| IM-638 | inventory-master/backend/pipeline/vulnerability-coverage.js:288 | `validateScannerHealthPolicy` | | | | | unread |
| IM-639 | inventory-master/backend/pipeline/vulnerability-coverage.js:294 | `range` | | | | | unread |
| IM-640 | inventory-master/backend/pipeline/vulnerability-coverage.js:341 | `normalizeCoveragePolicy` | | | | | unread |
| IM-641 | inventory-master/backend/pipeline/vulnerability-coverage.js:353 | `validateCoveragePolicy` | | | | | unread |
| IM-642 | inventory-master/backend/pipeline/vulnerability-coverage.js:379 | `normalizeCoverageMapping` | | | | | unread |
| IM-643 | inventory-master/backend/pipeline/vulnerability-coverage.js:416 | `normalizeCoverageMappings` | | | | | unread |
| IM-644 | inventory-master/backend/pipeline/vulnerability-coverage.js:420 | `validateCoverageMappings` | | | | | unread |
| IM-645 | inventory-master/backend/pipeline/vulnerability-coverage.js:475 | `isSourceFlagCode` | | | | | unread |
| IM-646 | inventory-master/backend/pipeline/vulnerability-coverage.js:483 | `coverageSubClass` | | | | | unread |
| IM-647 | inventory-master/backend/pipeline/vulnerability-coverage.js:489 | `excludedFromCoverage` | | | | | unread |
| IM-648 | inventory-master/backend/pipeline/vulnerability-coverage.js:500 | `buildCanonicalCoverageAssets` | | | | | unread |
| IM-649 | inventory-master/backend/pipeline/vulnerability-coverage.js:532 | `buildCanonicalNetworkCoverageAssets` | | | | | unread |
| IM-650 | inventory-master/backend/pipeline/vulnerability-coverage.js:551 | `canonicalIdentityKey` | | | | | unread |
| IM-651 | inventory-master/backend/pipeline/vulnerability-coverage.js:555 | `buildCanonicalCoverageAssetPopulation` | | | | | unread |
| IM-652 | inventory-master/backend/pipeline/vulnerability-coverage.js:569 | `isInCoveragePolicy` | | | | | unread |
| IM-653 | inventory-master/backend/pipeline/vulnerability-coverage.js:577 | `resolveExpectedAssets` | | | | | unread |
| IM-654 | inventory-master/backend/pipeline/vulnerability-coverage.js:590 | `normalizeRoutingOverrides` | | | | | unread |
| IM-655 | inventory-master/backend/pipeline/vulnerability-coverage.js:598 | `validateRoutingOverrides` | | | | | unread |
| IM-656 | inventory-master/backend/pipeline/vulnerability-coverage.js:612 | `routingOverrideFor` | | | | | unread |
| IM-657 | inventory-master/backend/pipeline/vulnerability-coverage.js:616 | `resolveCoverageScope` | | | | | unread |
| IM-658 | inventory-master/backend/pipeline/vulnerability-coverage.js:629 | `matchesCanonicalTypes` | | | | | unread |
| IM-659 | inventory-master/backend/pipeline/vulnerability-coverage.js:635 | `resolveCoverageMappingRoute` | | | | | unread |
| IM-660 | inventory-master/backend/pipeline/vulnerability-coverage.js:664 | `findTaskById` | | | | | unread |
| IM-661 | inventory-master/backend/pipeline/vulnerability-coverage.js:667 | `findTargetById` | | | | | unread |
| IM-662 | inventory-master/backend/pipeline/vulnerability-coverage.js:678 | `resolveTaskTarget` | | | | | unread |
| IM-663 | inventory-master/backend/pipeline/vulnerability-coverage.js:693 | `validateScopeMapping` | | | | | unread |
| IM-664 | inventory-master/backend/pipeline/vulnerability-coverage.js:714 | `ipToInt` | | | | | unread |
| IM-665 | inventory-master/backend/pipeline/vulnerability-coverage.js:723 | `classifyHostExpression` | | | | | unread |
| IM-666 | inventory-master/backend/pipeline/vulnerability-coverage.js:749 | `ipMatchesCidr` | | | | | unread |
| IM-667 | inventory-master/backend/pipeline/vulnerability-coverage.js:755 | `ipMatchesRange` | | | | | unread |
| IM-668 | inventory-master/backend/pipeline/vulnerability-coverage.js:769 | `evaluateTargetMembership` | | | | | unread |
| IM-669 | inventory-master/backend/pipeline/vulnerability-coverage.js:774 | `matchesAnyExpr` | | | | | unread |
| IM-670 | inventory-master/backend/pipeline/vulnerability-coverage.js:817 | `resolveValidCompletedReport` | | | | | unread |
| IM-671 | inventory-master/backend/pipeline/vulnerability-coverage.js:832 | `isReportHostEvidenceComplete` | | | | | unread |
| IM-672 | inventory-master/backend/pipeline/vulnerability-coverage.js:839 | `detectReportHostCountAnomaly` | | | | | unread |
| IM-673 | inventory-master/backend/pipeline/vulnerability-coverage.js:849 | `reportHostIdentityKey` | | | | | unread |
| IM-674 | inventory-master/backend/pipeline/vulnerability-coverage.js:875 | `identityProfileForAsset` | | | | | unread |
| IM-675 | inventory-master/backend/pipeline/vulnerability-coverage.js:879 | `assetEvidence` | | | | | unread |
| IM-676 | inventory-master/backend/pipeline/vulnerability-coverage.js:892 | `findReportHostCandidate` | | | | | unread |
| IM-677 | inventory-master/backend/pipeline/vulnerability-coverage.js:894 | `recordMatch` | | | | | unread |
| IM-678 | inventory-master/backend/pipeline/vulnerability-coverage.js:972 | `parsedSeverity` | | | | | unread |
| IM-679 | inventory-master/backend/pipeline/vulnerability-coverage.js:979 | `isValidStableResultId` | | | | | unread |
| IM-680 | inventory-master/backend/pipeline/vulnerability-coverage.js:988 | `canonicalFindingClass` | | | | | unread |
| IM-681 | inventory-master/backend/pipeline/vulnerability-coverage.js:1006 | `numericQod` | | | | | unread |
| IM-682 | inventory-master/backend/pipeline/vulnerability-coverage.js:1025 | `classifyGreenboneResult` | | | | | unread |
| IM-683 | inventory-master/backend/pipeline/vulnerability-coverage.js:1057 | `severityBucket` | | | | | unread |
| IM-684 | inventory-master/backend/pipeline/vulnerability-coverage.js:1093 | `bindResultsToReportHost` | | | | | unread |
| IM-685 | inventory-master/backend/pipeline/vulnerability-coverage.js:1138 | `correlateFindingsForHost` | | | | | unread |
| IM-686 | inventory-master/backend/pipeline/vulnerability-coverage.js:1187 | `findingEvaluationFingerprint` | | | | | unread |
| IM-687 | inventory-master/backend/pipeline/vulnerability-coverage.js:1210 | `evaluateAssetCoverage` | | | | | unread |
| IM-688 | inventory-master/backend/pipeline/vulnerability-coverage.js:1314 | `finalizeReportHostDecision` | | | | | unread |
| IM-689 | inventory-master/backend/pipeline/vulnerability-coverage.js:1353 | `mergeCandidateFindings` | | | | | unread |
| IM-690 | inventory-master/backend/pipeline/vulnerability-coverage.js:1379 | `relevantCompletedReports` | | | | | unread |
| IM-691 | inventory-master/backend/pipeline/vulnerability-coverage.js:1388 | `targetDiagnostics` | | | | | unread |
| IM-692 | inventory-master/backend/pipeline/vulnerability-coverage.js:1400 | `reportProvenance` | | | | | unread |
| IM-693 | inventory-master/backend/pipeline/vulnerability-coverage.js:1404 | `evaluateAssetCoverageGlobally` | | | | | unread |
| IM-694 | inventory-master/backend/pipeline/vulnerability-coverage.js:1513 | `sharedFurtherReports` | | | | | unread |
| IM-695 | inventory-master/backend/pipeline/vulnerability-coverage.js:1538 | `computeCoverageMetrics` | | | | | unread |
| IM-696 | inventory-master/backend/pipeline/vulnerability-coverage.js:1574 | `evidenceHealthForReport` | | | | | unread |
| IM-697 | inventory-master/backend/pipeline/vulnerability-coverage.js:1588 | `median` | | | | | unread |
| IM-698 | inventory-master/backend/pipeline/vulnerability-coverage.js:1595 | `reportCompletedAt` | | | | | unread |
| IM-699 | inventory-master/backend/pipeline/vulnerability-coverage.js:1599 | `reportDurationSeconds` | | | | | unread |
| IM-700 | inventory-master/backend/pipeline/vulnerability-coverage.js:1606 | `countResultsForReport` | | | | | unread |
| IM-701 | inventory-master/backend/pipeline/vulnerability-coverage.js:1610 | `severityDistributionForReport` | | | | | unread |
| IM-702 | inventory-master/backend/pipeline/vulnerability-coverage.js:1621 | `scannerHealthPolicyForScope` | | | | | unread |
| IM-703 | inventory-master/backend/pipeline/vulnerability-coverage.js:1633 | `qualifyingScannerHealthReport` | | | | | unread |
| IM-704 | inventory-master/backend/pipeline/vulnerability-coverage.js:1643 | `reportHealthSnapshot` | | | | | unread |
| IM-705 | inventory-master/backend/pipeline/vulnerability-coverage.js:1659 | `carryReportHistory` | | | | | unread |
| IM-706 | inventory-master/backend/pipeline/vulnerability-coverage.js:1679 | `scannerHealthRecommendedAction` | | | | | unread |
| IM-707 | inventory-master/backend/pipeline/vulnerability-coverage.js:1695 | `scannerHealthFingerprint` | | | | | unread |
| IM-708 | inventory-master/backend/pipeline/vulnerability-coverage.js:1699 | `evaluateScannerHealthForScope` | | | | | unread |
| IM-709 | inventory-master/backend/pipeline/vulnerability-coverage.js:1849 | `evaluateScannerHealth` | | | | | unread |
| IM-710 | inventory-master/backend/pipeline/vulnerability-coverage.js:1866 | `applyScannerHealthToCoverage` | | | | | unread |
| IM-711 | inventory-master/backend/pipeline/vulnerability-coverage.js:1889 | `attachScannerHealthToPerScope` | | | | | unread |
| IM-712 | inventory-master/backend/pipeline/vulnerability-coverage.js:1904 | `scopeWithConfiguredAge` | | | | | unread |
| IM-713 | inventory-master/backend/pipeline/vulnerability-coverage.js:1909 | `applyEvidenceHealth` | | | | | unread |
| IM-714 | inventory-master/backend/pipeline/vulnerability-coverage.js:1918 | `computePerScopeMetrics` | | | | | unread |
| IM-715 | inventory-master/backend/pipeline/vulnerability-coverage.js:1970 | `stableConfigFingerprint` | | | | | unread |
| IM-716 | inventory-master/backend/pipeline/vulnerability-coverage.js:1981 | `expectedAssetsForScopeRoute` | | | | | unread |
| IM-717 | inventory-master/backend/pipeline/vulnerability-coverage.js:1986 | `recommendationScoreForScope` | | | | | unread |
| IM-718 | inventory-master/backend/pipeline/vulnerability-coverage.js:2022 | `recommendCoverageMappings` | | | | | unread |
| IM-719 | inventory-master/backend/pipeline/vulnerability-coverage.js:2062 | `buildCoverageReadiness` | | | | | unread |
| IM-720 | inventory-master/backend/pipeline/vulnerability-coverage.js:2131 | `describeDecisionRule` | | | | | unread |
| IM-721 | inventory-master/backend/pipeline/vulnerability-coverage.js:2257 | `evidenceReadiness` | | | | | unread |
| IM-722 | inventory-master/backend/pipeline/vulnerability-coverage.js:2264 | `evaluateCoverage` | | | | | unread |
| IM-723 | inventory-master/backend/pipeline/vulnerability-coverage.js:2271 | `evaluateOne` | | | | | unread |
| IM-724 | inventory-master/backend/report-naming.js:3 | `reportMonth`: mes y año del reporte, con respaldo a hoy si la fecha no vale | improve | eng | modules/inventory/src/report.ts:21 |  | decided |
| IM-725 | inventory-master/backend/report-naming.js:13 | `friendlyReportFilename`: nombre del libro "Monthly Inventory - Mes Año", nombre guardado con la ejecución y asunto del correo; V8 lo llama inventory-fecha.xlsx. Propongo usar el nombre mensual de V7 | improve | eng | modules/inventory/src/report.ts:21 |  | decided |
| IM-726 | inventory-master/backend/report-naming.js:18 | `storedReportFilename`: nombre del libro "Monthly Inventory - Mes Año", nombre guardado con la ejecución y asunto del correo; V8 lo llama inventory-fecha.xlsx. Propongo usar el nombre mensual de V7 | improve | eng | modules/inventory/src/report.ts:21 |  | decided |
| IM-727 | inventory-master/backend/report-naming.js:24 | `reportSubject`: nombre del libro "Monthly Inventory - Mes Año", nombre guardado con la ejecución y asunto del correo; V8 lo llama inventory-fecha.xlsx. Propongo usar el nombre mensual de V7 | improve | eng | modules/inventory/src/report.ts:21 |  | decided |
| IM-728 | inventory-master/backend/settings-validators.js:9 | `isLikelyEmail`: valida y separa direcciones de correo de la lista de destinatarios | improve | eng | modules/inventory/src/report.ts:21 |  | decided |
| IM-729 | inventory-master/backend/settings-validators.js:13 | `parseEmailList`: valida y separa direcciones de correo de la lista de destinatarios | improve | eng | modules/inventory/src/report.ts:21 |  | decided |
| IM-730 | inventory-master/backend/settings-validators.js:136 | `profileSections`: secciones y métricas del resumen según perfil (ejecutivo, auditoría, excepciones, técnico) | keep | ask | modules/inventory/src/model.ts:177 |  | read |
| IM-731 | inventory-master/backend/settings-validators.js:169 | `emailProfileSections`: secciones del cuerpo del correo según perfil, con tope de principales abiertos de 0 a 50, libro adjunto o enlace protegido; solo existen si se agrega el correo del reporte (IM-004) | improve | ask | modules/inventory/src/report.ts:21 |  | read |
| IM-732 | inventory-master/backend/settings-validators.js:188 | `normalizeEmailBodyPolicy`: secciones del cuerpo del correo según perfil, con tope de principales abiertos de 0 a 50, libro adjunto o enlace protegido; solo existen si se agrega el correo del reporte (IM-004) | improve | ask | modules/inventory/src/report.ts:21 |  | read |
| IM-733 | inventory-master/backend/settings-validators.js:219 | `validateEmailBodyPolicy`: secciones del cuerpo del correo según perfil, con tope de principales abiertos de 0 a 50, libro adjunto o enlace protegido; solo existen si se agrega el correo del reporte (IM-004) | improve | ask | modules/inventory/src/report.ts:21 |  | read |
| IM-734 | inventory-master/backend/settings-validators.js:247 | `normalizeSummaryDisplayPolicy`: normaliza y valida qué secciones y métricas muestra la hoja Resumen (perfiles ejecutivo, auditoría, excepciones, técnico y personalizado); V8 muestra un resumen fijo. Propongo mantener el resumen fijo de V8 | keep | ask | modules/inventory/src/model.ts:177 |  | read |
| IM-735 | inventory-master/backend/settings-validators.js:267 | `validateSummaryDisplayPolicy`: normaliza y valida qué secciones y métricas muestra la hoja Resumen (perfiles ejecutivo, auditoría, excepciones, técnico y personalizado); V8 muestra un resumen fijo. Propongo mantener el resumen fijo de V8 | keep | ask | modules/inventory/src/model.ts:177 |  | read |
| IM-736 | inventory-master/backend/settings-validators.js:291 | `normalizeWorkbookSheetVisibility`: hojas opcionales del libro: acciones, excepciones aprobadas, cobertura de vulnerabilidades, excepciones de vulnerabilidades y depuración; V8 solo permite apagar hojas de acciones y depuración. Propongo mantener lo de V8 | keep | ask | modules/inventory/src/model.ts:177 |  | read |
| IM-737 | inventory-master/backend/settings-validators.js:301 | `validateWorkbookSheetVisibility`: hojas opcionales del libro: acciones, excepciones aprobadas, cobertura de vulnerabilidades, excepciones de vulnerabilidades y depuración; V8 solo permite apagar hojas de acciones y depuración. Propongo mantener lo de V8 | keep | ask | modules/inventory/src/model.ts:177 |  | read |
| IM-738 | inventory-master/backend/settings-validators.js:322 | `validateEmailReportSettings`: ajustes del correo del reporte: destinatarios, copia, asunto y cuerpo con variables, envío automático; solo existen si se agrega el correo (IM-004) | improve | ask | modules/inventory/src/report.ts:21 |  | read |
| IM-739 | inventory-master/backend/settings-validators.js:346 | `renderTemplate`: ajustes del correo del reporte: destinatarios, copia, asunto y cuerpo con variables, envío automático; solo existen si se agrega el correo (IM-004) | improve | ask | modules/inventory/src/report.ts:21 |  | read |
| IM-740 | inventory-master/backend/sophos-secret.js:8 | `loadClientSecret`: guarda, comprueba y borra el secreto de cliente de Sophos; se construye con su conector | improve | eng | modules/inventory/src/connectors-api.ts:39 |  | decided |
| IM-741 | inventory-master/backend/sophos-secret.js:13 | `clientSecretConfigured`: indica si hay secreto o certificado configurado, sin mostrarlo | platform | eng | modules/inventory/src/connectors-api.ts:39 |  | implemented |
| IM-742 | inventory-master/backend/sophos-secret.js:17 | `saveClientSecret`: guarda, comprueba y borra el secreto de cliente de Sophos; se construye con su conector | improve | eng | modules/inventory/src/connectors-api.ts:39 |  | decided |
| IM-743 | inventory-master/backend/sophos-secret.js:25 | `clearClientSecret`: guarda, comprueba y borra el secreto de cliente de Sophos; se construye con su conector | improve | eng | modules/inventory/src/connectors-api.ts:39 |  | decided |
| IM-744 | inventory-master/backend/source-adapters/ad-live.js:7 | `scalar`: convierte los equipos de AD en vivo: solo habilitados, nombre normalizado, sistema operativo, última conexión y cambio | keep | eng | packages/directory/src/active-directory.ts:48 |  | implemented |
| IM-745 | inventory-master/backend/source-adapters/ad-live.js:11 | `readableAdTimestamp`: convierte los equipos de AD en vivo: solo habilitados, nombre normalizado, sistema operativo, última conexión y cambio | keep | eng | packages/directory/src/active-directory.ts:48 |  | implemented |
| IM-746 | inventory-master/backend/source-adapters/ad-live.js:24 | `isDisabled`: convierte los equipos de AD en vivo: solo habilitados, nombre normalizado, sistema operativo, última conexión y cambio | keep | eng | packages/directory/src/active-directory.ts:48 |  | implemented |
| IM-747 | inventory-master/backend/source-adapters/ad-live.js:29 | `mapComputer`: convierte los equipos de AD en vivo: solo habilitados, nombre normalizado, sistema operativo, última conexión y cambio | keep | eng | packages/directory/src/active-directory.ts:48 |  | implemented |
| IM-748 | inventory-master/backend/source-adapters/ad-live.js:56 | `mapEnabledComputers`: convierte los equipos de AD en vivo: solo habilitados, nombre normalizado, sistema operativo, última conexión y cambio | keep | eng | packages/directory/src/active-directory.ts:48 |  | implemented |
| IM-749 | inventory-master/backend/source-adapters/ad-live.js:60 | `fetchLiveAdRows`: trae las filas de AD en vivo con la hora de captura | keep | eng | packages/directory/src/active-directory.ts:48 |  | implemented |
| IM-750 | inventory-master/backend/source-adapters/ad-manual.js:5 | `readManualAd`: AD manual: exige el archivo subido; V8 lo valida al subirlo | keep | eng | modules/inventory/src/api.ts:77 |  | implemented |
| IM-751 | inventory-master/backend/source-adapters/defender-api.js:13 | `isPermissionDenied`: errores de Defender para Endpoint sin mostrar credenciales: permiso (Machine.Read.All), autenticación y detalle; se construye con el conector de Defender (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-752 | inventory-master/backend/source-adapters/defender-api.js:20 | `safeDefenderError`: errores de Defender para Endpoint sin mostrar credenciales: permiso (Machine.Read.All), autenticación y detalle; se construye con el conector de Defender (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-753 | inventory-master/backend/source-adapters/defender-api.js:30 | `defenderError`: errores de Defender para Endpoint sin mostrar credenciales: permiso (Machine.Read.All), autenticación y detalle; se construye con el conector de Defender (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-754 | inventory-master/backend/source-adapters/defender-api.js:39 | `mergeFilters`: filtros por defecto: incorporados, Windows cliente, visto en los últimos 30 días, estado Activo; y estado de incorporación normalizado; se construye con el conector de Defender (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-755 | inventory-master/backend/source-adapters/defender-api.js:63 | `normalizeOnboardingStatus`: filtros por defecto: incorporados, Windows cliente, visto en los últimos 30 días, estado Activo; y estado de incorporación normalizado; se construye con el conector de Defender (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-756 | inventory-master/backend/source-adapters/defender-api.js:80 | `normalizeDefenderOsPlatform`: plataforma del sistema operativo de Defender: Windows servidor, Windows cliente, macOS, Linux (incluye nombres de distribución como Ubuntu, Debian, Red Hat o SUSE) y otro; V8 reconoce las distribuciones al clasificar equipos y las traerá con el conector | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-757 | inventory-master/backend/source-adapters/defender-api.js:90 | `withinLastSeenWindow`: motivos de exclusión (incorporación, plataforma, visto, salud, grupo RBAC, etiquetas) y fila del equipo con riesgo y exposición; cuenta por qué se excluyó cada equipo y por plataforma, para que la sincronización lo diga; se construye con el conector de Defender (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-758 | inventory-master/backend/source-adapters/defender-api.js:98 | `machineTags`: motivos de exclusión (incorporación, plataforma, visto, salud, grupo RBAC, etiquetas) y fila del equipo con riesgo y exposición; cuenta por qué se excluyó cada equipo y por plataforma, para que la sincronización lo diga; se construye con el conector de Defender (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-759 | inventory-master/backend/source-adapters/defender-api.js:107 | `exclusionReasons`: motivos de exclusión (incorporación, plataforma, visto, salud, grupo RBAC, etiquetas) y fila del equipo con riesgo y exposición; cuenta por qué se excluyó cada equipo y por plataforma, para que la sincronización lo diga; se construye con el conector de Defender (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-760 | inventory-master/backend/source-adapters/defender-api.js:126 | `passesFilters`: motivos de exclusión (incorporación, plataforma, visto, salud, grupo RBAC, etiquetas) y fila del equipo con riesgo y exposición; cuenta por qué se excluyó cada equipo y por plataforma, para que la sincronización lo diga; se construye con el conector de Defender (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-761 | inventory-master/backend/source-adapters/defender-api.js:130 | `mapMachineToReportRow`: motivos de exclusión (incorporación, plataforma, visto, salud, grupo RBAC, etiquetas) y fila del equipo con riesgo y exposición; cuenta por qué se excluyó cada equipo y por plataforma, para que la sincronización lo diga; se construye con el conector de Defender (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-762 | inventory-master/backend/source-adapters/defender-api.js:148 | `createDefenderApiClient`: pide el token de la aplicación para el recurso de Defender, con tiempo y sin mostrar el token; se construye con el conector de Defender (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-763 | inventory-master/backend/source-adapters/defender-api.js:149 | `authStatus`: pide el token de la aplicación para el recurso de Defender, con tiempo y sin mostrar el token; se construye con el conector de Defender (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-764 | inventory-master/backend/source-adapters/defender-api.js:161 | `ensureToken`: pide el token de la aplicación para el recurso de Defender, con tiempo y sin mostrar el token; se construye con el conector de Defender (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-765 | inventory-master/backend/source-adapters/defender-api.js:168 | `requestPage`: pide el token de la aplicación para el recurso de Defender, con tiempo y sin mostrar el token; se construye con el conector de Defender (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-766 | inventory-master/backend/source-adapters/defender-api.js:197 | `initialUrl`: pide el token de la aplicación para el recurso de Defender, con tiempo y sin mostrar el token; se construye con el conector de Defender (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-767 | inventory-master/backend/source-adapters/defender-api.js:204 | `fetchMachines`: lee las máquinas por páginas, con tope, sin repetir equipos, sigue por $skip si no hay enlace y cuenta incluidas, excluidas y motivos; se construye con el conector de Defender (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-768 | inventory-master/backend/source-adapters/defender-api.js:295 | `probe`: probar la conexión y buscar un equipo por nombre mostrando si lo incluyen los filtros actuales y por qué lo excluyen; se construye con el conector de Defender (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-769 | inventory-master/backend/source-adapters/defender-api.js:316 | `lookup`: probar la conexión y buscar un equipo por nombre mostrando si lo incluyen los filtros actuales y por qué lo excluyen; se construye con el conector de Defender (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-770 | inventory-master/backend/source-adapters/greenbone-api.js:32 | `isValidGmpUuid`: valida identificadores de Greenbone (UUID) | improve | eng | modules/inventory/src/greenbone.ts:1 |  | decided |
| IM-771 | inventory-master/backend/source-adapters/greenbone-api.js:35 | `assertValidGmpUuid`: valida identificadores de Greenbone (UUID) | improve | eng | modules/inventory/src/greenbone.ts:1 |  | decided |
| IM-772 | inventory-master/backend/source-adapters/greenbone-api.js:50 | `assertAllowedGmpCommand`: lista permitida de comandos de solo lectura (authenticate, get_version, get_tasks, get_targets, get_reports, get_report_formats); rechaza cualquier otro. Se construye con el conector de Greenbone (IM-845) | improve | eng | modules/inventory/src/greenbone.ts:1 |  | decided |
| IM-773 | inventory-master/backend/source-adapters/greenbone-api.js:77 | `buildReportFilter`: filtro de informe con QoD 0, sin sobrescrituras y por páginas; V8 aplica el QoD mínimo al registrar hallazgos | keep | eng | modules/inventory/src/greenbone.ts:70 |  | implemented |
| IM-774 | inventory-master/backend/source-adapters/greenbone-api.js:95 | `toArray`: ayudas para leer el XML (listas, atributos, texto, equipos y CVE) | keep | eng | modules/inventory/src/greenbone.ts:60 |  | implemented |
| IM-775 | inventory-master/backend/source-adapters/greenbone-api.js:101 | `attr`: ayudas para leer el XML (listas, atributos, texto, equipos y CVE) | keep | eng | modules/inventory/src/greenbone.ts:60 |  | implemented |
| IM-776 | inventory-master/backend/source-adapters/greenbone-api.js:110 | `extractText`: ayudas para leer el XML (listas, atributos, texto, equipos y CVE) | keep | eng | modules/inventory/src/greenbone.ts:60 |  | implemented |
| IM-777 | inventory-master/backend/source-adapters/greenbone-api.js:122 | `splitHostExpression`: ayudas para leer el XML (listas, atributos, texto, equipos y CVE) | keep | eng | modules/inventory/src/greenbone.ts:60 |  | implemented |
| IM-778 | inventory-master/backend/source-adapters/greenbone-api.js:129 | `splitCveList`: ayudas para leer el XML (listas, atributos, texto, equipos y CVE) | keep | eng | modules/inventory/src/greenbone.ts:60 |  | implemented |
| IM-779 | inventory-master/backend/source-adapters/greenbone-api.js:135 | `normalizeTask`: tareas y objetivos de Greenbone (nombre, estado, objetivo, último informe, equipos y exclusiones, lista de puertos); V8 no lee tareas ni objetivos porque solo recibe el informe. Se construye con el conector | improve | eng | modules/inventory/src/greenbone.ts:1 |  | decided |
| IM-780 | inventory-master/backend/source-adapters/greenbone-api.js:158 | `normalizeTasksResponse`: tareas y objetivos de Greenbone (nombre, estado, objetivo, último informe, equipos y exclusiones, lista de puertos); V8 no lee tareas ni objetivos porque solo recibe el informe. Se construye con el conector | improve | eng | modules/inventory/src/greenbone.ts:1 |  | decided |
| IM-781 | inventory-master/backend/source-adapters/greenbone-api.js:162 | `normalizeTarget`: tareas y objetivos de Greenbone (nombre, estado, objetivo, último informe, equipos y exclusiones, lista de puertos); V8 no lee tareas ni objetivos porque solo recibe el informe. Se construye con el conector | improve | eng | modules/inventory/src/greenbone.ts:1 |  | decided |
| IM-782 | inventory-master/backend/source-adapters/greenbone-api.js:177 | `normalizeTargetsResponse`: tareas y objetivos de Greenbone (nombre, estado, objetivo, último informe, equipos y exclusiones, lista de puertos); V8 no lee tareas ni objetivos porque solo recibe el informe. Se construye con el conector | improve | eng | modules/inventory/src/greenbone.ts:1 |  | decided |
| IM-783 | inventory-master/backend/source-adapters/greenbone-api.js:195 | `normalizeReportMeta`: metadatos del informe, equipos del informe (IP, nombre, versiones de escáner y feed, método de nombre, conteos por severidad) y resultados (host, puerto, severidad, QoD, NVT, CVE, solución, fechas) con comprobación de completo | keep | eng | modules/inventory/src/greenbone.ts:70 |  | implemented |
| IM-784 | inventory-master/backend/source-adapters/greenbone-api.js:212 | `pageCount`: metadatos del informe, equipos del informe (IP, nombre, versiones de escáner y feed, método de nombre, conteos por severidad) y resultados (host, puerto, severidad, QoD, NVT, CVE, solución, fechas) con comprobación de completo | keep | eng | modules/inventory/src/greenbone.ts:70 |  | implemented |
| IM-785 | inventory-master/backend/source-adapters/greenbone-api.js:228 | `normalizeReportHost`: metadatos del informe, equipos del informe (IP, nombre, versiones de escáner y feed, método de nombre, conteos por severidad) y resultados (host, puerto, severidad, QoD, NVT, CVE, solución, fechas) con comprobación de completo | keep | eng | modules/inventory/src/greenbone.ts:70 |  | implemented |
| IM-786 | inventory-master/backend/source-adapters/greenbone-api.js:279 | `normalizeReportHostsResponse`: metadatos del informe, equipos del informe (IP, nombre, versiones de escáner y feed, método de nombre, conteos por severidad) y resultados (host, puerto, severidad, QoD, NVT, CVE, solución, fechas) con comprobación de completo | keep | eng | modules/inventory/src/greenbone.ts:70 |  | implemented |
| IM-787 | inventory-master/backend/source-adapters/greenbone-api.js:297 | `normalizeResult`: metadatos del informe, equipos del informe (IP, nombre, versiones de escáner y feed, método de nombre, conteos por severidad) y resultados (host, puerto, severidad, QoD, NVT, CVE, solución, fechas) con comprobación de completo | keep | eng | modules/inventory/src/greenbone.ts:70 |  | implemented |
| IM-788 | inventory-master/backend/source-adapters/greenbone-api.js:333 | `normalizeResultsResponse`: metadatos del informe, equipos del informe (IP, nombre, versiones de escáner y feed, método de nombre, conteos por severidad) y resultados (host, puerto, severidad, QoD, NVT, CVE, solución, fechas) con comprobación de completo | keep | eng | modules/inventory/src/greenbone.ts:70 |  | implemented |
| IM-789 | inventory-master/backend/source-adapters/greenbone-api.js:342 | `splitPortProtocol`: separa puerto y protocolo | keep | eng | modules/inventory/src/greenbone.ts:54 |  | implemented |
| IM-790 | inventory-master/backend/source-adapters/intune-api.js:23 | `isPermissionDenied`: errores de Microsoft Graph para Intune sin mostrar credenciales: falta de permiso o consentimiento (DeviceManagementManagedDevices.Read.All), autenticación y licencia de Intune; se construye con el conector de Intune (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-791 | inventory-master/backend/source-adapters/intune-api.js:30 | `safeGraphError`: errores de Microsoft Graph para Intune sin mostrar credenciales: falta de permiso o consentimiento (DeviceManagementManagedDevices.Read.All), autenticación y licencia de Intune; se construye con el conector de Intune (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-792 | inventory-master/backend/source-adapters/intune-api.js:43 | `graphError`: errores de Microsoft Graph para Intune sin mostrar credenciales: falta de permiso o consentimiento (DeviceManagementManagedDevices.Read.All), autenticación y licencia de Intune; se construye con el conector de Intune (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-793 | inventory-master/backend/source-adapters/intune-api.js:61 | `normalizePlatform`: plataforma del equipo (Windows, iOS, macOS, Android, Linux, otro) y fila del equipo administrado con cumplimiento, agente, propiedad, enrolamiento, última conexión, serie, fabricante, modelo y MAC; se construye con el conector de Intune (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-794 | inventory-master/backend/source-adapters/intune-api.js:71 | `mapManagedDeviceToReportRow`: plataforma del equipo (Windows, iOS, macOS, Android, Linux, otro) y fila del equipo administrado con cumplimiento, agente, propiedad, enrolamiento, última conexión, serie, fabricante, modelo y MAC; se construye con el conector de Intune (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-795 | inventory-master/backend/source-adapters/intune-api.js:96 | `createIntuneApiClient`: lee los equipos administrados por páginas de 999, con tope de 100 páginas, rechaza enlaces de página fuera de Microsoft Graph y conserva cuántas páginas y equipos llegó a leer cuando falla; filtra por plataformas; probar la conexión con la primera página; se construye con el conector de Intune (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-796 | inventory-master/backend/source-adapters/intune-api.js:97 | `authStatus`: lee los equipos administrados por páginas de 999, con tope de 100 páginas, rechaza enlaces de página fuera de Microsoft Graph y conserva cuántas páginas y equipos llegó a leer cuando falla; filtra por plataformas; probar la conexión con la primera página; se construye con el conector de Intune (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-797 | inventory-master/backend/source-adapters/intune-api.js:103 | `requestPage`: lee los equipos administrados por páginas de 999, con tope de 100 páginas, rechaza enlaces de página fuera de Microsoft Graph y conserva cuántas páginas y equipos llegó a leer cuando falla; filtra por plataformas; probar la conexión con la primera página; se construye con el conector de Intune (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-798 | inventory-master/backend/source-adapters/intune-api.js:132 | `initialUrl`: lee los equipos administrados por páginas de 999, con tope de 100 páginas, rechaza enlaces de página fuera de Microsoft Graph y conserva cuántas páginas y equipos llegó a leer cuando falla; filtra por plataformas; probar la conexión con la primera página; se construye con el conector de Intune (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-799 | inventory-master/backend/source-adapters/intune-api.js:139 | `fetchManagedDevices`: lee los equipos administrados por páginas de 999, con tope de 100 páginas, rechaza enlaces de página fuera de Microsoft Graph y conserva cuántas páginas y equipos llegó a leer cuando falla; filtra por plataformas; probar la conexión con la primera página; se construye con el conector de Intune (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-800 | inventory-master/backend/source-adapters/intune-api.js:204 | `probe`: lee los equipos administrados por páginas de 999, con tope de 100 páginas, rechaza enlaces de página fuera de Microsoft Graph y conserva cuántas páginas y equipos llegó a leer cuando falla; filtra por plataformas; probar la conexión con la primera página; se construye con el conector de Intune (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-801 | inventory-master/backend/source-adapters/location-logic-api.js:5 | `safeLocationLogicError`: Location Logic: errores sin mostrar la clave, formas de respuesta aceptadas, tiempo y red, y probar con las 10 primeras; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-802 | inventory-master/backend/source-adapters/location-logic-api.js:15 | `extractRecords`: Location Logic: errores sin mostrar la clave, formas de respuesta aceptadas, tiempo y red, y probar con las 10 primeras; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-803 | inventory-master/backend/source-adapters/location-logic-api.js:24 | `pick`: Location Logic: errores sin mostrar la clave, formas de respuesta aceptadas, tiempo y red, y probar con las 10 primeras; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-804 | inventory-master/backend/source-adapters/location-logic-api.js:38 | `mapRecordToReportRow`: convierte un registro de Location Logic a una fila del reporte (nombre, tipo, SO, IP, fabricante, modelo, dueño, etiqueta, estado, ubicación, departamento); se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-805 | inventory-master/backend/source-adapters/location-logic-api.js:55 | `createLocationLogicApiClient`: Location Logic: errores sin mostrar la clave, formas de respuesta aceptadas, tiempo y red, y probar con las 10 primeras; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-806 | inventory-master/backend/source-adapters/location-logic-api.js:56 | `fetchRecords`: Location Logic: errores sin mostrar la clave, formas de respuesta aceptadas, tiempo y red, y probar con las 10 primeras; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-807 | inventory-master/backend/source-adapters/location-logic-api.js:109 | `probe`: Location Logic: errores sin mostrar la clave, formas de respuesta aceptadas, tiempo y red, y probar con las 10 primeras; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-808 | inventory-master/backend/source-adapters/manageengine-api.js:5 | `value`: convierte y une los equipos de ManageEngine de los dos endpoints por identificador o nombre, con fecha del último escaneo; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-809 | inventory-master/backend/source-adapters/manageengine-api.js:12 | `isoTimestamp`: convierte y une los equipos de ManageEngine de los dos endpoints por identificador o nombre, con fecha del último escaneo; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-810 | inventory-master/backend/source-adapters/manageengine-api.js:20 | `rowKey`: convierte y une los equipos de ManageEngine de los dos endpoints por identificador o nombre, con fecha del último escaneo; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-811 | inventory-master/backend/source-adapters/manageengine-api.js:26 | `mergeEndpointRows`: convierte y une los equipos de ManageEngine de los dos endpoints por identificador o nombre, con fecha del último escaneo; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-812 | inventory-master/backend/source-adapters/manageengine-api.js:38 | `mapPairToReportRow`: convierte y une los equipos de ManageEngine de los dos endpoints por identificador o nombre, con fecha del último escaneo; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-813 | inventory-master/backend/source-adapters/manageengine-api.js:56 | `mapEndpointRows`: convierte y une los equipos de ManageEngine de los dos endpoints por identificador o nombre, con fecha del último escaneo; se construye con el conector (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-814 | inventory-master/backend/source-adapters/sophos-api.js:10 | `redact`: errores de Sophos sin mostrar credenciales: autenticación, permiso, límite de uso y detalle del proveedor; se construye con el conector de Sophos (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-815 | inventory-master/backend/source-adapters/sophos-api.js:14 | `safeSophosError`: errores de Sophos sin mostrar credenciales: autenticación, permiso, límite de uso y detalle del proveedor; se construye con el conector de Sophos (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-816 | inventory-master/backend/source-adapters/sophos-api.js:23 | `sophosError`: errores de Sophos sin mostrar credenciales: autenticación, permiso, límite de uso y detalle del proveedor; se construye con el conector de Sophos (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-817 | inventory-master/backend/source-adapters/sophos-api.js:30 | `boundedInteger`: errores de Sophos sin mostrar credenciales: autenticación, permiso, límite de uso y detalle del proveedor; se construye con el conector de Sophos (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-818 | inventory-master/backend/source-adapters/sophos-api.js:35 | `normalizeApiHost`: dirección de la API por región y páginas (por llave o por número); se construye con el conector de Sophos (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-819 | inventory-master/backend/source-adapters/sophos-api.js:41 | `apiHostFromRegion`: dirección de la API por región y páginas (por llave o por número); se construye con el conector de Sophos (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-820 | inventory-master/backend/source-adapters/sophos-api.js:48 | `recordArray`: dirección de la API por región y páginas (por llave o por número); se construye con el conector de Sophos (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-821 | inventory-master/backend/source-adapters/sophos-api.js:56 | `nextPage`: dirección de la API por región y páginas (por llave o por número); se construye con el conector de Sophos (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-822 | inventory-master/backend/source-adapters/sophos-api.js:68 | `pick`: lee los equipos de Sophos: nombre, SO, IP, última actividad, salud, tipo, grupo e identificador; se construye con el conector de Sophos (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-823 | inventory-master/backend/source-adapters/sophos-api.js:76 | `endpointIps`: lee los equipos de Sophos: nombre, SO, IP, última actividad, salud, tipo, grupo e identificador; se construye con el conector de Sophos (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-824 | inventory-master/backend/source-adapters/sophos-api.js:85 | `normalizeSophosEndpoint`: lee los equipos de Sophos: nombre, SO, IP, última actividad, salud, tipo, grupo e identificador; se construye con el conector de Sophos (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-825 | inventory-master/backend/source-adapters/sophos-api.js:107 | `endpointType`: lee los equipos de Sophos: nombre, SO, IP, última actividad, salud, tipo, grupo e identificador; se construye con el conector de Sophos (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-826 | inventory-master/backend/source-adapters/sophos-api.js:111 | `withinLastSeen`: filtros: incluir computadoras y servidores, visto en los últimos 7/30/60/90 días y estados de salud; resuelve el inquilino y exige dirección de sophos.com; se construye con el conector de Sophos (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-827 | inventory-master/backend/source-adapters/sophos-api.js:119 | `passesFilters`: filtros: incluir computadoras y servidores, visto en los últimos 7/30/60/90 días y estados de salud; resuelve el inquilino y exige dirección de sophos.com; se construye con el conector de Sophos (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-828 | inventory-master/backend/source-adapters/sophos-api.js:133 | `resolveTenantContext`: filtros: incluir computadoras y servidores, visto en los últimos 7/30/60/90 días y estados de salud; resuelve el inquilino y exige dirección de sophos.com; se construye con el conector de Sophos (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-829 | inventory-master/backend/source-adapters/sophos-api.js:151 | `createSophosApiClient`: pide el token con ID y secreto de cliente, consulta WhoAmI, con tiempo límite y sin mostrar el secreto; se construye con el conector de Sophos (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-830 | inventory-master/backend/source-adapters/sophos-api.js:152 | `readJson`: pide el token con ID y secreto de cliente, consulta WhoAmI, con tiempo límite y sin mostrar el secreto; se construye con el conector de Sophos (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-831 | inventory-master/backend/source-adapters/sophos-api.js:156 | `requestJson`: pide el token con ID y secreto de cliente, consulta WhoAmI, con tiempo límite y sin mostrar el secreto; se construye con el conector de Sophos (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-832 | inventory-master/backend/source-adapters/sophos-api.js:173 | `getSophosAccessToken`: pide el token con ID y secreto de cliente, consulta WhoAmI, con tiempo límite y sin mostrar el secreto; se construye con el conector de Sophos (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-833 | inventory-master/backend/source-adapters/sophos-api.js:188 | `getSophosWhoami`: pide el token con ID y secreto de cliente, consulta WhoAmI, con tiempo límite y sin mostrar el secreto; se construye con el conector de Sophos (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-834 | inventory-master/backend/source-adapters/sophos-api.js:194 | `fetchSophosEndpoints`: lee todas las páginas de equipos con tope de páginas, falla si una página repite equipos o la llave de siguiente se repite, y cuenta computadoras, servidores e importados; se construye con el conector de Sophos (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-835 | inventory-master/backend/source-adapters/sophos-api.js:207 | `incomplete`: lee todas las páginas de equipos con tope de páginas, falla si una página repite equipos o la llave de siguiente se repite, y cuenta computadoras, servidores e importados; se construye con el conector de Sophos (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-836 | inventory-master/backend/source-adapters/sophos-api.js:260 | `probe`: probar la conexión de Sophos con la primera página y 10 nombres de ejemplo; se construye con el conector de Sophos (IM-845) | improve | eng | modules/inventory/src/connections.ts:6 |  | decided |
| IM-837 | inventory-master/backend/source-settings.js:131 | `normalizePlatformList`: ayudas para limpiar y acotar los ajustes de cada fuente; V8 valida con esquemas Zod | platform | eng | modules/inventory/src/model.ts:177 |  | implemented |
| IM-838 | inventory-master/backend/source-settings.js:137 | `normalizeEnumList`: ayudas para limpiar y acotar los ajustes de cada fuente; V8 valida con esquemas Zod | platform | eng | modules/inventory/src/model.ts:177 |  | implemented |
| IM-839 | inventory-master/backend/source-settings.js:143 | `normalizeStringTagList`: ayudas para limpiar y acotar los ajustes de cada fuente; V8 valida con esquemas Zod | platform | eng | modules/inventory/src/model.ts:177 |  | implemented |
| IM-840 | inventory-master/backend/source-settings.js:149 | `normalizeCountMap`: ayudas para limpiar y acotar los ajustes de cada fuente; V8 valida con esquemas Zod | platform | eng | modules/inventory/src/model.ts:177 |  | implemented |
| IM-841 | inventory-master/backend/source-settings.js:158 | `boundedInteger`: ayudas para limpiar y acotar los ajustes de cada fuente; V8 valida con esquemas Zod | platform | eng | modules/inventory/src/model.ts:177 |  | implemented |
| IM-842 | inventory-master/backend/source-settings.js:163 | `normalizeBaseUrl`: ayudas para limpiar y acotar los ajustes de cada fuente; V8 valida con esquemas Zod | platform | eng | modules/inventory/src/model.ts:177 |  | implemented |
| IM-843 | inventory-master/backend/source-settings.js:177 | `isSafeLlFilterValue`: ayudas para limpiar y acotar los ajustes de cada fuente; V8 valida con esquemas Zod | platform | eng | modules/inventory/src/model.ts:177 |  | implemented |
| IM-844 | inventory-master/backend/source-settings.js:180 | `normalizeLlFilterList`: ayudas para limpiar y acotar los ajustes de cada fuente; V8 valida con esquemas Zod | platform | eng | modules/inventory/src/model.ts:177 |  | implemented |
| IM-845 | inventory-master/backend/source-settings.js:186 | `normalizeSourceSettings`: ajustes por fuente con conexión directa: Sophos, ManageEngine, Intune, Defender, Location Logic y Greenbone (API y SSH), además de AD en vivo, con probar conexión, estado de la última sincronización y sincronizar al generar el reporte; V8 solo lee AD en vivo y las demás fuentes se suben como archivo. Propongo construir los conectores de lectura uno por uno, cada uno apagado por defecto (las ramas de conectores pausadas #45 y #46 se retoman) | improve | ask | modules/inventory/src/connections.ts:6 |  | read |
| IM-846 | inventory-master/backend/source-settings.js:381 | `validateSourceSettings`: ajustes por fuente con conexión directa: Sophos, ManageEngine, Intune, Defender, Location Logic y Greenbone (API y SSH), además de AD en vivo, con probar conexión, estado de la última sincronización y sincronizar al generar el reporte; V8 solo lee AD en vivo y las demás fuentes se suben como archivo. Propongo construir los conectores de lectura uno por uno, cada uno apagado por defecto (las ramas de conectores pausadas #45 y #46 se retoman) | improve | ask | modules/inventory/src/connections.ts:6 |  | read |
| IM-847 | inventory-master/backend/vulnerability-analytics.js:113 | `parseDate` | | | | | unread |
| IM-848 | inventory-master/backend/vulnerability-analytics.js:117 | `iso` | | | | | unread |
| IM-849 | inventory-master/backend/vulnerability-analytics.js:118 | `round` | | | | | unread |
| IM-850 | inventory-master/backend/vulnerability-analytics.js:124 | `percent` | | | | | unread |
| IM-851 | inventory-master/backend/vulnerability-analytics.js:125 | `daysBetween` | | | | | unread |
| IM-852 | inventory-master/backend/vulnerability-analytics.js:126 | `parseJson` | | | | | unread |
| IM-853 | inventory-master/backend/vulnerability-analytics.js:128 | `tableExists` | | | | | unread |
| IM-854 | inventory-master/backend/vulnerability-analytics.js:132 | `normalizeRange` | | | | | unread |
| IM-855 | inventory-master/backend/vulnerability-analytics.js:159 | `bucketKey` | | | | | unread |
| IM-856 | inventory-master/backend/vulnerability-analytics.js:177 | `coverageSnapshotTime` | | | | | unread |
| IM-857 | inventory-master/backend/vulnerability-analytics.js:185 | `coverageSnapshotInventory` | | | | | unread |
| IM-858 | inventory-master/backend/vulnerability-analytics.js:192 | `computeCoverageSnapshotInventory` | | | | | unread |
| IM-859 | inventory-master/backend/vulnerability-analytics.js:243 | `qualifyingCoverageSnapshots` | | | | | unread |
| IM-860 | inventory-master/backend/vulnerability-analytics.js:247 | `latestPerBucket` | | | | | unread |
| IM-861 | inventory-master/backend/vulnerability-analytics.js:253 | `assetClassOf` | | | | | unread |
| IM-862 | inventory-master/backend/vulnerability-analytics.js:256 | `scopeOf` | | | | | unread |
| IM-863 | inventory-master/backend/vulnerability-analytics.js:257 | `scannerHealthOf` | | | | | unread |
| IM-864 | inventory-master/backend/vulnerability-analytics.js:259 | `computeCoverageMetrics` | | | | | unread |
| IM-865 | inventory-master/backend/vulnerability-analytics.js:265 | `bump` | | | | | unread |
| IM-866 | inventory-master/backend/vulnerability-analytics.js:290 | `alias` | | | | | unread |
| IM-867 | inventory-master/backend/vulnerability-analytics.js:301 | `coverageTrends` | | | | | unread |
| IM-868 | inventory-master/backend/vulnerability-analytics.js:347 | `whereBetween` | | | | | unread |
| IM-869 | inventory-master/backend/vulnerability-analytics.js:352 | `findingsTrends` | | | | | unread |
| IM-870 | inventory-master/backend/vulnerability-analytics.js:381 | `latestEventMap` | | | | | unread |
| IM-871 | inventory-master/backend/vulnerability-analytics.js:389 | `remediationAging` | | | | | unread |
| IM-872 | inventory-master/backend/vulnerability-analytics.js:419 | `slaMetrics` | | | | | unread |
| IM-873 | inventory-master/backend/vulnerability-analytics.js:438 | `reopenRate` | | | | | unread |
| IM-874 | inventory-master/backend/vulnerability-analytics.js:447 | `riskCalendar` | | | | | unread |
| IM-875 | inventory-master/backend/vulnerability-analytics.js:470 | `scannerAnalytics` | | | | | unread |
| IM-876 | inventory-master/backend/vulnerability-analytics.js:510 | `recurringExceptions` | | | | | unread |
| IM-877 | inventory-master/backend/vulnerability-analytics.js:538 | `activeCriticalHighByClass` | | | | | unread |
| IM-878 | inventory-master/backend/vulnerability-analytics.js:549 | `parseJsonSafe` | | | | | unread |
| IM-879 | inventory-master/backend/vulnerability-analytics.js:553 | `assetClassHealth` | | | | | unread |
| IM-880 | inventory-master/backend/vulnerability-analytics.js:571 | `insights` | | | | | unread |
| IM-881 | inventory-master/backend/vulnerability-analytics.js:596 | `executiveSummary` | | | | | unread |
| IM-882 | inventory-master/backend/vulnerability-analytics.js:643 | `buildAnalytics` | | | | | unread |
| IM-883 | inventory-master/backend/vulnerability-analytics.js:653 | `buildAnalyticsUncached` | | | | | unread |
| IM-884 | inventory-master/backend/vulnerability-analytics.js:694 | `exportCsv` | | | | | unread |
| IM-885 | inventory-master/backend/vulnerability-automation.js:10 | `allFindings`: lee hallazgos por página y selecciona los pedidos; se descarta el detalle sanitizado de V7 | keep | eng | modules/inventory/src/vulnerabilities-api.ts:112 |  | implemented |
| IM-886 | inventory-master/backend/vulnerability-automation.js:16 | `selectedFindings`: lee hallazgos por página y selecciona los pedidos; se descarta el detalle sanitizado de V7 | keep | eng | modules/inventory/src/vulnerabilities-api.ts:112 |  | implemented |
| IM-887 | inventory-master/backend/vulnerability-automation.js:21 | `sanitizedResult`: lee hallazgos por página y selecciona los pedidos; se descarta el detalle sanitizado de V7 | keep | eng | modules/inventory/src/vulnerabilities-api.ts:112 |  | implemented |
| IM-888 | inventory-master/backend/vulnerability-automation.js:25 | `previewPolicy`: automatización de vulnerabilidades por políticas: vista previa y aplicación de políticas de asignación (sugerir o asignar solo), conflictos y protegidos, aceptar o descartar sugerencias en bloque, ciclos de plazo (SLA) con pausa, vencimiento y escalamiento, avisos por correo al responsable y carga de trabajo por persona; V8 asigna a mano, calcula el plazo por severidad y no tiene políticas, sugerencias ni avisos. Propongo mantener V8 sin políticas automáticas en esta etapa, y agregar solo los avisos por correo de plazo vencido (ver pregunta de las políticas) | keep | ask | modules/inventory/src/vulnerabilities-api.ts:163 |  | read |
| IM-889 | inventory-master/backend/vulnerability-automation.js:35 | `cycleIdentity`: automatización de vulnerabilidades por políticas: vista previa y aplicación de políticas de asignación (sugerir o asignar solo), conflictos y protegidos, aceptar o descartar sugerencias en bloque, ciclos de plazo (SLA) con pausa, vencimiento y escalamiento, avisos por correo al responsable y carga de trabajo por persona; V8 asigna a mano, calcula el plazo por severidad y no tiene políticas, sugerencias ni avisos. Propongo mantener V8 sin políticas automáticas en esta etapa, y agregar solo los avisos por correo de plazo vencido (ver pregunta de las políticas) | keep | ask | modules/inventory/src/vulnerabilities-api.ts:163 |  | read |
| IM-890 | inventory-master/backend/vulnerability-automation.js:41 | `ensureSla`: automatización de vulnerabilidades por políticas: vista previa y aplicación de políticas de asignación (sugerir o asignar solo), conflictos y protegidos, aceptar o descartar sugerencias en bloque, ciclos de plazo (SLA) con pausa, vencimiento y escalamiento, avisos por correo al responsable y carga de trabajo por persona; V8 asigna a mano, calcula el plazo por severidad y no tiene políticas, sugerencias ni avisos. Propongo mantener V8 sin políticas automáticas en esta etapa, y agregar solo los avisos por correo de plazo vencido (ver pregunta de las políticas) | keep | ask | modules/inventory/src/vulnerabilities-api.ts:163 |  | read |
| IM-891 | inventory-master/backend/vulnerability-automation.js:63 | `intent`: automatización de vulnerabilidades por políticas: vista previa y aplicación de políticas de asignación (sugerir o asignar solo), conflictos y protegidos, aceptar o descartar sugerencias en bloque, ciclos de plazo (SLA) con pausa, vencimiento y escalamiento, avisos por correo al responsable y carga de trabajo por persona; V8 asigna a mano, calcula el plazo por severidad y no tiene políticas, sugerencias ni avisos. Propongo mantener V8 sin políticas automáticas en esta etapa, y agregar solo los avisos por correo de plazo vencido (ver pregunta de las políticas) | keep | ask | modules/inventory/src/vulnerabilities-api.ts:163 |  | read |
| IM-892 | inventory-master/backend/vulnerability-automation.js:69 | `trackSla`: automatización de vulnerabilidades por políticas: vista previa y aplicación de políticas de asignación (sugerir o asignar solo), conflictos y protegidos, aceptar o descartar sugerencias en bloque, ciclos de plazo (SLA) con pausa, vencimiento y escalamiento, avisos por correo al responsable y carga de trabajo por persona; V8 asigna a mano, calcula el plazo por severidad y no tiene políticas, sugerencias ni avisos. Propongo mantener V8 sin políticas automáticas en esta etapa, y agregar solo los avisos por correo de plazo vencido (ver pregunta de las políticas) | keep | ask | modules/inventory/src/vulnerabilities-api.ts:163 |  | read |
| IM-893 | inventory-master/backend/vulnerability-automation.js:76 | `refreshDeadlines`: automatización de vulnerabilidades por políticas: vista previa y aplicación de políticas de asignación (sugerir o asignar solo), conflictos y protegidos, aceptar o descartar sugerencias en bloque, ciclos de plazo (SLA) con pausa, vencimiento y escalamiento, avisos por correo al responsable y carga de trabajo por persona; V8 asigna a mano, calcula el plazo por severidad y no tiene políticas, sugerencias ni avisos. Propongo mantener V8 sin políticas automáticas en esta etapa, y agregar solo los avisos por correo de plazo vencido (ver pregunta de las políticas) | keep | ask | modules/inventory/src/vulnerabilities-api.ts:163 |  | read |
| IM-894 | inventory-master/backend/vulnerability-automation.js:88 | `applyPolicies`: automatización de vulnerabilidades por políticas: vista previa y aplicación de políticas de asignación (sugerir o asignar solo), conflictos y protegidos, aceptar o descartar sugerencias en bloque, ciclos de plazo (SLA) con pausa, vencimiento y escalamiento, avisos por correo al responsable y carga de trabajo por persona; V8 asigna a mano, calcula el plazo por severidad y no tiene políticas, sugerencias ni avisos. Propongo mantener V8 sin políticas automáticas en esta etapa, y agregar solo los avisos por correo de plazo vencido (ver pregunta de las políticas) | keep | ask | modules/inventory/src/vulnerabilities-api.ts:163 |  | read |
| IM-895 | inventory-master/backend/vulnerability-automation.js:107 | `acceptSuggestion`: automatización de vulnerabilidades por políticas: vista previa y aplicación de políticas de asignación (sugerir o asignar solo), conflictos y protegidos, aceptar o descartar sugerencias en bloque, ciclos de plazo (SLA) con pausa, vencimiento y escalamiento, avisos por correo al responsable y carga de trabajo por persona; V8 asigna a mano, calcula el plazo por severidad y no tiene políticas, sugerencias ni avisos. Propongo mantener V8 sin políticas automáticas en esta etapa, y agregar solo los avisos por correo de plazo vencido (ver pregunta de las políticas) | keep | ask | modules/inventory/src/vulnerabilities-api.ts:163 |  | read |
| IM-896 | inventory-master/backend/vulnerability-automation.js:108 | `dismissSuggestion`: automatización de vulnerabilidades por políticas: vista previa y aplicación de políticas de asignación (sugerir o asignar solo), conflictos y protegidos, aceptar o descartar sugerencias en bloque, ciclos de plazo (SLA) con pausa, vencimiento y escalamiento, avisos por correo al responsable y carga de trabajo por persona; V8 asigna a mano, calcula el plazo por severidad y no tiene políticas, sugerencias ni avisos. Propongo mantener V8 sin políticas automáticas en esta etapa, y agregar solo los avisos por correo de plazo vencido (ver pregunta de las políticas) | keep | ask | modules/inventory/src/vulnerabilities-api.ts:163 |  | read |
| IM-897 | inventory-master/backend/vulnerability-automation.js:109 | `bulkSuggestion`: automatización de vulnerabilidades por políticas: vista previa y aplicación de políticas de asignación (sugerir o asignar solo), conflictos y protegidos, aceptar o descartar sugerencias en bloque, ciclos de plazo (SLA) con pausa, vencimiento y escalamiento, avisos por correo al responsable y carga de trabajo por persona; V8 asigna a mano, calcula el plazo por severidad y no tiene políticas, sugerencias ni avisos. Propongo mantener V8 sin políticas automáticas en esta etapa, y agregar solo los avisos por correo de plazo vencido (ver pregunta de las políticas) | keep | ask | modules/inventory/src/vulnerabilities-api.ts:163 |  | read |
| IM-898 | inventory-master/backend/vulnerability-automation.js:110 | `deliverNotification`: automatización de vulnerabilidades por políticas: vista previa y aplicación de políticas de asignación (sugerir o asignar solo), conflictos y protegidos, aceptar o descartar sugerencias en bloque, ciclos de plazo (SLA) con pausa, vencimiento y escalamiento, avisos por correo al responsable y carga de trabajo por persona; V8 asigna a mano, calcula el plazo por severidad y no tiene políticas, sugerencias ni avisos. Propongo mantener V8 sin políticas automáticas en esta etapa, y agregar solo los avisos por correo de plazo vencido (ver pregunta de las políticas) | keep | ask | modules/inventory/src/vulnerabilities-api.ts:163 |  | read |
| IM-899 | inventory-master/backend/vulnerability-automation.js:112 | `workloadContext`: automatización de vulnerabilidades por políticas: vista previa y aplicación de políticas de asignación (sugerir o asignar solo), conflictos y protegidos, aceptar o descartar sugerencias en bloque, ciclos de plazo (SLA) con pausa, vencimiento y escalamiento, avisos por correo al responsable y carga de trabajo por persona; V8 asigna a mano, calcula el plazo por severidad y no tiene políticas, sugerencias ni avisos. Propongo mantener V8 sin políticas automáticas en esta etapa, y agregar solo los avisos por correo de plazo vencido (ver pregunta de las políticas) | keep | ask | modules/inventory/src/vulnerabilities-api.ts:163 |  | read |
| IM-900 | inventory-master/backend/vulnerability-coverage-notes.js:53 | `isStale` | | | | | unread |
| IM-901 | inventory-master/backend/vulnerability-coverage-notes.js:57 | `isEligibleCoverageNote` | | | | | unread |
| IM-902 | inventory-master/backend/vulnerability-coverage-notes.js:66 | `perAssetOf` | | | | | unread |
| IM-903 | inventory-master/backend/vulnerability-coverage-notes.js:75 | `coverageEvidenceText` | | | | | unread |
| IM-904 | inventory-master/backend/vulnerability-coverage-notes.js:87 | `buildCoverageDraftIssue` | | | | | unread |
| IM-905 | inventory-master/backend/vulnerability-coverage-notes.js:124 | `buildCoverageIssuesByAssetKey` | | | | | unread |
| IM-906 | inventory-master/backend/vulnerability-coverage-notes.js:141 | `nonBlockingCanonicalIssue` | | | | | unread |
| IM-907 | inventory-master/backend/vulnerability-coverage-notes.js:172 | `buildSyntheticGroup` | | | | | unread |
| IM-908 | inventory-master/backend/vulnerability-coverage-notes.js:217 | `buildNetworkCoverageNoteItems` | | | | | unread |
| IM-909 | inventory-master/backend/vulnerability-coverage-notes.js:266 | `groupScanIncompleteByScope` | | | | | unread |
| IM-910 | inventory-master/backend/vulnerability-coverage-notes.js:290 | `buildScanIncompleteScopeNotes` | | | | | unread |
| IM-911 | inventory-master/backend/vulnerability-coverage-notes.js:348 | `buildStaleScopeNotes` | | | | | unread |
| IM-912 | inventory-master/backend/vulnerability-documents.js:38 | `buildReplacements` | | | | | unread |
| IM-913 | inventory-master/backend/vulnerability-documents.js:126 | `sha256` | | | | | unread |
| IM-914 | inventory-master/backend/vulnerability-documents.js:127 | `stable` | | | | | unread |
| IM-915 | inventory-master/backend/vulnerability-documents.js:128 | `safeName` | | | | | unread |
| IM-916 | inventory-master/backend/vulnerability-documents.js:129 | `xmlEscape` | | | | | unread |
| IM-917 | inventory-master/backend/vulnerability-documents.js:130 | `regexEscape` | | | | | unread |
| IM-918 | inventory-master/backend/vulnerability-documents.js:131 | `templateDir` | | | | | unread |
| IM-919 | inventory-master/backend/vulnerability-documents.js:132 | `storageDir` | | | | | unread |
| IM-920 | inventory-master/backend/vulnerability-documents.js:133 | `templatePath` | | | | | unread |
| IM-921 | inventory-master/backend/vulnerability-documents.js:135 | `inspectTemplate` | | | | | unread |
| IM-922 | inventory-master/backend/vulnerability-documents.js:140 | `readiness` | | | | | unread |
| IM-923 | inventory-master/backend/vulnerability-documents.js:141 | `splitList` | | | | | unread |
| IM-924 | inventory-master/backend/vulnerability-documents.js:143 | `textValue` | | | | | unread |
| IM-925 | inventory-master/backend/vulnerability-documents.js:144 | `renderPart` | | | | | unread |
| IM-926 | inventory-master/backend/vulnerability-documents.js:167 | `renderTemplate` | | | | | unread |
| IM-927 | inventory-master/backend/vulnerability-documents.js:186 | `buildData` | | | | | unread |
| IM-928 | inventory-master/backend/vulnerability-documents.js:187 | `validateEligibility` | | | | | unread |
| IM-929 | inventory-master/backend/vulnerability-documents.js:188 | `validate` | | | | | unread |
| IM-930 | inventory-master/backend/vulnerability-documents.js:189 | `withLock` | | | | | unread |
| IM-931 | inventory-master/backend/vulnerability-documents.js:190 | `generate` | | | | | unread |
| IM-932 | inventory-master/backend/vulnerability-documents.js:191 | `resolveDownload` | | | | | unread |
| IM-933 | inventory-master/backend/vulnerability-exception-policy.js:61 | `clone` | | | | | unread |
| IM-934 | inventory-master/backend/vulnerability-exception-policy.js:62 | `isObject` | | | | | unread |
| IM-935 | inventory-master/backend/vulnerability-exception-policy.js:64 | `normalizeCategory` | | | | | unread |
| IM-936 | inventory-master/backend/vulnerability-exception-policy.js:79 | `normalizePolicy` | | | | | unread |
| IM-937 | inventory-master/backend/vulnerability-exception-policy.js:97 | `validatePolicy` | | | | | unread |
| IM-938 | inventory-master/backend/vulnerability-exception-policy.js:134 | `atLeastAsStrictAsUnscanned` | | | | | unread |
| IM-939 | inventory-master/backend/vulnerability-exception-policy.js:145 | `effectiveCategory` | | | | | unread |
| IM-940 | inventory-master/backend/vulnerability-exception-policy.js:162 | `categoryForAsset` | | | | | unread |
| IM-941 | inventory-master/backend/vulnerability-exception-policy.js:170 | `normalizeNoteText` | | | | | unread |
| IM-942 | inventory-master/backend/vulnerability-exception-policy.js:171 | `placeholderReason` | | | | | unread |
| IM-943 | inventory-master/backend/vulnerability-exception-policy.js:181 | `validateMeaningfulNote` | | | | | unread |
| IM-944 | inventory-master/backend/vulnerability-exception-policy.js:188 | `categoryCounts` | | | | | unread |
| IM-945 | inventory-master/backend/vulnerability-exception-policy.js:197 | `applyQuickAction` | | | | | unread |
| IM-946 | inventory-master/backend/vulnerability-exception-policy.js:208 | `capabilities` | | | | | unread |
| IM-947 | inventory-master/backend/vulnerability-exception-policy.js:232 | `materialPolicy` | | | | | unread |
| IM-948 | inventory-master/backend/vulnerability-exception-policy.js:237 | `buildGenerationPreflight` | | | | | unread |
| IM-949 | inventory-master/backend/vulnerability-lifecycle.js:12 | `normalizePort`: clave estable del hallazgo (equipo, OID, puerto y protocolo con valores por defecto) | keep | eng | modules/inventory/src/lifecycle.ts:13 |  | implemented |
| IM-950 | inventory-master/backend/vulnerability-lifecycle.js:13 | `normalizeProtocol`: clave estable del hallazgo (equipo, OID, puerto y protocolo con valores por defecto) | keep | eng | modules/inventory/src/lifecycle.ts:13 |  | implemented |
| IM-951 | inventory-master/backend/vulnerability-lifecycle.js:14 | `stableFindingKey`: clave estable del hallazgo (equipo, OID, puerto y protocolo con valores por defecto) | keep | eng | modules/inventory/src/lifecycle.ts:13 |  | implemented |
| IM-952 | inventory-master/backend/vulnerability-lifecycle.js:19 | `scannerTransition`: transición por el escáner: reaparece y se reabre, ausencia consecutiva confirma corregido, pendiente de validación, aceptación de riesgo activa y exclusión por política | keep | eng | modules/inventory/src/lifecycle.ts:24 |  | implemented |
| IM-953 | inventory-master/backend/vulnerability-lifecycle.js:35 | `userTransition`: acciones del usuario permitidas según el estado: asignar, reasignar, quitar, iniciar corrección, registrar evidencia, pedir y aceptar riesgo | keep | eng | modules/inventory/src/lifecycle.ts:48 |  | implemented |
| IM-954 | inventory-master/backend/vulnerability-operations.js:28 | `evidenceHealth` | | | | | unread |
| IM-955 | inventory-master/backend/vulnerability-operations.js:32 | `recommendedAction` | | | | | unread |
| IM-956 | inventory-master/backend/vulnerability-operations.js:68 | `hasSourceActivityData` | | | | | unread |
| IM-957 | inventory-master/backend/vulnerability-operations.js:73 | `sourceActivity` | | | | | unread |
| IM-958 | inventory-master/backend/vulnerability-operations.js:84 | `activityExplanation` | | | | | unread |
| IM-959 | inventory-master/backend/vulnerability-operations.js:93 | `projectCoverageAsset` | | | | | unread |
| IM-960 | inventory-master/backend/vulnerability-operations.js:131 | `projectCoverageEvaluation` | | | | | unread |
| IM-961 | inventory-master/backend/vulnerability-operations.js:135 | `findingCapabilities` | | | | | unread |
| IM-962 | inventory-master/backend/vulnerability-policy-engine.js:18 | `fail`: motor de políticas de asignación y plazos: condiciones y acciones permitidas, coincidencia por prioridad, conflictos, asignación protegida si fue manual, vista previa, ciclos de plazo (advertencia, vencimiento, pausa), niveles de escalamiento; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-963 | inventory-master/backend/vulnerability-policy-engine.js:22 | `stable`: motor de políticas de asignación y plazos: condiciones y acciones permitidas, coincidencia por prioridad, conflictos, asignación protegida si fue manual, vista previa, ciclos de plazo (advertencia, vencimiento, pausa), niveles de escalamiento; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-964 | inventory-master/backend/vulnerability-policy-engine.js:28 | `fingerprint`: motor de políticas de asignación y plazos: condiciones y acciones permitidas, coincidencia por prioridad, conflictos, asignación protegida si fue manual, vista previa, ciclos de plazo (advertencia, vencimiento, pausa), niveles de escalamiento; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-965 | inventory-master/backend/vulnerability-policy-engine.js:32 | `cleanString`: motor de políticas de asignación y plazos: condiciones y acciones permitidas, coincidencia por prioridad, conflictos, asignación protegida si fue manual, vista previa, ciclos de plazo (advertencia, vencimiento, pausa), niveles de escalamiento; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-966 | inventory-master/backend/vulnerability-policy-engine.js:36 | `cleanStringArray`: motor de políticas de asignación y plazos: condiciones y acciones permitidas, coincidencia por prioridad, conflictos, asignación protegida si fue manual, vista previa, ciclos de plazo (advertencia, vencimiento, pausa), niveles de escalamiento; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-967 | inventory-master/backend/vulnerability-policy-engine.js:42 | `validatePattern`: motor de políticas de asignación y plazos: condiciones y acciones permitidas, coincidencia por prioridad, conflictos, asignación protegida si fue manual, vista previa, ciclos de plazo (advertencia, vencimiento, pausa), niveles de escalamiento; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-968 | inventory-master/backend/vulnerability-policy-engine.js:51 | `validateConditions`: motor de políticas de asignación y plazos: condiciones y acciones permitidas, coincidencia por prioridad, conflictos, asignación protegida si fue manual, vista previa, ciclos de plazo (advertencia, vencimiento, pausa), niveles de escalamiento; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-969 | inventory-master/backend/vulnerability-policy-engine.js:78 | `validateActions`: motor de políticas de asignación y plazos: condiciones y acciones permitidas, coincidencia por prioridad, conflictos, asignación protegida si fue manual, vista previa, ciclos de plazo (advertencia, vencimiento, pausa), niveles de escalamiento; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-970 | inventory-master/backend/vulnerability-policy-engine.js:96 | `validatePolicy`: motor de políticas de asignación y plazos: condiciones y acciones permitidas, coincidencia por prioridad, conflictos, asignación protegida si fue manual, vista previa, ciclos de plazo (advertencia, vencimiento, pausa), niveles de escalamiento; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-971 | inventory-master/backend/vulnerability-policy-engine.js:120 | `globMatch`: motor de políticas de asignación y plazos: condiciones y acciones permitidas, coincidencia por prioridad, conflictos, asignación protegida si fue manual, vista previa, ciclos de plazo (advertencia, vencimiento, pausa), niveles de escalamiento; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-972 | inventory-master/backend/vulnerability-policy-engine.js:137 | `findingContext`: motor de políticas de asignación y plazos: condiciones y acciones permitidas, coincidencia por prioridad, conflictos, asignación protegida si fue manual, vista previa, ciclos de plazo (advertencia, vencimiento, pausa), niveles de escalamiento; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-973 | inventory-master/backend/vulnerability-policy-engine.js:161 | `includesIfSet`: motor de políticas de asignación y plazos: condiciones y acciones permitidas, coincidencia por prioridad, conflictos, asignación protegida si fue manual, vista previa, ciclos de plazo (advertencia, vencimiento, pausa), niveles de escalamiento; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-974 | inventory-master/backend/vulnerability-policy-engine.js:162 | `intersectsIfSet`: motor de políticas de asignación y plazos: condiciones y acciones permitidas, coincidencia por prioridad, conflictos, asignación protegida si fue manual, vista previa, ciclos de plazo (advertencia, vencimiento, pausa), niveles de escalamiento; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-975 | inventory-master/backend/vulnerability-policy-engine.js:164 | `matchPolicy`: motor de políticas de asignación y plazos: condiciones y acciones permitidas, coincidencia por prioridad, conflictos, asignación protegida si fue manual, vista previa, ciclos de plazo (advertencia, vencimiento, pausa), niveles de escalamiento; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-976 | inventory-master/backend/vulnerability-policy-engine.js:194 | `specificity`: motor de políticas de asignación y plazos: condiciones y acciones permitidas, coincidencia por prioridad, conflictos, asignación protegida si fue manual, vista previa, ciclos de plazo (advertencia, vencimiento, pausa), niveles de escalamiento; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-977 | inventory-master/backend/vulnerability-policy-engine.js:198 | `assignmentOrigin`: motor de políticas de asignación y plazos: condiciones y acciones permitidas, coincidencia por prioridad, conflictos, asignación protegida si fue manual, vista previa, ciclos de plazo (advertencia, vencimiento, pausa), niveles de escalamiento; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-978 | inventory-master/backend/vulnerability-policy-engine.js:202 | `manualAssignmentProtected`: motor de políticas de asignación y plazos: condiciones y acciones permitidas, coincidencia por prioridad, conflictos, asignación protegida si fue manual, vista previa, ciclos de plazo (advertencia, vencimiento, pausa), niveles de escalamiento; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-979 | inventory-master/backend/vulnerability-policy-engine.js:206 | `evaluateFinding`: motor de políticas de asignación y plazos: condiciones y acciones permitidas, coincidencia por prioridad, conflictos, asignación protegida si fue manual, vista previa, ciclos de plazo (advertencia, vencimiento, pausa), niveles de escalamiento; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-980 | inventory-master/backend/vulnerability-policy-engine.js:231 | `preview`: motor de políticas de asignación y plazos: condiciones y acciones permitidas, coincidencia por prioridad, conflictos, asignación protegida si fue manual, vista previa, ciclos de plazo (advertencia, vencimiento, pausa), niveles de escalamiento; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-981 | inventory-master/backend/vulnerability-policy-engine.js:233 | `count`: motor de políticas de asignación y plazos: condiciones y acciones permitidas, coincidencia por prioridad, conflictos, asignación protegida si fue manual, vista previa, ciclos de plazo (advertencia, vencimiento, pausa), niveles de escalamiento; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-982 | inventory-master/backend/vulnerability-policy-engine.js:253 | `slaStatus`: motor de políticas de asignación y plazos: condiciones y acciones permitidas, coincidencia por prioridad, conflictos, asignación protegida si fue manual, vista previa, ciclos de plazo (advertencia, vencimiento, pausa), niveles de escalamiento; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-983 | inventory-master/backend/vulnerability-policy-engine.js:265 | `addHours`: motor de políticas de asignación y plazos: condiciones y acciones permitidas, coincidencia por prioridad, conflictos, asignación protegida si fue manual, vista previa, ciclos de plazo (advertencia, vencimiento, pausa), niveles de escalamiento; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-984 | inventory-master/backend/vulnerability-policy-engine.js:267 | `buildSlaCycle`: motor de políticas de asignación y plazos: condiciones y acciones permitidas, coincidencia por prioridad, conflictos, asignación protegida si fue manual, vista previa, ciclos de plazo (advertencia, vencimiento, pausa), niveles de escalamiento; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-985 | inventory-master/backend/vulnerability-policy-engine.js:283 | `escalationLevels`: motor de políticas de asignación y plazos: condiciones y acciones permitidas, coincidencia por prioridad, conflictos, asignación protegida si fue manual, vista previa, ciclos de plazo (advertencia, vencimiento, pausa), niveles de escalamiento; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-986 | inventory-master/backend/vulnerability-policy-store.js:7 | `id`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-987 | inventory-master/backend/vulnerability-policy-store.js:8 | `nowIso`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-988 | inventory-master/backend/vulnerability-policy-store.js:9 | `json`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-989 | inventory-master/backend/vulnerability-policy-store.js:10 | `parse`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-990 | inventory-master/backend/vulnerability-policy-store.js:12 | `db`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-991 | inventory-master/backend/vulnerability-policy-store.js:14 | `ensureSchema`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-992 | inventory-master/backend/vulnerability-policy-store.js:82 | `actorId`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-993 | inventory-master/backend/vulnerability-policy-store.js:83 | `actorDisplay`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-994 | inventory-master/backend/vulnerability-policy-store.js:85 | `policyShape`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-995 | inventory-master/backend/vulnerability-policy-store.js:95 | `audit`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-996 | inventory-master/backend/vulnerability-policy-store.js:101 | `auditShape`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-997 | inventory-master/backend/vulnerability-policy-store.js:108 | `listAuditEvents`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-998 | inventory-master/backend/vulnerability-policy-store.js:116 | `evaluationShape`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-999 | inventory-master/backend/vulnerability-policy-store.js:122 | `saveEvaluationResults`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-1000 | inventory-master/backend/vulnerability-policy-store.js:136 | `latestEvaluation`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-1001 | inventory-master/backend/vulnerability-policy-store.js:140 | `snapshotPolicy`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-1002 | inventory-master/backend/vulnerability-policy-store.js:141 | `savePolicyVersion`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-1003 | inventory-master/backend/vulnerability-policy-store.js:143 | `listPolicies`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-1004 | inventory-master/backend/vulnerability-policy-store.js:144 | `getPolicy`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-1005 | inventory-master/backend/vulnerability-policy-store.js:145 | `policyHistory`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-1006 | inventory-master/backend/vulnerability-policy-store.js:147 | `createPolicy`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-1007 | inventory-master/backend/vulnerability-policy-store.js:157 | `updatePolicy`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-1008 | inventory-master/backend/vulnerability-policy-store.js:170 | `clonePolicy`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-1009 | inventory-master/backend/vulnerability-policy-store.js:172 | `savePreview`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-1010 | inventory-master/backend/vulnerability-policy-store.js:182 | `setPolicyMode`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-1011 | inventory-master/backend/vulnerability-policy-store.js:199 | `archivePolicy`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-1012 | inventory-master/backend/vulnerability-policy-store.js:201 | `saveAppliedSummary`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-1013 | inventory-master/backend/vulnerability-policy-store.js:203 | `suggestionShape`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-1014 | inventory-master/backend/vulnerability-policy-store.js:204 | `saveSuggestion`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-1015 | inventory-master/backend/vulnerability-policy-store.js:205 | `getSuggestion`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-1016 | inventory-master/backend/vulnerability-policy-store.js:206 | `currentSuggestion`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-1017 | inventory-master/backend/vulnerability-policy-store.js:207 | `setSuggestionStatus`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-1018 | inventory-master/backend/vulnerability-policy-store.js:209 | `validateSlaPolicy`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-1019 | inventory-master/backend/vulnerability-policy-store.js:210 | `slaPolicyShape`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-1020 | inventory-master/backend/vulnerability-policy-store.js:211 | `listSlaPolicies`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-1021 | inventory-master/backend/vulnerability-policy-store.js:212 | `slaPolicyHistory`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-1022 | inventory-master/backend/vulnerability-policy-store.js:213 | `createSlaPolicy`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-1023 | inventory-master/backend/vulnerability-policy-store.js:214 | `updateSlaPolicy`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-1024 | inventory-master/backend/vulnerability-policy-store.js:216 | `cycleShape`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-1025 | inventory-master/backend/vulnerability-policy-store.js:217 | `latestSlaCycle`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-1026 | inventory-master/backend/vulnerability-policy-store.js:218 | `saveSlaCycle`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-1027 | inventory-master/backend/vulnerability-policy-store.js:219 | `updateSlaCycle`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-1028 | inventory-master/backend/vulnerability-policy-store.js:221 | `escalationShape`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-1029 | inventory-master/backend/vulnerability-policy-store.js:222 | `saveEscalation`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-1030 | inventory-master/backend/vulnerability-policy-store.js:223 | `listEscalations`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-1031 | inventory-master/backend/vulnerability-policy-store.js:225 | `intentShape`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-1032 | inventory-master/backend/vulnerability-policy-store.js:226 | `saveNotificationIntent`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-1033 | inventory-master/backend/vulnerability-policy-store.js:227 | `getNotificationIntent`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-1034 | inventory-master/backend/vulnerability-policy-store.js:229 | `reserveNotificationDelivery`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-1035 | inventory-master/backend/vulnerability-policy-store.js:230 | `markNotificationResult`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-1036 | inventory-master/backend/vulnerability-policy-store.js:231 | `findingAutomation`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-1037 | inventory-master/backend/vulnerability-policy-store.js:233 | `operationalFindingIds`: almacén de políticas de asignación y de plazo con versiones, auditoría, evaluaciones, sugerencias, ciclos, escalamientos y avisos con entrega reservada; misma pregunta que IM-888. Propongo mantener V8 sin políticas automáticas | keep | ask | modules/inventory/src/lifecycle.ts:60 |  | read |
| IM-1038 | inventory-master/backend/vulnerability-store.js:11 | `nowIso` | | | | | unread |
| IM-1039 | inventory-master/backend/vulnerability-store.js:13 | `reportIsBefore` | | | | | unread |
| IM-1040 | inventory-master/backend/vulnerability-store.js:19 | `id` | | | | | unread |
| IM-1041 | inventory-master/backend/vulnerability-store.js:20 | `json` | | | | | unread |
| IM-1042 | inventory-master/backend/vulnerability-store.js:21 | `parse` | | | | | unread |
| IM-1043 | inventory-master/backend/vulnerability-store.js:24 | `getDb` | | | | | unread |
| IM-1044 | inventory-master/backend/vulnerability-store.js:88 | `ensureColumn` | | | | | unread |
| IM-1045 | inventory-master/backend/vulnerability-store.js:93 | `closeDb` | | | | | unread |
| IM-1046 | inventory-master/backend/vulnerability-store.js:94 | `setDbPathForTests` | | | | | unread |
| IM-1047 | inventory-master/backend/vulnerability-store.js:95 | `getLifecycleSummary` | | | | | unread |
| IM-1048 | inventory-master/backend/vulnerability-store.js:102 | `count` | | | | | unread |
| IM-1049 | inventory-master/backend/vulnerability-store.js:106 | `event` | | | | | unread |
| IM-1050 | inventory-master/backend/vulnerability-store.js:113 | `shape` | | | | | unread |
| IM-1051 | inventory-master/backend/vulnerability-store.js:127 | `expireRiskAcceptances` | | | | | unread |
| IM-1052 | inventory-master/backend/vulnerability-store.js:140 | `withDetectingTasks` | | | | | unread |
| IM-1053 | inventory-master/backend/vulnerability-store.js:148 | `absenceReport` | | | | | unread |
| IM-1054 | inventory-master/backend/vulnerability-store.js:156 | `groupKey` | | | | | unread |
| IM-1055 | inventory-master/backend/vulnerability-store.js:160 | `holdForValidation` | | | | | unread |
| IM-1056 | inventory-master/backend/vulnerability-store.js:167 | `reconcile` | | | | | unread |
| IM-1057 | inventory-master/backend/vulnerability-store.js:312 | `list` | | | | | unread |
| IM-1058 | inventory-master/backend/vulnerability-store.js:332 | `detail` | | | | | unread |
| IM-1059 | inventory-master/backend/vulnerability-store.js:349 | `act` | | | | | unread |
| IM-1060 | inventory-master/backend/vulnerability-store.js:401 | `shapeDocument` | | | | | unread |
| IM-1061 | inventory-master/backend/vulnerability-store.js:402 | `listDocuments` | | | | | unread |
| IM-1062 | inventory-master/backend/vulnerability-store.js:403 | `getDocument` | | | | | unread |
| IM-1063 | inventory-master/backend/vulnerability-store.js:404 | `findDocumentByIdempotency` | | | | | unread |
| IM-1064 | inventory-master/backend/vulnerability-store.js:405 | `nextDocumentVersion` | | | | | unread |
| IM-1065 | inventory-master/backend/vulnerability-store.js:406 | `saveDocument` | | | | | unread |
| IM-1066 | public/inventory-master/app.js:4 | `$` | | | | | unread |
| IM-1067 | public/inventory-master/app.js:60 | `transitionView` | | | | | unread |
| IM-1068 | public/inventory-master/app.js:91 | `api` | | | | | unread |
| IM-1069 | public/inventory-master/app.js:112 | `newRequestId` | | | | | unread |
| IM-1070 | public/inventory-master/app.js:117 | `show` | | | | | unread |
| IM-1071 | public/inventory-master/app.js:118 | `hide` | | | | | unread |
| IM-1072 | public/inventory-master/app.js:119 | `setStatus` | | | | | unread |
| IM-1073 | public/inventory-master/app.js:120 | `escHtml` | | | | | unread |
| IM-1074 | public/inventory-master/app.js:125 | `formatBytes` | | | | | unread |
| IM-1075 | public/inventory-master/app.js:131 | `showInventoryModal` | | | | | unread |
| IM-1076 | public/inventory-master/app.js:179 | `focusableEls` | | | | | unread |
| IM-1077 | public/inventory-master/app.js:184 | `cleanup` | | | | | unread |
| IM-1078 | public/inventory-master/app.js:197 | `onCancel` | | | | | unread |
| IM-1079 | public/inventory-master/app.js:198 | `onConfirm` | | | | | unread |
| IM-1080 | public/inventory-master/app.js:202 | `onTypedInput` | | | | | unread |
| IM-1081 | public/inventory-master/app.js:205 | `onBackdropClick` | | | | | unread |
| IM-1082 | public/inventory-master/app.js:208 | `onKeydown` | | | | | unread |
| IM-1083 | public/inventory-master/app.js:243 | `showInventoryConfirm` | | | | | unread |
| IM-1084 | public/inventory-master/app.js:247 | `showInventoryAlert` | | | | | unread |
| IM-1085 | public/inventory-master/app.js:251 | `adLiveMode` | | | | | unread |
| IM-1086 | public/inventory-master/app.js:255 | `manageEngineApiMode` | | | | | unread |
| IM-1087 | public/inventory-master/app.js:259 | `sophosApiMode` | | | | | unread |
| IM-1088 | public/inventory-master/app.js:263 | `intuneApiMode` | | | | | unread |
| IM-1089 | public/inventory-master/app.js:267 | `mdrApiMode` | | | | | unread |
| IM-1090 | public/inventory-master/app.js:271 | `llApiMode` | | | | | unread |
| IM-1091 | public/inventory-master/app.js:275 | `greenboneLiveMode` | | | | | unread |
| IM-1092 | public/inventory-master/app.js:279 | `greenboneSshTransport` | | | | | unread |
| IM-1093 | public/inventory-master/app.js:283 | `sourceReadyForRun` | | | | | unread |
| IM-1094 | public/inventory-master/app.js:319 | `anyLiveSourceEnabled` | | | | | unread |
| IM-1095 | public/inventory-master/app.js:323 | `formatAdSyncStatus` | | | | | unread |
| IM-1096 | public/inventory-master/app.js:331 | `formatManageEngineSyncStatus` | | | | | unread |
| IM-1097 | public/inventory-master/app.js:342 | `formatLlSyncStatus` | | | | | unread |
| IM-1098 | public/inventory-master/app.js:352 | `formatGreenboneSyncStatus` | | | | | unread |
| IM-1099 | public/inventory-master/app.js:370 | `formatGreenboneReportHostEvidence` | | | | | unread |
| IM-1100 | public/inventory-master/app.js:379 | `formatSophosSyncStatus` | | | | | unread |
| IM-1101 | public/inventory-master/app.js:399 | `platformLabel` | | | | | unread |
| IM-1102 | public/inventory-master/app.js:403 | `formatIntuneSyncStatus` | | | | | unread |
| IM-1103 | public/inventory-master/app.js:422 | `mdrFilterSummary` | | | | | unread |
| IM-1104 | public/inventory-master/app.js:437 | `mdrExclusionSummary` | | | | | unread |
| IM-1105 | public/inventory-master/app.js:438 | `byCount` | | | | | unread |
| IM-1106 | public/inventory-master/app.js:448 | `formatMdrSyncStatus` | | | | | unread |
| IM-1107 | public/inventory-master/app.js:469 | `formatRunSourceStatus` | | | | | unread |
| IM-1108 | public/inventory-master/app.js:499 | `renderRunContext` | | | | | unread |
| IM-1109 | public/inventory-master/app.js:511 | `manageEngineTlsPresentation` | | | | | unread |
| IM-1110 | public/inventory-master/app.js:523 | `renderManageEngineTlsState` | | | | | unread |
| IM-1111 | public/inventory-master/app.js:534 | `greenboneTlsPresentation` | | | | | unread |
| IM-1112 | public/inventory-master/app.js:546 | `renderGreenboneTlsState` | | | | | unread |
| IM-1113 | public/inventory-master/app.js:564 | `applyGreenboneTransportUI` | | | | | unread |
| IM-1114 | public/inventory-master/app.js:574 | `currentRunEvidenceSummary` | | | | | unread |
| IM-1115 | public/inventory-master/app.js:584 | `currentRunEvidenceDetails` | | | | | unread |
| IM-1116 | public/inventory-master/app.js:601 | `applyCurrentRunEvidenceDisclosureState` | | | | | unread |
| IM-1117 | public/inventory-master/app.js:614 | `renderCurrentRunSourceEvidence` | | | | | unread |
| IM-1118 | public/inventory-master/app.js:661 | `currentRunCoverageReady` | | | | | unread |
| IM-1119 | public/inventory-master/app.js:667 | `coverageSettled` | | | | | unread |
| IM-1120 | public/inventory-master/app.js:671 | `renderCoverageWorkflowState` | | | | | unread |
| IM-1121 | public/inventory-master/app.js:709 | `presentPendingCoverageRun` | | | | | unread |
| IM-1122 | public/inventory-master/app.js:721 | `retryCoverageEvaluation` | | | | | unread |
| IM-1123 | public/inventory-master/app.js:749 | `applySourceModeUI` | | | | | unread |
| IM-1124 | public/inventory-master/app.js:776 | `renderLiveSourceSummary` | | | | | unread |
| IM-1125 | public/inventory-master/app.js:836 | `updateUploadSectionCopy` | | | | | unread |
| IM-1126 | public/inventory-master/app.js:854 | `renderCanonicalHelpMetadata` | | | | | unread |
| IM-1127 | public/inventory-master/app.js:868 | `loadPublicSourceSettings` | | | | | unread |
| IM-1128 | public/inventory-master/app.js:885 | `updateContinueButtonLabel` | | | | | unread |
| IM-1129 | public/inventory-master/app.js:896 | `setRunProgress` | | | | | unread |
| IM-1130 | public/inventory-master/app.js:915 | `setDetectBusy` | | | | | unread |
| IM-1131 | public/inventory-master/app.js:927 | `stopSourceRunProgressPolling` | | | | | unread |
| IM-1132 | public/inventory-master/app.js:932 | `sourceProgressCounts` | | | | | unread |
| IM-1133 | public/inventory-master/app.js:951 | `progressPanelHtml` | | | | | unread |
| IM-1134 | public/inventory-master/app.js:1007 | `sourceProgressMessage` | | | | | unread |
| IM-1135 | public/inventory-master/app.js:1011 | `applySourceRunProgress` | | | | | unread |
| IM-1136 | public/inventory-master/app.js:1024 | `startSourceRunProgressPolling` | | | | | unread |
| IM-1137 | public/inventory-master/app.js:1028 | `poll` | | | | | unread |
| IM-1138 | public/inventory-master/app.js:1045 | `persistActiveRunContext` | | | | | unread |
| IM-1139 | public/inventory-master/app.js:1056 | `clearActiveRunContext` | | | | | unread |
| IM-1140 | public/inventory-master/app.js:1065 | `promoteActiveRun` | | | | | unread |
| IM-1141 | public/inventory-master/app.js:1075 | `restoreActiveRunContext` | | | | | unread |
| IM-1142 | public/inventory-master/app.js:1080 | `applyRestored` | | | | | unread |
| IM-1143 | public/inventory-master/app.js:1110 | `assignmentsForActiveRun` | | | | | unread |
| IM-1144 | public/inventory-master/app.js:1114 | `renderFileList` | | | | | unread |
| IM-1145 | public/inventory-master/app.js:1130 | `addFiles` | | | | | unread |
| IM-1146 | public/inventory-master/app.js:1140 | `uploadAndDetect` | | | | | unread |
| IM-1147 | public/inventory-master/app.js:1200 | `syncRunSourcesAndContinue` | | | | | unread |
| IM-1148 | public/inventory-master/app.js:1312 | `awaitBackgroundSyncOutcome` | | | | | unread |
| IM-1149 | public/inventory-master/app.js:1344 | `recoverRunAfterGatewayTimeout` | | | | | unread |
| IM-1150 | public/inventory-master/app.js:1365 | `retryFailedRunSource` | | | | | unread |
| IM-1151 | public/inventory-master/app.js:1433 | `renderDetectionTable` | | | | | unread |
| IM-1152 | public/inventory-master/app.js:1459 | `populateSelects` | | | | | unread |
| IM-1153 | public/inventory-master/app.js:1510 | `showStepAssign` | | | | | unread |
| IM-1154 | public/inventory-master/app.js:1529 | `prepareNewInventoryRun` | | | | | unread |
| IM-1155 | public/inventory-master/app.js:1555 | `currentAssignments` | | | | | unread |
| IM-1156 | public/inventory-master/app.js:1568 | `collectEndpointNotes` | | | | | unread |
| IM-1157 | public/inventory-master/app.js:1579 | `noteComplete` | | | | | unread |
| IM-1158 | public/inventory-master/app.js:1585 | `requiredNoteSaveState` | | | | | unread |
| IM-1159 | public/inventory-master/app.js:1593 | `requiredPlaceholderMessage` | | | | | unread |
| IM-1160 | public/inventory-master/app.js:1600 | `requiredNoteGenerationProjection` | | | | | unread |
| IM-1161 | public/inventory-master/app.js:1647 | `updateRequiredNoteProgress` | | | | | unread |
| IM-1162 | public/inventory-master/app.js:1697 | `problemLabel` | | | | | unread |
| IM-1163 | public/inventory-master/app.js:1706 | `actionBadgeClass` | | | | | unread |
| IM-1164 | public/inventory-master/app.js:1713 | `normalizeRequiredProblem` | | | | | unread |
| IM-1165 | public/inventory-master/app.js:1726 | `sortedRequiredProblems` | | | | | unread |
| IM-1166 | public/inventory-master/app.js:1727 | `rank` | | | | | unread |
| IM-1167 | public/inventory-master/app.js:1735 | `requiredProblemCombo` | | | | | unread |
| IM-1168 | public/inventory-master/app.js:1740 | `buildRequiredProblemCombos` | | | | | unread |
| IM-1169 | public/inventory-master/app.js:1766 | `populateRequiredComboFilter` | | | | | unread |
| IM-1170 | public/inventory-master/app.js:1776 | `requiredItemMatches` | | | | | unread |
| IM-1171 | public/inventory-master/app.js:1804 | `updateRequiredBulkState` | | | | | unread |
| IM-1172 | public/inventory-master/app.js:1813 | `applyRequiredNoteFilter` | | | | | unread |
| IM-1173 | public/inventory-master/app.js:1856 | `sortRequiredNoteCards` | | | | | unread |
| IM-1174 | public/inventory-master/app.js:1895 | `setRequiredCardDirty` | | | | | unread |
| IM-1175 | public/inventory-master/app.js:1908 | `saveRequiredCards` | | | | | unread |
| IM-1176 | public/inventory-master/app.js:1973 | `renderSavedResolvedExceptions` | | | | | unread |
| IM-1177 | public/inventory-master/app.js:1980 | `savedCard` | | | | | unread |
| IM-1178 | public/inventory-master/app.js:2019 | `applyRequiredDisclosureState` | | | | | unread |
| IM-1179 | public/inventory-master/app.js:2036 | `resetRequiredCardEditor` | | | | | unread |
| IM-1180 | public/inventory-master/app.js:2049 | `closeRequiredNoteEditor` | | | | | unread |
| IM-1181 | public/inventory-master/app.js:2060 | `discardAndCloseRequiredEditor` | | | | | unread |
| IM-1182 | public/inventory-master/app.js:2075 | `toggleRequiredNoteEditor` | | | | | unread |
| IM-1183 | public/inventory-master/app.js:2092 | `openRequiredNoteEvidence` | | | | | unread |
| IM-1184 | public/inventory-master/app.js:2115 | `renderRequiredEndpointNotes` | | | | | unread |
| IM-1185 | public/inventory-master/app.js:2137 | `card` | | | | | unread |
| IM-1186 | public/inventory-master/app.js:2223 | `previewRequiredEndpointNotes` | | | | | unread |
| IM-1187 | public/inventory-master/app.js:2285 | `openNotesReview` | | | | | unread |
| IM-1188 | public/inventory-master/app.js:2304 | `backToAssignments` | | | | | unread |
| IM-1189 | public/inventory-master/app.js:2323 | `confirmNotesAndGenerate` | | | | | unread |
| IM-1190 | public/inventory-master/app.js:2387 | `showStepProgress` | | | | | unread |
| IM-1191 | public/inventory-master/app.js:2396 | `setProgress` | | | | | unread |
| IM-1192 | public/inventory-master/app.js:2405 | `pollJob` | | | | | unread |
| IM-1193 | public/inventory-master/app.js:2437 | `downloadResult` | | | | | unread |
| IM-1194 | public/inventory-master/app.js:2442 | `startOver` | | | | | unread |
| IM-1195 | public/inventory-master/app.js:2472 | `createAdminAppSessionId` | | | | | unread |
| IM-1196 | public/inventory-master/app.js:2485 | `parseAdminRoute` | | | | | unread |
| IM-1197 | public/inventory-master/app.js:2496 | `readStoredAdminSection` | | | | | unread |
| IM-1198 | public/inventory-master/app.js:2515 | `restoredAdminSection` | | | | | unread |
| IM-1199 | public/inventory-master/app.js:2521 | `buildAdminPrimaryPanels` | | | | | unread |
| IM-1200 | public/inventory-master/app.js:2543 | `showAdminSection` | | | | | unread |
| IM-1201 | public/inventory-master/app.js:2570 | `updateAdminTabOverflowState` | | | | | unread |
| IM-1202 | public/inventory-master/app.js:2578 | `requestAdminSection` | | | | | unread |
| IM-1203 | public/inventory-master/app.js:2586 | `setPolicyEditorOpen` | | | | | unread |
| IM-1204 | public/inventory-master/app.js:2592 | `switchTab` | | | | | unread |
| IM-1205 | public/inventory-master/app.js:2616 | `filterHelpSections` | | | | | unread |
| IM-1206 | public/inventory-master/app.js:2631 | `openHelpTab` | | | | | unread |
| IM-1207 | public/inventory-master/app.js:2644 | `openContextHelp` | | | | | unread |
| IM-1208 | public/inventory-master/app.js:2655 | `metricValue` | | | | | unread |
| IM-1209 | public/inventory-master/app.js:2661 | `analyticsParams` | | | | | unread |
| IM-1210 | public/inventory-master/app.js:2677 | `analyticsCard` | | | | | unread |
| IM-1211 | public/inventory-master/app.js:2681 | `analyticsBar` | | | | | unread |
| IM-1212 | public/inventory-master/app.js:2686 | `trendTable` | | | | | unread |
| IM-1213 | public/inventory-master/app.js:2691 | `analyticsRows` | | | | | unread |
| IM-1214 | public/inventory-master/app.js:2695 | `analyticsCountRows` | | | | | unread |
| IM-1215 | public/inventory-master/app.js:2700 | `scannerHealthDisplayLabel` | | | | | unread |
| IM-1216 | public/inventory-master/app.js:2707 | `renderAnalyticsExecutive` | | | | | unread |
| IM-1217 | public/inventory-master/app.js:2728 | `renderAnalyticsCoverage` | | | | | unread |
| IM-1218 | public/inventory-master/app.js:2741 | `renderAnalyticsFindings` | | | | | unread |
| IM-1219 | public/inventory-master/app.js:2755 | `renderAnalyticsRemediation` | | | | | unread |
| IM-1220 | public/inventory-master/app.js:2769 | `renderAnalyticsRisk` | | | | | unread |
| IM-1221 | public/inventory-master/app.js:2781 | `renderAnalyticsScanner` | | | | | unread |
| IM-1222 | public/inventory-master/app.js:2793 | `renderAnalyticsTechnical` | | | | | unread |
| IM-1223 | public/inventory-master/app.js:2806 | `showAnalyticsView` | | | | | unread |
| IM-1224 | public/inventory-master/app.js:2815 | `renderAnalytics` | | | | | unread |
| IM-1225 | public/inventory-master/app.js:2827 | `loadAnalytics` | | | | | unread |
| IM-1226 | public/inventory-master/app.js:2856 | `openAnalyticsTab` | | | | | unread |
| IM-1227 | public/inventory-master/app.js:2861 | `exportAnalyticsCsv` | | | | | unread |
| IM-1228 | public/inventory-master/app.js:2872 | `renderVfBulkBar` | | | | | unread |
| IM-1229 | public/inventory-master/app.js:2873 | `closeVulnerabilityDrawer` | | | | | unread |
| IM-1230 | public/inventory-master/app.js:2874 | `loadVulnerabilities` | | | | | unread |
| IM-1231 | public/inventory-master/app.js:2922 | `runVfBulkSuggestion` | | | | | unread |
| IM-1232 | public/inventory-master/app.js:2923 | `openVulnerability` | | | | | unread |
| IM-1233 | public/inventory-master/app.js:2968 | `renderHistoryTable` | | | | | unread |
| IM-1234 | public/inventory-master/app.js:3000 | `loadHistory` | | | | | unread |
| IM-1235 | public/inventory-master/app.js:3014 | `showHistoryDetail` | | | | | unread |
| IM-1236 | public/inventory-master/app.js:3054 | `splitRuleList` | | | | | unread |
| IM-1237 | public/inventory-master/app.js:3070 | `renderSourceExpectationsMatrix` | | | | | unread |
| IM-1238 | public/inventory-master/app.js:3081 | `collectSourceExpectationsMatrix` | | | | | unread |
| IM-1239 | public/inventory-master/app.js:3103 | `matrixCheckbox` | | | | | unread |
| IM-1240 | public/inventory-master/app.js:3111 | `syncSimpleModeFromMatrix` | | | | | unread |
| IM-1241 | public/inventory-master/app.js:3119 | `applySimpleGroupToggle` | | | | | unread |
| IM-1242 | public/inventory-master/app.js:3126 | `renderKeywordSummaries` | | | | | unread |
| IM-1243 | public/inventory-master/app.js:3127 | `count` | | | | | unread |
| IM-1244 | public/inventory-master/app.js:3145 | `setClassificationRulesForm` | | | | | unread |
| IM-1245 | public/inventory-master/app.js:3166 | `applyRecommendedSourceExpectationDefaults` | | | | | unread |
| IM-1246 | public/inventory-master/app.js:3187 | `requireAllManagedAssetsToggle` | | | | | unread |
| IM-1247 | public/inventory-master/app.js:3197 | `excludeInfrastructureFromEndpointRequirements` | | | | | unread |
| IM-1248 | public/inventory-master/app.js:3208 | `showAdvancedMatrix` | | | | | unread |
| IM-1249 | public/inventory-master/app.js:3213 | `exportClassificationRulesJson` | | | | | unread |
| IM-1250 | public/inventory-master/app.js:3226 | `importClassificationRulesJson` | | | | | unread |
| IM-1251 | public/inventory-master/app.js:3230 | `handleImportClassificationRulesFile` | | | | | unread |
| IM-1252 | public/inventory-master/app.js:3244 | `resetSourceExpectationsOnly` | | | | | unread |
| IM-1253 | public/inventory-master/app.js:3255 | `runTestClassification` | | | | | unread |
| IM-1254 | public/inventory-master/app.js:3286 | `setSummaryPolicyForm` | | | | | unread |
| IM-1255 | public/inventory-master/app.js:3313 | `collectSummaryPolicyForm` | | | | | unread |
| IM-1256 | public/inventory-master/app.js:3322 | `num` | | | | | unread |
| IM-1257 | public/inventory-master/app.js:3348 | `cloneJson` | | | | | unread |
| IM-1258 | public/inventory-master/app.js:3352 | `renderSummaryDisplayPolicy` | | | | | unread |
| IM-1259 | public/inventory-master/app.js:3384 | `markDirty` | | | | | unread |
| IM-1260 | public/inventory-master/app.js:3402 | `collectSummaryDisplayPolicy` | | | | | unread |
| IM-1261 | public/inventory-master/app.js:3414 | `selectSummaryDisplayProfile` | | | | | unread |
| IM-1262 | public/inventory-master/app.js:3425 | `renderWorkbookSheetVisibility` | | | | | unread |
| IM-1263 | public/inventory-master/app.js:3434 | `collectWorkbookSheetVisibility` | | | | | unread |
| IM-1264 | public/inventory-master/app.js:3440 | `saveWorkbookSheetVisibility` | | | | | unread |
| IM-1265 | public/inventory-master/app.js:3455 | `selectAllSummaryDisplay` | | | | | unread |
| IM-1266 | public/inventory-master/app.js:3462 | `clearAllSummaryDisplay` | | | | | unread |
| IM-1267 | public/inventory-master/app.js:3469 | `vulnerabilityPolicySelect` | | | | | unread |
| IM-1268 | public/inventory-master/app.js:3478 | `renderVulnerabilityExceptionPolicy` | | | | | unread |
| IM-1269 | public/inventory-master/app.js:3484 | `optionLabel` | | | | | unread |
| IM-1270 | public/inventory-master/app.js:3518 | `collectVulnerabilityExceptionPolicy` | | | | | unread |
| IM-1271 | public/inventory-master/app.js:3521 | `value` | | | | | unread |
| IM-1272 | public/inventory-master/app.js:3534 | `applyVulnerabilityPolicyQuickAction` | | | | | unread |
| IM-1273 | public/inventory-master/app.js:3547 | `saveVulnerabilityExceptionPolicy` | | | | | unread |
| IM-1274 | public/inventory-master/app.js:3556 | `restorePreviousVulnerabilityPolicy` | | | | | unread |
| IM-1275 | public/inventory-master/app.js:3565 | `renderEmailBodyPolicy` | | | | | unread |
| IM-1276 | public/inventory-master/app.js:3590 | `collectEmailBodyPolicy` | | | | | unread |
| IM-1277 | public/inventory-master/app.js:3607 | `selectEmailBodyProfile` | | | | | unread |
| IM-1278 | public/inventory-master/app.js:3617 | `saveEmailBodyPolicy` | | | | | unread |
| IM-1279 | public/inventory-master/app.js:3629 | `previewEmailBody` | | | | | unread |
| IM-1280 | public/inventory-master/app.js:3643 | `saveSummaryDisplayPolicy` | | | | | unread |
| IM-1281 | public/inventory-master/app.js:3658 | `collectClassificationRulesForm` | | | | | unread |
| IM-1282 | public/inventory-master/app.js:3679 | `renderSourceModeCapabilities` | | | | | unread |
| IM-1283 | public/inventory-master/app.js:3712 | `renderSourceSettings` | | | | | unread |
| IM-1284 | public/inventory-master/app.js:3853 | `sourceStatusFor` | | | | | unread |
| IM-1285 | public/inventory-master/app.js:3857 | `apiStatus` | | | | | unread |
| IM-1286 | public/inventory-master/app.js:3866 | `inactiveStatus` | | | | | unread |
| IM-1287 | public/inventory-master/app.js:3927 | `renderSourceStatusSummaryBar` | | | | | unread |
| IM-1288 | public/inventory-master/app.js:3952 | `renderSourcePanelHeaderMeta` | | | | | unread |
| IM-1289 | public/inventory-master/app.js:3968 | `selectSourcePanel` | | | | | unread |
| IM-1290 | public/inventory-master/app.js:3983 | `selectInitialSourcePanel` | | | | | unread |
| IM-1291 | public/inventory-master/app.js:3992 | `renderGraphAuthCompact` | | | | | unread |
| IM-1292 | public/inventory-master/app.js:4008 | `onboardingChoice` | | | | | unread |
| IM-1293 | public/inventory-master/app.js:4013 | `onboardingSelection` | | | | | unread |
| IM-1294 | public/inventory-master/app.js:4018 | `collectSourceSettings` | | | | | unread |
| IM-1295 | public/inventory-master/app.js:4121 | `loadSourceSettingsAdmin` | | | | | unread |
| IM-1296 | public/inventory-master/app.js:4139 | `saveSourceSettings` | | | | | unread |
| IM-1297 | public/inventory-master/app.js:4152 | `testAdConnection` | | | | | unread |
| IM-1298 | public/inventory-master/app.js:4160 | `syncAdNow` | | | | | unread |
| IM-1299 | public/inventory-master/app.js:4169 | `testManageEngineConnection` | | | | | unread |
| IM-1300 | public/inventory-master/app.js:4177 | `syncManageEngineNow` | | | | | unread |
| IM-1301 | public/inventory-master/app.js:4187 | `testSophosConnection` | | | | | unread |
| IM-1302 | public/inventory-master/app.js:4198 | `syncSophosNow` | | | | | unread |
| IM-1303 | public/inventory-master/app.js:4208 | `testLlConnection` | | | | | unread |
| IM-1304 | public/inventory-master/app.js:4216 | `syncLlNow` | | | | | unread |
| IM-1305 | public/inventory-master/app.js:4226 | `clearLlKey` | | | | | unread |
| IM-1306 | public/inventory-master/app.js:4244 | `testIntuneConnection` | | | | | unread |
| IM-1307 | public/inventory-master/app.js:4259 | `syncIntuneNow` | | | | | unread |
| IM-1308 | public/inventory-master/app.js:4273 | `syncRunSourceNow` | | | | | unread |
| IM-1309 | public/inventory-master/app.js:4302 | `testMdrConnection` | | | | | unread |
| IM-1310 | public/inventory-master/app.js:4316 | `syncMdrNow` | | | | | unread |
| IM-1311 | public/inventory-master/app.js:4326 | `testGreenboneConnection` | | | | | unread |
| IM-1312 | public/inventory-master/app.js:4337 | `syncGreenboneNow` | | | | | unread |
| IM-1313 | public/inventory-master/app.js:4351 | `clearGreenboneSshSecret` | | | | | unread |
| IM-1314 | public/inventory-master/app.js:4369 | `clearGreenboneSshPrivateKey` | | | | | unread |
| IM-1315 | public/inventory-master/app.js:4387 | `clearGreenboneSecret` | | | | | unread |
| IM-1316 | public/inventory-master/app.js:4405 | `clearGreenboneCa` | | | | | unread |
| IM-1317 | public/inventory-master/app.js:4423 | `clearManageEngineToken` | | | | | unread |
| IM-1318 | public/inventory-master/app.js:4441 | `clearManageEngineCa` | | | | | unread |
| IM-1319 | public/inventory-master/app.js:4459 | `renderCoverageAdmin` | | | | | unread |
| IM-1320 | public/inventory-master/app.js:4488 | `setNumberInputValue` | | | | | unread |
| IM-1321 | public/inventory-master/app.js:4493 | `renderScannerHealthPolicyAdmin` | | | | | unread |
| IM-1322 | public/inventory-master/app.js:4530 | `renderCoverageRoutingOverrides` | | | | | unread |
| IM-1323 | public/inventory-master/app.js:4541 | `addCoverageRoutingOverride` | | | | | unread |
| IM-1324 | public/inventory-master/app.js:4552 | `coverageRouteKey` | | | | | unread |
| IM-1325 | public/inventory-master/app.js:4556 | `coverageMappingFor` | | | | | unread |
| IM-1326 | public/inventory-master/app.js:4560 | `coverageRecommendationFor` | | | | | unread |
| IM-1327 | public/inventory-master/app.js:4564 | `coverageReadinessFor` | | | | | unread |
| IM-1328 | public/inventory-master/app.js:4568 | `coverageRouteCards` | | | | | unread |
| IM-1329 | public/inventory-master/app.js:4590 | `renderCoverageMappingCards` | | | | | unread |
| IM-1330 | public/inventory-master/app.js:4629 | `collectCoveragePolicy` | | | | | unread |
| IM-1331 | public/inventory-master/app.js:4633 | `numeric` | | | | | unread |
| IM-1332 | public/inventory-master/app.js:4639 | `checkbox` | | | | | unread |
| IM-1333 | public/inventory-master/app.js:4681 | `useCoverageRecommendation` | | | | | unread |
| IM-1334 | public/inventory-master/app.js:4701 | `discoverCoverageMappings` | | | | | unread |
| IM-1335 | public/inventory-master/app.js:4721 | `saveCoverageConfig` | | | | | unread |
| IM-1336 | public/inventory-master/app.js:4738 | `clearSophosSecret` | | | | | unread |
| IM-1337 | public/inventory-master/app.js:4759 | `csvValues` | | | | | unread |
| IM-1338 | public/inventory-master/app.js:4760 | `collectAssignmentPolicyForm` | | | | | unread |
| IM-1339 | public/inventory-master/app.js:4761 | `resetAssignmentPolicyForm` | | | | | unread |
| IM-1340 | public/inventory-master/app.js:4762 | `fillAssignmentPolicyForm` | | | | | unread |
| IM-1341 | public/inventory-master/app.js:4763 | `policySummary` | | | | | unread |
| IM-1342 | public/inventory-master/app.js:4764 | `renderAssignmentPolicyAdmin` | | | | | unread |
| IM-1343 | public/inventory-master/app.js:4765 | `loadAssignmentPolicyAdmin` | | | | | unread |
| IM-1344 | public/inventory-master/app.js:4766 | `saveAssignmentPolicy` | | | | | unread |
| IM-1345 | public/inventory-master/app.js:4767 | `renderPolicyPreview` | | | | | unread |
| IM-1346 | public/inventory-master/app.js:4768 | `previewAssignmentPolicy` | | | | | unread |
| IM-1347 | public/inventory-master/app.js:4769 | `setAssignmentPolicyMode` | | | | | unread |
| IM-1348 | public/inventory-master/app.js:4770 | `handlePolicyListAction` | | | | | unread |
| IM-1349 | public/inventory-master/app.js:4785 | `applyEnabledPolicies` | | | | | unread |
| IM-1350 | public/inventory-master/app.js:4786 | `createSlaPolicy` | | | | | unread |
| IM-1351 | public/inventory-master/app.js:4787 | `handleSlaPolicyAction` | | | | | unread |
| IM-1352 | public/inventory-master/app.js:4788 | `loadNotificationIntents` | | | | | unread |
| IM-1353 | public/inventory-master/app.js:4789 | `deliverNotificationFromAdmin` | | | | | unread |
| IM-1354 | public/inventory-master/app.js:4791 | `loadAdminSettings` | | | | | unread |
| IM-1355 | public/inventory-master/app.js:4822 | `renderAdminOverview` | | | | | unread |
| IM-1356 | public/inventory-master/app.js:4852 | `saveSummaryPolicy` | | | | | unread |
| IM-1357 | public/inventory-master/app.js:4867 | `saveClassificationRules` | | | | | unread |
| IM-1358 | public/inventory-master/app.js:4897 | `resetClassificationRules` | | | | | unread |
| IM-1359 | public/inventory-master/app.js:4908 | `toggleClassificationJson` | | | | | unread |
| IM-1360 | public/inventory-master/app.js:4921 | `saveEmailSettings` | | | | | unread |
| IM-1361 | public/inventory-master/app.js:4942 | `sendTestEmail` | | | | | unread |
| IM-1362 | public/inventory-master/app.js:4956 | `sendLatestReport` | | | | | unread |
| IM-1363 | public/inventory-master/app.js:4966 | `openClearHistoryModal` | | | | | unread |
| IM-1364 | public/inventory-master/app.js:4974 | `closeClearHistoryModal` | | | | | unread |
| IM-1365 | public/inventory-master/app.js:4979 | `clearInventoryHistory` | | | | | unread |
| IM-1366 | public/inventory-master/app.js:5096 | `covStatusLabel` | | | | | unread |
| IM-1367 | public/inventory-master/app.js:5097 | `covAssetStatusLabel` | | | | | unread |
| IM-1368 | public/inventory-master/app.js:5104 | `covStatusBadgeClass` | | | | | unread |
| IM-1369 | public/inventory-master/app.js:5105 | `covRowClass` | | | | | unread |
| IM-1370 | public/inventory-master/app.js:5106 | `covMembershipMatchLabel` | | | | | unread |
| IM-1371 | public/inventory-master/app.js:5108 | `covFormatAbsolute` | | | | | unread |
| IM-1372 | public/inventory-master/app.js:5115 | `covFormatRelative` | | | | | unread |
| IM-1373 | public/inventory-master/app.js:5131 | `covNoCurrentRun` | | | | | unread |
| IM-1374 | public/inventory-master/app.js:5132 | `covNotApplicable` | | | | | unread |
| IM-1375 | public/inventory-master/app.js:5137 | `covRecommendedAction` | | | | | unread |
| IM-1376 | public/inventory-master/app.js:5143 | `covIssueLine` | | | | | unread |
| IM-1377 | public/inventory-master/app.js:5171 | `covLoadPolicyIfAdmin` | | | | | unread |
| IM-1378 | public/inventory-master/app.js:5180 | `covPolicyLabel` | | | | | unread |
| IM-1379 | public/inventory-master/app.js:5186 | `covScopeOptions` | | | | | unread |
| IM-1380 | public/inventory-master/app.js:5200 | `covReportEvidenceSummary` | | | | | unread |
| IM-1381 | public/inventory-master/app.js:5226 | `covScopeReportEvidence` | | | | | unread |
| IM-1382 | public/inventory-master/app.js:5238 | `covFetchEvaluation` | | | | | unread |
| IM-1383 | public/inventory-master/app.js:5241 | `covEvaluateNow` | | | | | unread |
| IM-1384 | public/inventory-master/app.js:5248 | `covFetchReadiness` | | | | | unread |
| IM-1385 | public/inventory-master/app.js:5257 | `covVisibleAssets` | | | | | unread |
| IM-1386 | public/inventory-master/app.js:5309 | `renderCovWorkspace` | | | | | unread |
| IM-1387 | public/inventory-master/app.js:5370 | `renderCovMeta` | | | | | unread |
| IM-1388 | public/inventory-master/app.js:5408 | `renderCovMainContent` | | | | | unread |
| IM-1389 | public/inventory-master/app.js:5418 | `renderCovHealth` | | | | | unread |
| IM-1390 | public/inventory-master/app.js:5433 | `renderCovSummaryCards` | | | | | unread |
| IM-1391 | public/inventory-master/app.js:5458 | `covHealthBadgeClass` | | | | | unread |
| IM-1392 | public/inventory-master/app.js:5465 | `renderCovScannerHealth` | | | | | unread |
| IM-1393 | public/inventory-master/app.js:5524 | `renderCovScopeSummary` | | | | | unread |
| IM-1394 | public/inventory-master/app.js:5548 | `renderCovFilterChips` | | | | | unread |
| IM-1395 | public/inventory-master/app.js:5563 | `renderCovScopeFilter` | | | | | unread |
| IM-1396 | public/inventory-master/app.js:5577 | `covSetFilter` | | | | | unread |
| IM-1397 | public/inventory-master/app.js:5588 | `renderCovHiddenMatchesNotice` | | | | | unread |
| IM-1398 | public/inventory-master/app.js:5600 | `renderCovAssetList` | | | | | unread |
| IM-1399 | public/inventory-master/app.js:5633 | `covRenderExceptionCard` | | | | | unread |
| IM-1400 | public/inventory-master/app.js:5679 | `covDrawerRow` | | | | | unread |
| IM-1401 | public/inventory-master/app.js:5683 | `covDrawerSection` | | | | | unread |
| IM-1402 | public/inventory-master/app.js:5694 | `covUnassignedCandidateSummary` | | | | | unread |
| IM-1403 | public/inventory-master/app.js:5696 | `n` | | | | | unread |
| IM-1404 | public/inventory-master/app.js:5713 | `covRenderDrawerBody` | | | | | unread |
| IM-1405 | public/inventory-master/app.js:5952 | `covFocusableEls` | | | | | unread |
| IM-1406 | public/inventory-master/app.js:5957 | `openCovDrawer` | | | | | unread |
| IM-1407 | public/inventory-master/app.js:5992 | `closeCovDrawer` | | | | | unread |
| IM-1408 | public/inventory-master/app.js:6003 | `covRunEvaluate` | | | | | unread |
| IM-1409 | public/inventory-master/app.js:6032 | `showCovError` | | | | | unread |
| IM-1410 | public/inventory-master/app.js:6036 | `covLoadExistingEvaluation` | | | | | unread |
| IM-1411 | public/inventory-master/app.js:6064 | `covLoadReadinessAndMaybeEvaluate` | | | | | unread |
| IM-1412 | public/inventory-master/app.js:6076 | `covFetchSourceStatus` | | | | | unread |
| IM-1413 | public/inventory-master/app.js:6080 | `covRenderSourcePills` | | | | | unread |
| IM-1414 | public/inventory-master/app.js:6099 | `loadCovPlatformPanel` | | | | | unread |
| IM-1415 | public/inventory-master/app.js:6110 | `loadCovMdrPanel` | | | | | unread |
| IM-1416 | public/inventory-master/app.js:6123 | `switchCovSubTab` | | | | | unread |
| IM-1417 | public/inventory-master/app.js:6142 | `covRefreshVulnPanel` | | | | | unread |
| IM-1418 | public/inventory-master/app.js:6154 | `openCoverageTab` | | | | | unread |
| IM-1419 | public/inventory-master/app.js:6159 | `initCoverageTab` | | | | | unread |
| IM-1420 | public/inventory-master/app.js:6504 | `liveDebounce` | | | | | unread |
| IM-1421 | public/inventory-master/app.js:6508 | `openLiveInventoryTab` | | | | | unread |
| IM-1422 | public/inventory-master/app.js:6513 | `loadLiveStatus` | | | | | unread |
| IM-1423 | public/inventory-master/app.js:6528 | `renderLiveStatusBadge` | | | | | unread |
| IM-1424 | public/inventory-master/app.js:6542 | `renderLiveStats` | | | | | unread |
| IM-1425 | public/inventory-master/app.js:6569 | `sourceHealthState` | | | | | unread |
| IM-1426 | public/inventory-master/app.js:6587 | `renderLiveSourceStatus` | | | | | unread |
| IM-1427 | public/inventory-master/app.js:6629 | `renderLiveQuickChips` | | | | | unread |
| IM-1428 | public/inventory-master/app.js:6643 | `liveFilterParams` | | | | | unread |
| IM-1429 | public/inventory-master/app.js:6668 | `loadLiveInventory` | | | | | unread |
| IM-1430 | public/inventory-master/app.js:6716 | `populateLiveFilterOptions` | | | | | unread |
| IM-1431 | public/inventory-master/app.js:6720 | `fill` | | | | | unread |
| IM-1432 | public/inventory-master/app.js:6736 | `mdrProviderShort` | | | | | unread |
| IM-1433 | public/inventory-master/app.js:6743 | `sourceBadgeCell` | | | | | unread |
| IM-1434 | public/inventory-master/app.js:6748 | `sourceBadgeClass` | | | | | unread |
| IM-1435 | public/inventory-master/app.js:6759 | `renderLiveTable` | | | | | unread |
| IM-1436 | public/inventory-master/app.js:6796 | `renderLiveMobileCards` | | | | | unread |
| IM-1437 | public/inventory-master/app.js:6823 | `renderLivePagination` | | | | | unread |
| IM-1438 | public/inventory-master/app.js:6839 | `liveDrawerRow` | | | | | unread |
| IM-1439 | public/inventory-master/app.js:6844 | `openLiveDrawer` | | | | | unread |
| IM-1440 | public/inventory-master/app.js:6901 | `liveExportCsv` | | | | | unread |
| IM-1441 | public/inventory-master/app.js:6928 | `initLiveInventoryTab` | | | | | unread |
| IM-1442 | public/inventory-master/run-state-machine.js:50 | `initialState` | | | | | unread |
| IM-1443 | public/inventory-master/run-state-machine.js:69 | `normalizeError` | | | | | unread |
| IM-1444 | public/inventory-master/run-state-machine.js:84 | `freeze` | | | | | unread |
| IM-1445 | public/inventory-master/run-state-machine.js:85 | `reject` | | | | | unread |
| IM-1446 | public/inventory-master/run-state-machine.js:94 | `reduce` | | | | | unread |
| IM-1447 | public/inventory-master/run-state-machine.js:227 | `isOperationActive` | | | | | unread |
| IM-1448 | public/inventory-master/run-state-machine.js:228 | `activeRunId` | | | | | unread |
| IM-1449 | public/inventory-master/run-state-machine.js:229 | `ownsOperation` | | | | | unread |
| IM-1450 | public/inventory-master/run-state-machine.js:230 | `canStartSync` | | | | | unread |
| IM-1451 | public/inventory-master/run-state-machine.js:231 | `canRetry` | | | | | unread |
| IM-1452 | public/inventory-master/run-state-machine.js:232 | `canOpenStep2` | | | | | unread |
| IM-1453 | public/inventory-master/run-state-machine.js:233 | `canEvaluateCoverage` | | | | | unread |
| IM-1454 | public/inventory-master/run-state-machine.js:234 | `canGenerate` | | | | | unread |
| IM-1455 | public/inventory-master/run-state-machine.js:235 | `restorableRun` | | | | | unread |
| IM-1456 | public/inventory-master/run-state-machine.js:236 | `visibleError` | | | | | unread |
| IM-1457 | public/inventory-master/run-state-machine.js:237 | `sourceProgress` | | | | | unread |
| IM-1458 | public/inventory-master/run-state-machine.js:239 | `currentProgress` | | | | | unread |
| IM-1459 | public/inventory-master/run-state-machine.js:252 | `navigationAvailability` | | | | | unread |
| IM-1460 | public/inventory-master/run-state-machine.js:266 | `create` | | | | | unread |
| IM-1461 | public/inventory-master/source-authority.js:26 | `source` | | | | | unread |
| IM-1462 | public/inventory-master/source-authority.js:47 | `normalizeSourceId` | | | | | unread |
| IM-1463 | public/inventory-master/source-authority.js:54 | `getSource` | | | | | unread |
| IM-1464 | public/inventory-master/source-authority.js:59 | `listSources` | | | | | unread |
| IM-1465 | public/inventory-master/source-authority.js:61 | `integrationMode` | | | | | unread |
| IM-1466 | public/inventory-master/source-authority.js:66 | `operationalStatus` | | | | | unread |
| IM-1467 | public/inventory-master/source-authority.js:83 | `freshnessStatus` | | | | | unread |
| IM-1468 | public/inventory-master/source-authority.js:88 | `projectSourceStatus` | | | | | unread |
| IM-1469 | public/inventory-master/source-authority.js:111 | `sourceSettingsEntry` | | | | | unread |
| IM-1470 | public/inventory-master/source-authority.js:116 | `isEnabledForRun` | | | | | unread |
| IM-1471 | public/inventory-master/source-authority.js:121 | `capabilities` | | | | | unread |
| IM-1472 | public/inventory-master/view-state.js:16 | `initialState` | | | | | unread |
| IM-1473 | public/inventory-master/view-state.js:20 | `optionalKey` | | | | | unread |
| IM-1474 | public/inventory-master/view-state.js:24 | `transition` | | | | | unread |
| IM-1475 | test/inventory-audit-fix-b-run-state.test.js:14 | `toCoverageReady` | | | | | unread |
| IM-1476 | test/inventory-audit-fix-c-required-notes.test.js:15 | `block` | | | | | unread |
| IM-1477 | test/inventory-audit-fix-d-reporting-config.test.js:17 | `samplePayload` | | | | | unread |
| IM-1478 | test/inventory-background-sync.test.js:14 | `extract` | | | | | unread |
| IM-1479 | test/inventory-background-sync.test.js:38 | `loadAwait` | | | | | unread |
| IM-1480 | test/inventory-batch1-fixes.test.js:18 | `request` | | | | | unread |
| IM-1481 | test/inventory-batch1-fixes.test.js:28 | `snapshotWith` | | | | | unread |
| IM-1482 | test/inventory-batch3-fixes.test.js:31 | `defenderClient` | | | | | unread |
| IM-1483 | test/inventory-batch3-fixes.test.js:67 | `send` | | | | | unread |
| IM-1484 | test/inventory-defender-coverage.test.js:10 | `machine` | | | | | unread |
| IM-1485 | test/inventory-defender-linux.test.js:14 | `machine` | | | | | unread |
| IM-1486 | test/inventory-greenbone-results-pagination.test.js:15 | `fakeGvmdSession` | | | | | unread |
| IM-1487 | test/inventory-greenbone-results-pagination.test.js:20 | `send` | | | | | unread |
| IM-1488 | test/inventory-greenbone-results-pagination.test.js:62 | `send` | | | | | unread |
| IM-1489 | test/inventory-lot4.test.js:26 | `sophosClient` | | | | | unread |
| IM-1490 | test/inventory-lot4.test.js:38 | `device` | | | | | unread |
| IM-1491 | test/inventory-lot4.test.js:96 | `rows` | | | | | unread |
| IM-1492 | test/inventory-lot4.test.js:103 | `snapshot` | | | | | unread |
| IM-1493 | test/inventory-lot4.test.js:113 | `evaluate` | | | | | unread |
| IM-1494 | test/inventory-lot4.test.js:164 | `lifecycleDb` | | | | | unread |
| IM-1495 | test/inventory-lot4.test.js:174 | `deep` | | | | | unread |
| IM-1496 | test/inventory-lot4.test.js:175 | `light` | | | | | unread |
| IM-1497 | test/inventory-lot4.test.js:210 | `inventoryRun` | | | | | unread |
| IM-1498 | test/inventory-lot9.test.js:36 | `clientFunction` | | | | | unread |
| IM-1499 | test/inventory-lot9.test.js:43 | `tempDir` | | | | | unread |
| IM-1500 | test/inventory-lot9.test.js:49 | `writeFile` | | | | | unread |
| IM-1501 | test/inventory-lot9.test.js:73 | `row` | | | | | unread |
| IM-1502 | test/inventory-lot9.test.js:124 | `evaluation` | | | | | unread |
| IM-1503 | test/inventory-lot9.test.js:143 | `findingsDb` | | | | | unread |
| IM-1504 | test/inventory-lot9.test.js:191 | `historyDb` | | | | | unread |
| IM-1505 | test/inventory-lot9.test.js:199 | `save` | | | | | unread |
| IM-1506 | test/inventory-lot9.test.js:212 | `startApp` | | | | | unread |
| IM-1507 | test/inventory-lot9.test.js:222 | `post` | | | | | unread |
| IM-1508 | test/inventory-lot9.test.js:277 | `fetchEnabledComputers` | | | | | unread |
| IM-1509 | test/inventory-lot9.test.js:356 | `file` | | | | | unread |
| IM-1510 | test/inventory-manageengine-errors.test.js:10 | `page` | | | | | unread |
| IM-1511 | test/inventory-manageengine-errors.test.js:13 | `refuseSom` | | | | | unread |
| IM-1512 | test/inventory-master-live-run-workflow.test.js:54 | `extractFunction` | | | | | unread |
| IM-1513 | test/inventory-master-live-run-workflow.test.js:76 | `extractConst` | | | | | unread |
| IM-1514 | test/inventory-master-live-run-workflow.test.js:108 | `makeStubEl` | | | | | unread |
| IM-1515 | test/inventory-master-live-run-workflow.test.js:114 | `toggle` | | | | | unread |
| IM-1516 | test/inventory-master-live-run-workflow.test.js:136 | `buildWorkflowContext` | | | | | unread |
| IM-1517 | test/inventory-master-live-run-workflow.test.js:191 | `showInventoryAlert` | | | | | unread |
| IM-1518 | test/inventory-master-live-run-workflow.test.js:237 | `runIn` | | | | | unread |
| IM-1519 | test/inventory-master-live-run-workflow.test.js:242 | `runAsyncIn` | | | | | unread |
| IM-1520 | test/inventory-master-live-run-workflow.test.js:246 | `allLiveSourceSettings` | | | | | unread |
| IM-1521 | test/inventory-master-live-run-workflow.test.js:258 | `allManualSourceSettings` | | | | | unread |
| IM-1522 | test/inventory-master-live-run-workflow.test.js:270 | `allLiveSuccessSources` | | | | | unread |
| IM-1523 | test/inventory-master.test.js:51 | `uploadFolder` | | | | | unread |
| IM-1524 | test/inventory-master.test.js:85 | `writeCsv` | | | | | unread |
| IM-1525 | test/inventory-master.test.js:86 | `escape` | | | | | unread |
| IM-1526 | test/inventory-master.test.js:97 | `textValue` | | | | | unread |
| IM-1527 | test/inventory-master.test.js:103 | `countColumnValues` | | | | | unread |
| IM-1528 | test/inventory-master.test.js:114 | `workbookContract` | | | | | unread |
| IM-1529 | test/inventory-master.test.js:685 | `intuneMixedFleetClient` | | | | | unread |
| IM-1530 | test/inventory-master.test.js:860 | `search` | | | | | unread |
| IM-1531 | test/inventory-master.test.js:1407 | `mdrFixture` | | | | | unread |
| IM-1532 | test/inventory-master.test.js:1532 | `defectBFixture` | | | | | unread |
| IM-1533 | test/inventory-master.test.js:1562 | `thirdUnrelatedAssetRows` | | | | | unread |
| IM-1534 | test/inventory-master.test.js:1570 | `runDefectBFixture` | | | | | unread |
| IM-1535 | test/inventory-master.test.js:1582 | `idx` | | | | | unread |
| IM-1536 | test/inventory-master.test.js:2127 | `probe` | | | | | unread |
| IM-1537 | test/inventory-master.test.js:2206 | `device` | | | | | unread |
| IM-1538 | test/inventory-master.test.js:2245 | `probe` | | | | | unread |
| IM-1539 | test/inventory-master.test.js:2250 | `sync` | | | | | unread |
| IM-1540 | test/inventory-master.test.js:2304 | `defenderMachineFixtures` | | | | | unread |
| IM-1541 | test/inventory-master.test.js:2317 | `defenderClientWithFixtures` | | | | | unread |
| IM-1542 | test/inventory-master.test.js:2393 | `sync` | | | | | unread |
| IM-1543 | test/inventory-master.test.js:2728 | `startInventoryApp` | | | | | unread |
| IM-1544 | test/inventory-master.test.js:2751 | `testConnection` | | | | | unread |
| IM-1545 | test/inventory-master.test.js:2755 | `fetchEnabledComputers` | | | | | unread |
| IM-1546 | test/inventory-master.test.js:2821 | `probe` | | | | | unread |
| IM-1547 | test/inventory-master.test.js:2827 | `sync` | | | | | unread |
| IM-1548 | test/inventory-master.test.js:2963 | `probe` | | | | | unread |
| IM-1549 | test/inventory-master.test.js:2966 | `sync` | | | | | unread |
| IM-1550 | test/inventory-master.test.js:3077 | `sync` | | | | | unread |
| IM-1551 | test/inventory-master.test.js:3472 | `send` | | | | | unread |
| IM-1552 | test/inventory-master.test.js:3543 | `fakeGreenboneSession` | | | | | unread |
| IM-1553 | test/inventory-master.test.js:3547 | `send` | | | | | unread |
| IM-1554 | test/inventory-master.test.js:3570 | `connect` | | | | | unread |
| IM-1555 | test/inventory-master.test.js:3583 | `connect` | | | | | unread |
| IM-1556 | test/inventory-master.test.js:3604 | `connect` | | | | | unread |
| IM-1557 | test/inventory-master.test.js:3616 | `connect` | | | | | unread |
| IM-1558 | test/inventory-master.test.js:3624 | `connect` | | | | | unread |
| IM-1559 | test/inventory-master.test.js:3654 | `connect` | | | | | unread |
| IM-1560 | test/inventory-master.test.js:3667 | `connect` | | | | | unread |
| IM-1561 | test/inventory-master.test.js:3682 | `connect` | | | | | unread |
| IM-1562 | test/inventory-master.test.js:3691 | `connect` | | | | | unread |
| IM-1563 | test/inventory-master.test.js:3711 | `fakeSshClient` | | | | | unread |
| IM-1564 | test/inventory-master.test.js:3796 | `ClientFactory` | | | | | unread |
| IM-1565 | test/inventory-master.test.js:3815 | `ClientFactory` | | | | | unread |
| IM-1566 | test/inventory-master.test.js:3890 | `connect` | | | | | unread |
| IM-1567 | test/inventory-master.test.js:3902 | `fakeGreenboneProvider` | | | | | unread |
| IM-1568 | test/inventory-master.test.js:3906 | `testConnection` | | | | | unread |
| IM-1569 | test/inventory-master.test.js:3911 | `sync` | | | | | unread |
| IM-1570 | test/inventory-master.test.js:4200 | `stripComments` | | | | | unread |
| IM-1571 | test/inventory-master.test.js:4430 | `probe` | | | | | unread |
| IM-1572 | test/inventory-master.test.js:4458 | `probe` | | | | | unread |
| IM-1573 | test/inventory-master.test.js:4466 | `sync` | | | | | unread |
| IM-1574 | test/inventory-master.test.js:4547 | `file` | | | | | unread |
| IM-1575 | test/inventory-master.test.js:4599 | `file` | | | | | unread |
| IM-1576 | test/inventory-master.test.js:4669 | `file` | | | | | unread |
| IM-1577 | test/inventory-master.test.js:4726 | `file` | | | | | unread |
| IM-1578 | test/inventory-master.test.js:4775 | `file` | | | | | unread |
| IM-1579 | test/inventory-master.test.js:4812 | `file` | | | | | unread |
| IM-1580 | test/inventory-master.test.js:4849 | `file` | | | | | unread |
| IM-1581 | test/inventory-master.test.js:4850 | `requestFor` | | | | | unread |
| IM-1582 | test/inventory-master.test.js:4855 | `generate` | | | | | unread |
| IM-1583 | test/inventory-master.test.js:5045 | `file` | | | | | unread |
| IM-1584 | test/inventory-master.test.js:5097 | `file` | | | | | unread |
| IM-1585 | test/inventory-master.test.js:5183 | `file` | | | | | unread |
| IM-1586 | test/inventory-master.test.js:5225 | `file` | | | | | unread |
| IM-1587 | test/inventory-master.test.js:5287 | `file` | | | | | unread |
| IM-1588 | test/inventory-master.test.js:5312 | `uploadAndGenerateFixture` | | | | | unread |
| IM-1589 | test/inventory-master.test.js:5328 | `byName` | | | | | unread |
| IM-1590 | test/inventory-master.test.js:5344 | `waitJobDone` | | | | | unread |
| IM-1591 | test/inventory-master.test.js:5367 | `sync` | | | | | unread |
| IM-1592 | test/inventory-master.test.js:5402 | `file` | | | | | unread |
| IM-1593 | test/inventory-master.test.js:5434 | `sync` | | | | | unread |
| IM-1594 | test/inventory-master.test.js:5463 | `file` | | | | | unread |
| IM-1595 | test/inventory-master.test.js:5562 | `byName` | | | | | unread |
| IM-1596 | test/inventory-master.test.js:5702 | `byName` | | | | | unread |
| IM-1597 | test/inventory-master.test.js:6304 | `walk` | | | | | unread |
| IM-1598 | test/inventory-master.test.js:6334 | `walk` | | | | | unread |
| IM-1599 | test/inventory-master.test.js:7176 | `buildSophosNoiseScenario` | | | | | unread |
| IM-1600 | test/inventory-master.test.js:7271 | `buildVANoiseScenario` | | | | | unread |
| IM-1601 | test/inventory-master.test.js:7444 | `value` | | | | | unread |
| IM-1602 | test/inventory-master.test.js:7598 | `names` | | | | | unread |
| IM-1603 | test/inventory-master.test.js:7772 | `buildCard` | | | | | unread |
| IM-1604 | test/inventory-master.test.js:7840 | `vmSliceRequiredHelpers` | | | | | unread |
| IM-1605 | test/inventory-master.test.js:7860 | `vmSliceCollectCoveragePolicy` | | | | | unread |
| IM-1606 | test/inventory-master.test.js:7952 | `runProgress` | | | | | unread |
| IM-1607 | test/inventory-master.test.js:8231 | `makeFakeRequiredCard` | | | | | unread |
| IM-1608 | test/inventory-master.test.js:8244 | `makeFakeRequiredGroup` | | | | | unread |
| IM-1609 | test/inventory-master.test.js:8272 | `querySelector` | | | | | unread |
| IM-1610 | test/inventory-master.test.js:8278 | `querySelectorAll` | | | | | unread |
| IM-1611 | test/inventory-master.test.js:8292 | `noteComplete` | | | | | unread |
| IM-1612 | test/inventory-master.test.js:8532 | `$` | | | | | unread |
| IM-1613 | test/inventory-master.test.js:8533 | `hide` | | | | | unread |
| IM-1614 | test/inventory-master.test.js:8534 | `escHtml` | | | | | unread |
| IM-1615 | test/inventory-master.test.js:8535 | `sourceStatusFor` | | | | | unread |
| IM-1616 | test/inventory-master.test.js:8559 | `buildHarness` | | | | | unread |
| IM-1617 | test/inventory-master.test.js:8565 | `$` | | | | | unread |
| IM-1618 | test/inventory-master.test.js:8566 | `hide` | | | | | unread |
| IM-1619 | test/inventory-master.test.js:8567 | `escHtml` | | | | | unread |
| IM-1620 | test/inventory-master.test.js:8569 | `sourceStatusFor` | | | | | unread |
| IM-1621 | test/inventory-master.test.js:8884 | `llRecordFixtures` | | | | | unread |
| IM-1622 | test/inventory-master.test.js:9109 | `sync` | | | | | unread |
| IM-1623 | test/inventory-master.test.js:9141 | `file` | | | | | unread |
| IM-1624 | test/inventory-master.test.js:9200 | `file` | | | | | unread |
| IM-1625 | test/inventory-master.test.js:9410 | `fetchEnabledComputers` | | | | | unread |
| IM-1626 | test/inventory-master.test.js:9460 | `fetchEnabledComputers` | | | | | unread |
| IM-1627 | test/inventory-master.test.js:9513 | `file` | | | | | unread |
| IM-1628 | test/inventory-master.test.js:9625 | `file` | | | | | unread |
| IM-1629 | test/inventory-master.test.js:9727 | `file` | | | | | unread |
| IM-1630 | test/inventory-master.test.js:9793 | `file` | | | | | unread |
| IM-1631 | test/inventory-master.test.js:9835 | `createInventoryModalVm` | | | | | unread |
| IM-1632 | test/inventory-master.test.js:9845 | `toggle` | | | | | unread |
| IM-1633 | test/inventory-master.test.js:9869 | `dispatch` | | | | | unread |
| IM-1634 | test/inventory-master.test.js:9874 | `querySelectorAll` | | | | | unread |
| IM-1635 | test/inventory-master.test.js:10134 | `file` | | | | | unread |
| IM-1636 | test/inventory-master.test.js:10171 | `coverageMapping` | | | | | unread |
| IM-1637 | test/inventory-master.test.js:10187 | `buildManualUploadFormData` | | | | | unread |
| IM-1638 | test/inventory-master.test.js:10201 | `uploadManualDevicesAndBuildAssignments` | | | | | unread |
| IM-1639 | test/inventory-master.test.js:10204 | `file` | | | | | unread |
| IM-1640 | test/inventory-master.test.js:10212 | `saveGreenboneLiveConfigAndPassword` | | | | | unread |
| IM-1641 | test/inventory-note-lifecycle.test.js:11 | `daysAgo` | | | | | unread |
| IM-1642 | test/inventory-note-lifecycle.test.js:19 | `itemWithNote` | | | | | unread |
| IM-1643 | test/inventory-note-lifecycle.test.js:53 | `mk` | | | | | unread |
| IM-1644 | test/inventory-phase11-ux-hardening.test.js:17 | `block` | | | | | unread |
| IM-1645 | test/inventory-phase11c-ui-unification.test.js:18 | `block` | | | | | unread |
| IM-1646 | test/inventory-phase11d-admin-safe-landing.test.js:22 | `evaluateAdminState` | | | | | unread |
| IM-1647 | test/inventory-phase11d-admin-safe-landing.test.js:59 | `querySelectorAll` | | | | | unread |
| IM-1648 | test/inventory-release-7019.test.js:15 | `useTemporaryStore` | | | | | unread |
| IM-1649 | test/inventory-release-7019.test.js:21 | `insertFinding` | | | | | unread |
| IM-1650 | test/inventory-release-7019.test.js:32 | `startApp` | | | | | unread |
| IM-1651 | test/inventory-release-7019.test.js:42 | `scenario` | | | | | unread |
| IM-1652 | test/inventory-release-7019.test.js:48 | `post` | | | | | unread |
| IM-1653 | test/inventory-vulnerability-analytics-phase14.test.js:15 | `tempDb` | | | | | unread |
| IM-1654 | test/inventory-vulnerability-analytics-phase14.test.js:20 | `resetStores` | | | | | unread |
| IM-1655 | test/inventory-vulnerability-analytics-phase14.test.js:26 | `cleanupStores` | | | | | unread |
| IM-1656 | test/inventory-vulnerability-analytics-phase14.test.js:32 | `coverageAsset` | | | | | unread |
| IM-1657 | test/inventory-vulnerability-analytics-phase14.test.js:53 | `saveCoverageRun` | | | | | unread |
| IM-1658 | test/inventory-vulnerability-analytics-phase14.test.js:70 | `insertFinding` | | | | | unread |
| IM-1659 | test/inventory-vulnerability-analytics-phase14.test.js:122 | `insertEvent` | | | | | unread |
| IM-1660 | test/inventory-vulnerability-assignment-phase9.test.js:20 | `insertFinding` | | | | | unread |
| IM-1661 | test/inventory-vulnerability-assignment-phase9.test.js:35 | `useTemporaryStore` | | | | | unread |
| IM-1662 | test/inventory-vulnerability-assignment-phase9.test.js:151 | `startApp` | | | | | unread |
| IM-1663 | test/inventory-vulnerability-assignment-phase9.test.js:172 | `request` | | | | | unread |
| IM-1664 | test/inventory-vulnerability-coverage-phase4c.test.js:9 | `makeAsset` | | | | | unread |
| IM-1665 | test/inventory-vulnerability-coverage-phase4c.test.js:21 | `makeTask` | | | | | unread |
| IM-1666 | test/inventory-vulnerability-coverage-phase4c.test.js:32 | `makeTarget` | | | | | unread |
| IM-1667 | test/inventory-vulnerability-coverage-phase4c.test.js:42 | `makeReport` | | | | | unread |
| IM-1668 | test/inventory-vulnerability-coverage-phase4c.test.js:56 | `makeSnapshot` | | | | | unread |
| IM-1669 | test/inventory-vulnerability-coverage-phase4c.test.js:67 | `makeMapping` | | | | | unread |
| IM-1670 | test/inventory-vulnerability-coverage-phase4c.test.js:78 | `masterRowFor` | | | | | unread |
| IM-1671 | test/inventory-vulnerability-coverage-phase4c.test.js:81 | `debugRowFor` | | | | | unread |
| IM-1672 | test/inventory-vulnerability-coverage-phase4c.test.js:85 | `serverAsset` | | | | | unread |
| IM-1673 | test/inventory-vulnerability-coverage-phase4c.test.js:96 | `networkRow` | | | | | unread |
| IM-1674 | test/inventory-vulnerability-coverage-phase4c.test.js:100 | `mappings` | | | | | unread |
| IM-1675 | test/inventory-vulnerability-coverage-phase4d.test.js:9 | `asset` | | | | | unread |
| IM-1676 | test/inventory-vulnerability-coverage-phase4d.test.js:21 | `task` | | | | | unread |
| IM-1677 | test/inventory-vulnerability-coverage-phase4d.test.js:32 | `target` | | | | | unread |
| IM-1678 | test/inventory-vulnerability-coverage-phase4d.test.js:42 | `report` | | | | | unread |
| IM-1679 | test/inventory-vulnerability-coverage-phase4d.test.js:56 | `snapshot` | | | | | unread |
| IM-1680 | test/inventory-vulnerability-coverage-phase4d.test.js:68 | `mapping` | | | | | unread |
| IM-1681 | test/inventory-vulnerability-coverage-phase4d.test.js:79 | `result` | | | | | unread |
| IM-1682 | test/inventory-vulnerability-coverage-workspace.test.js:44 | `makeStubEl` | | | | | unread |
| IM-1683 | test/inventory-vulnerability-coverage-workspace.test.js:50 | `toggle` | | | | | unread |
| IM-1684 | test/inventory-vulnerability-coverage-workspace.test.js:72 | `buildCovContext` | | | | | unread |
| IM-1685 | test/inventory-vulnerability-coverage-workspace.test.js:91 | `escHtml` | | | | | unread |
| IM-1686 | test/inventory-vulnerability-coverage-workspace.test.js:97 | `sourceHealthState` | | | | | unread |
| IM-1687 | test/inventory-vulnerability-coverage-workspace.test.js:121 | `runIn` | | | | | unread |
| IM-1688 | test/inventory-vulnerability-coverage-workspace.test.js:132 | `makeScannedFindingsAsset` | | | | | unread |
| IM-1689 | test/inventory-vulnerability-coverage-workspace.test.js:150 | `makeNotTargetedAsset` | | | | | unread |
| IM-1690 | test/inventory-vulnerability-coverage-workspace.test.js:163 | `makeNotReachedAsset` | | | | | unread |
| IM-1691 | test/inventory-vulnerability-coverage-workspace.test.js:177 | `makeMatchReviewAmbiguousAsset` | | | | | unread |
| IM-1692 | test/inventory-vulnerability-coverage-workspace.test.js:192 | `makeScanIncompleteAsset` | | | | | unread |
| IM-1693 | test/inventory-vulnerability-coverage-workspace.test.js:206 | `makeCleanAsset` | | | | | unread |
| IM-1694 | test/inventory-vulnerability-coverage-workspace.test.js:222 | `makeEvaluation` | | | | | unread |
| IM-1695 | test/inventory-vulnerability-coverage-workspace.test.js:669 | `makeWorkspaceEls` | | | | | unread |
| IM-1696 | test/inventory-vulnerability-coverage.test.js:26 | `fixtureResultUuid` | | | | | unread |
| IM-1697 | test/inventory-vulnerability-coverage.test.js:32 | `classificationResult` | | | | | unread |
| IM-1698 | test/inventory-vulnerability-coverage.test.js:38 | `makeAsset` | | | | | unread |
| IM-1699 | test/inventory-vulnerability-coverage.test.js:50 | `makeTask` | | | | | unread |
| IM-1700 | test/inventory-vulnerability-coverage.test.js:63 | `makeTarget` | | | | | unread |
| IM-1701 | test/inventory-vulnerability-coverage.test.js:74 | `makeReport` | | | | | unread |
| IM-1702 | test/inventory-vulnerability-coverage.test.js:88 | `makeSnapshot` | | | | | unread |
| IM-1703 | test/inventory-vulnerability-coverage.test.js:104 | `makeMapping` | | | | | unread |
| IM-1704 | test/inventory-vulnerability-coverage.test.js:116 | `masterRowFor` | | | | | unread |
| IM-1705 | test/inventory-vulnerability-coverage.test.js:119 | `debugRowFor` | | | | | unread |
| IM-1706 | test/inventory-vulnerability-coverage.test.js:837 | `evaluate` | | | | | unread |
| IM-1707 | test/inventory-vulnerability-coverage.test.js:1223 | `makeLogResults` | | | | | unread |
| IM-1708 | test/inventory-vulnerability-exception-policy.test.js:13 | `asset` | | | | | unread |
| IM-1709 | test/inventory-vulnerability-final-audit.test.js:15 | `seedFinding` | | | | | unread |
| IM-1710 | test/inventory-vulnerability-lifecycle-phase5.test.js:13 | `asset` | | | | | unread |
| IM-1711 | test/inventory-vulnerability-lifecycle-phase5.test.js:24 | `evaluation` | | | | | unread |
| IM-1712 | test/inventory-vulnerability-lifecycle.test.js:18 | `hash` | | | | | unread |
| IM-1713 | test/inventory-vulnerability-lifecycle.test.js:24 | `renderData` | | | | | unread |
| IM-1714 | test/inventory-vulnerability-lifecycle.test.js:26 | `assertPreserved` | | | | | unread |
| IM-1715 | test/inventory-vulnerability-lifecycle.test.js:32 | `insertFinding` | | | | | unread |
| IM-1716 | test/inventory-vulnerability-network-projection.test.js:15 | `asset` | | | | | unread |
| IM-1717 | test/inventory-vulnerability-network-projection.test.js:31 | `evaluation` | | | | | unread |
| IM-1718 | test/inventory-vulnerability-notes-reporting.test.js:43 | `perAssetRow` | | | | | unread |
| IM-1719 | test/inventory-vulnerability-notes-reporting.test.js:59 | `coverageEvaluation` | | | | | unread |
| IM-1720 | test/inventory-vulnerability-notes-reporting.test.js:73 | `fixtureFilePaths` | | | | | unread |
| IM-1721 | test/inventory-vulnerability-notes-reporting.test.js:82 | `fixtureSourceOpts` | | | | | unread |
| IM-1722 | test/inventory-vulnerability-notes-reporting.test.js:97 | `writeAndReopenWorkbook` | | | | | unread |
| IM-1723 | test/inventory-vulnerability-operations-phase10.test.js:18 | `useTemporaryStore` | | | | | unread |
| IM-1724 | test/inventory-vulnerability-operations-phase10.test.js:24 | `insertFinding` | | | | | unread |
| IM-1725 | test/inventory-vulnerability-operations-phase10.test.js:152 | `startApp` | | | | | unread |
| IM-1726 | test/inventory-vulnerability-operations-phase10.test.js:160 | `post` | | | | | unread |
| IM-1727 | test/inventory-vulnerability-operations-phase10.test.js:212 | `masterRowFor` | | | | | unread |
| IM-1728 | test/inventory-vulnerability-operations-phase10.test.js:219 | `debugRowFor` | | | | | unread |
| IM-1729 | test/inventory-vulnerability-policy-automation-phase11.test.js:23 | `useTemporaryStore` | | | | | unread |
| IM-1730 | test/inventory-vulnerability-policy-automation-phase11.test.js:30 | `insertFinding` | | | | | unread |
| IM-1731 | test/inventory-vulnerability-policy-automation-phase11.test.js:39 | `policyInput` | | | | | unread |
| IM-1732 | test/inventory-vulnerability-policy-automation-phase11.test.js:43 | `createAndEnable` | | | | | unread |
| IM-1733 | test/inventory-vulnerability-policy-automation-phase11.test.js:90 | `make` | | | | | unread |
| IM-1734 | test/inventory-vulnerability-policy-automation-phase11.test.js:187 | `startApp` | | | | | unread |
| IM-1735 | test/inventory-vulnerability-policy-automation-phase11.test.js:193 | `request` | | | | | unread |
| IM-1736 | test/inventory-vulnerability-workbook-metadata.test.js:17 | `sourceRun` | | | | | unread |
| IM-1737 | test/inventory-vulnerability-workbook-metadata.test.js:21 | `coverage` | | | | | unread |
