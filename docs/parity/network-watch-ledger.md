# Function ledger: NW

Process: docs/process/PORTING.md. Verify with `node tools/ledger.mjs check <this file>`.

## Files

| File | Lines | Read ranges | State |
|---|---|---|---|
| routes/librenms.js | 807 | 1-807 | read |
| routes/networkWatch.js | 97 | 1-97 | read |
| utils/librenmsClient.js | 120 | 1-120 | read |
| utils/networkWatchAssessment.js | 263 | 1-263 | read |
| utils/networkWatchScope.js | 225 | 1-225 | read |
| utils/networkWatchStore.js | 103 | 1-103 | read |
| utils/pingHistoryStore.js | 64 | 1-64 | read |
| utils/heartbeat.js | 50 | 1-50 | read |
| test/network-watch.test.js | 200 | 1-200 | read |

## Functions

| ID | V7 (file:line) | What it does | Decision | Approved | V8 | Test | Status |
|---|---|---|---|---|---|---|---|
| NW-001 | routes/librenms.js:45 | `clearCache`: vacía la copia de 60 segundos de la lectura de energía; V8 guarda cada comprobación en la base y no usa copia en memoria | drop | eng |  |  | dropped |
| NW-002 | routes/librenms.js:50 | `nowISO`: fecha actual en texto; V8 usa Date | drop | eng |  |  | dropped |
| NW-003 | routes/librenms.js:53 | `unavailableError`: error "LibreNMS no se pudo consultar, no se verificó la energía"; V8 lo distingue por causa (sin conexión, sin autorización, certificado, respuesta mala) | improve | eng | modules/network-watch/src/librenms.ts:10 |  | implemented |
| NW-004 | routes/librenms.js:63 | `libFetch`: pide JSON a LibreNMS con el token sin devolverlo al navegador | keep | eng | modules/network-watch/src/librenms.ts:23 |  | implemented |
| NW-005 | routes/librenms.js:68 | `batchAll`: consulta de ocho en ocho los sensores que faltan | keep | eng | modules/network-watch/src/power.ts:141 |  | implemented |
| NW-006 | routes/librenms.js:79 | `extractGroupDevices`: encuentra los equipos del grupo sea cual sea la forma de la respuesta | keep | eng | modules/network-watch/src/power.ts:24 |  | implemented |
| NW-007 | routes/librenms.js:96 | `extractFirstSensor`: toma el primer sensor de la respuesta | keep | eng | modules/network-watch/src/power.ts:31 |  | implemented |
| NW-008 | routes/librenms.js:109 | `readingTime`: hora de la lectura: la más reciente entre la del sensor y la última consulta al equipo | keep | eng | modules/network-watch/src/power.ts:43 |  | implemented |
| NW-009 | routes/librenms.js:110 | `time`: hora de la lectura: la más reciente entre la del sensor y la última consulta al equipo | keep | eng | modules/network-watch/src/power.ts:43 |  | implemented |
| NW-010 | routes/librenms.js:116 | `isSensorStale`: lectura vieja si pasa del umbral (V7 15 minutos por variable de entorno; V8 es un ajuste por organización) | keep | eng | modules/network-watch/src/power.ts:52 |  | implemented |
| NW-011 | routes/librenms.js:124 | `calcSensorStatus`: estado con los límites de LibreNMS: crítico, advertencia, viejo, sin sensor | keep | eng | modules/network-watch/src/power.ts:52 |  | implemented |
| NW-012 | routes/librenms.js:145 | `sensorDirection`: dirección alta o baja del límite cruzado | keep | eng | modules/network-watch/src/power.ts:60 |  | implemented |
| NW-013 | routes/librenms.js:169 | `describeCondition`: texto de la condición ("Critical high", "Device down", "Dead battery"); V8 guarda estado y dirección y la pantalla lo traduce a inglés y español | improve | eng | modules/network-watch/src/model.ts:117 |  | implemented |
| NW-014 | routes/librenms.js:181 | `getDeviceLocation`: ubicación del equipo como texto u objeto | keep | eng | modules/network-watch/src/power.ts:68 |  | implemented |
| NW-015 | routes/librenms.js:189 | `getDeviceLastUpdate`: última actividad del equipo (consulta, ping o descubrimiento) | keep | eng | modules/network-watch/src/power.ts:160 |  | implemented |
| NW-016 | routes/librenms.js:195 | `isDeviceUp`: equipo activo y alcanzable; V8 solo necesita saber si está caído | drop | eng |  |  | dropped |
| NW-017 | routes/librenms.js:203 | `isDeviceDown`: equipo caído: estado falso, 0 o deshabilitado | keep | eng | modules/network-watch/src/power.ts:161 |  | implemented |
| NW-018 | routes/librenms.js:213 | `fetchSensorList`: pide la lista de sensores de un equipo y luego el valor de uno | keep | eng | modules/network-watch/src/power.ts:126 |  | implemented |
| NW-019 | routes/librenms.js:219 | `fetchSensorDetail`: pide la lista de sensores de un equipo y luego el valor de uno | keep | eng | modules/network-watch/src/power.ts:126 |  | implemented |
| NW-020 | routes/librenms.js:229 | `resolveSensor`: completa un sensor que vino sin valor | keep | eng | modules/network-watch/src/power.ts:126 |  | implemented |
| NW-021 | routes/librenms.js:248 | `classifyPowerDevice`: clasifica PDU o UPS por palabras del nombre, configurables | keep | eng | modules/network-watch/src/power.ts:92 |  | implemented |
| NW-022 | routes/librenms.js:258 | `named`: busca una palabra en el texto del equipo | keep | eng | modules/network-watch/src/power.ts:94 |  | implemented |
| NW-023 | routes/librenms.js:266 | `cToF`: pasa Celsius a Fahrenheit solo para mostrar; V8 guarda Celsius y convierte en pantalla y en el informe | improve | eng | modules/network-watch/src/web/common.tsx:36 |  | implemented |
| NW-024 | routes/librenms.js:274 | `getLocation`: cuarto de comunicaciones desde el nombre (idf-04pdu-01 → IDF04) o la ubicación de LibreNMS | keep | eng | modules/network-watch/src/power.ts:68 |  | implemented |
| NW-025 | routes/librenms.js:297 | `fetchPduEnvironment`: lee grupo, equipos, sensores en bloque y por equipo, y arma PDU y UPS; V8 lo hace con una sola función sin objeto de depuración | improve | eng | modules/network-watch/src/power.ts:82 |  | implemented |
| NW-026 | routes/librenms.js:440 | `needsFallback`: detecta sensor sin valor | keep | eng | modules/network-watch/src/power.ts:40 |  | implemented |
| NW-027 | routes/librenms.js:446 | `resolveMain`: si una consulta falla no se cree que el sensor no exista: queda "no se pudo leer" | keep | eng | modules/network-watch/src/power.ts:126 |  | implemented |
| NW-028 | routes/librenms.js:503 | `hasReading`: si el bloque falló y no hay ni una lectura válida, energía no verificada | keep | eng | modules/network-watch/src/power.ts:144 |  | implemented |
| NW-029 | routes/librenms.js:511 | `buildField`: arma el campo con valor, estado y dirección | keep | eng | modules/network-watch/src/power.ts:52 |  | implemented |
| NW-030 | routes/librenms.js:526 | `buildTempField`: arma el campo con valor, estado y dirección | keep | eng | modules/network-watch/src/power.ts:52 |  | implemented |
| NW-031 | routes/librenms.js:599 | `noSensor`: distingue "sin sensor instalado" de "no se pudo leer" | keep | eng | modules/network-watch/src/power.ts:162 |  | implemented |
| NW-032 | routes/librenms.js:601 | `unread`: distingue "sin sensor instalado" de "no se pudo leer" | keep | eng | modules/network-watch/src/power.ts:162 |  | implemented |
| NW-033 | routes/librenms.js:743 | `sortKey`: ordena por ubicación y nombre | keep | eng | modules/network-watch/src/power.ts:183 |  | implemented |
| NW-034 | routes/librenms.js:768 | `GET /pdu-environment`: GET /pdu-environment con copia de 60 s y última copia vieja si falla; V8 guarda cada comprobación (cada 15 minutos o a pedido) y muestra la última, con permiso network.read | improve | eng | modules/network-watch/src/api.ts:24 |  | implemented |
| NW-035 | routes/networkWatch.js:12 | `userName`: nombre de quien actúa | keep | eng | modules/network-watch/src/api.ts:128 |  | implemented |
| NW-036 | routes/networkWatch.js:17 | `sendError`: error de la ruta con requestId; V8 devuelve códigos | improve | eng | modules/network-watch/src/api.ts:62 |  | implemented |
| NW-037 | routes/networkWatch.js:27 | `GET /assessment/current`: evaluación actual en vivo; V8 lee la última comprobación guardada y deja pedir otra | improve | eng | modules/network-watch/src/api.ts:58 |  | implemented |
| NW-038 | routes/networkWatch.js:36 | `POST /assessment/capture`: captura la evaluación con una nota del operador, inmutable y con quien la pidió; en V8 la comprobación se guarda sola y la nota va en la evidencia del checklist (libro de Checklist) | moved | eng | docs/parity/checklist-ledger.md:194 |  | moved |
| NW-039 | routes/networkWatch.js:55 | `GET /findings`: hallazgos y resumen | keep | eng | modules/network-watch/src/api.ts:24 |  | implemented |
| NW-040 | routes/networkWatch.js:64 | `GET /scope`: alcance: solo lo necesario de cada equipo (V7 ya quitaba las claves SNMP); V8 lo lista desde la última comprobación | improve | eng | modules/network-watch/src/api.ts:51 |  | implemented |
| NW-041 | routes/networkWatch.js:82 | `GET /settings`: lee los ajustes del módulo; V8 los separa en conexión y reglas | keep | eng | modules/network-watch/src/api.ts:101 |  | implemented |
| NW-042 | routes/networkWatch.js:86 | `PUT /settings`: guarda los ajustes y vacía la copia; V8 los valida y audita, y exige el token otra vez si cambia la dirección | improve | eng | modules/network-watch/src/api.ts:107 |  | implemented |
| NW-043 | utils/librenmsClient.js:14 | `normalizeBaseUrl`: normaliza la dirección; V8 la valida al guardar | improve | eng | modules/network-watch/src/model.ts:4 |  | implemented |
| NW-044 | utils/librenmsClient.js:20 | `getLibreNmsConfig`: lee dirección y token del config global o del entorno; V8 los lee por organización con el token en el almacén de secretos | improve | eng | modules/network-watch/src/check.ts:24 |  | implemented |
| NW-045 | utils/librenmsClient.js:31 | `resolveVerifyTls`: verificar el certificado: nuevas instalaciones sí, las existentes sin verificar; V8 es un ajuste explícito por organización | improve | eng | modules/network-watch/src/librenms.ts:19 |  | implemented |
| NW-046 | utils/librenmsClient.js:36 | `getLibreNmsTls`: certificado propio de la empresa además de los públicos | keep | eng | modules/network-watch/src/librenms.ts:30 |  | implemented |
| NW-047 | utils/librenmsClient.js:43 | `normalizeLibreNmsError`: conserva el código del error; V8 lo traduce a la causa | improve | eng | modules/network-watch/src/librenms.ts:55 |  | implemented |
| NW-048 | utils/librenmsClient.js:51 | `requestJson`: pide con límite de tiempo y de tamaño, sin seguir redirecciones y distinguiendo 401, certificado y respuesta mala | improve | eng | modules/network-watch/src/librenms.ts:23 |  | implemented |
| NW-049 | utils/librenmsClient.js:105 | `buildDeviceUrl`: enlace al equipo en LibreNMS | keep | eng | modules/network-watch/src/web/common.tsx:38 |  | implemented |
| NW-050 | utils/networkWatchAssessment.js:20 | `parseTime`: ayudas de fecha y de texto de estado; V8 usa el estado y la pantalla lo traduce | drop | eng |  |  | dropped |
| NW-051 | utils/networkWatchAssessment.js:26 | `labelStatus`: ayudas de fecha y de texto de estado; V8 usa el estado y la pantalla lo traduce | drop | eng |  |  | dropped |
| NW-052 | utils/networkWatchAssessment.js:30 | `sanitizeOperatorNote`: limpia la nota del operador (500 caracteres, una línea); pasa al libro de Checklist | moved | eng | docs/parity/checklist-ledger.md:194 |  | moved |
| NW-053 | utils/networkWatchAssessment.js:38 | `findingId`: identificador de hallazgo con SHA-1 del equipo y estado; V8 identifica el hallazgo por equipo y estado | drop | eng |  |  | dropped |
| NW-054 | utils/networkWatchAssessment.js:42 | `isStale`: un equipo sin consulta reciente según el umbral de minutos es "sin datos recientes" | keep | eng | modules/network-watch/src/assess.ts:21 |  | implemented |
| NW-055 | utils/networkWatchAssessment.js:48 | `appendNote`: añade la nota del operador al texto del resultado; pasa al libro de Checklist | moved | eng | docs/parity/checklist-ledger.md:194 |  | moved |
| NW-056 | utils/networkWatchAssessment.js:55 | `buildResultText`: texto de resultado para el checklist ("Network healthy. N switches/firewalls assessed..."); V8 lo arma en la evidencia | improve | eng | modules/network-watch/src/evidence.ts:59 |  | implemented |
| NW-057 | utils/networkWatchAssessment.js:66 | `buildPdfConclusion`: conclusión para el PDF; V8 usa las líneas de evidencia en el informe del checklist | improve | eng | modules/network-watch/src/evidence.ts:60 |  | implemented |
| NW-058 | utils/networkWatchAssessment.js:78 | `buildUnavailableAssessment`: evaluación "no verificable" cuando LibreNMS falla o no hay alcance; V8 la guarda con la causa | improve | eng | modules/network-watch/src/assess.ts:6 |  | implemented |
| NW-059 | utils/networkWatchAssessment.js:113 | `buildCurrentAssessment`: evalúa cada equipo en vigilancia: caído, sin datos recientes o disponibilidad baja | keep | eng | modules/network-watch/src/assess.ts:10 |  | implemented |
| NW-060 | utils/networkWatchAssessment.js:245 | `captureAssessment`: captura inmutable con quien la pidió; V8 guarda cada comprobación con quien la pidió y la evidencia del checklist se guarda con el envío | moved | eng | docs/parity/checklist-ledger.md:194 |  | moved |
| NW-061 | utils/networkWatchScope.js:5 | `boolishDown`: interpreta estado caído y verdadero de LibreNMS | keep | eng | modules/network-watch/src/scope.ts:9 |  | implemented |
| NW-062 | utils/networkWatchScope.js:9 | `boolishTrue`: interpreta estado caído y verdadero de LibreNMS | keep | eng | modules/network-watch/src/scope.ts:9 |  | implemented |
| NW-063 | utils/networkWatchScope.js:13 | `textOf`: texto del equipo para clasificar | keep | eng | modules/network-watch/src/scope.ts:18 |  | implemented |
| NW-064 | utils/networkWatchScope.js:31 | `makeScopeMatch`: regla que dejó dentro o fuera al equipo | keep | eng | modules/network-watch/src/model.ts:70 |  | implemented |
| NW-065 | utils/networkWatchScope.js:35 | `classifyLibreNmsDevice`: clasifica switch, firewall o excluido; V8 separa patrones de nombre de firewall y de switch y no trae nombres de empresa | improve | eng | modules/network-watch/src/scope.ts:17 |  | implemented |
| NW-066 | utils/networkWatchScope.js:90 | `normalizeDevice`: normaliza cada equipo y deja solo los campos necesarios | improve | eng | modules/network-watch/src/scope.ts:47 |  | implemented |
| NW-067 | utils/networkWatchScope.js:130 | `applyExplicitExclusions`: exclusiones por id o por nombre del equipo | keep | eng | modules/network-watch/src/scope.ts:56 |  | implemented |
| NW-068 | utils/networkWatchScope.js:146 | `summarizeScope`: resumen del alcance por regla; V8 muestra cada equipo con su regla y filtros | improve | eng | modules/network-watch/src/web/devices.tsx:10 |  | implemented |
| NW-069 | utils/networkWatchScope.js:169 | `resolveNetworkAssessmentScope`: lee todos los equipos y arma el alcance; si falla no inventa un estado sano | improve | eng | modules/network-watch/src/check.ts:32 |  | implemented |
| NW-070 | utils/networkWatchStore.js:29 | `cleanString`: limpia textos y listas de los ajustes | keep | eng | modules/network-watch/src/model.ts:24 |  | implemented |
| NW-071 | utils/networkWatchStore.js:33 | `cleanStringList`: limpia textos y listas de los ajustes | keep | eng | modules/network-watch/src/model.ts:24 |  | implemented |
| NW-072 | utils/networkWatchStore.js:49 | `markerList`: limpia textos y listas de los ajustes | keep | eng | modules/network-watch/src/model.ts:24 |  | implemented |
| NW-073 | utils/networkWatchStore.js:54 | `readSettings`: lee ajustes con valores por defecto; V8 por organización | improve | eng | modules/network-watch/src/check.ts:21 |  | implemented |
| NW-074 | utils/networkWatchStore.js:74 | `saveSettings`: guarda ajustes; V8 valida con Zod | improve | eng | modules/network-watch/src/api.ts:107 |  | implemented |
| NW-075 | utils/pingHistoryStore.js:17 | `summarizeWindow`: resumen de 24 horas de pings de un programador ya retirado; la lectura de ping viejo solo servía de respaldo del PDF de checklists antiguos y V8 no genera ese cuadro | drop | eng |  |  | dropped |
| NW-076 | utils/heartbeat.js:22 | `now`: estado del programador de ping retirado (siempre "no corre") y resumen de 24 horas | drop | eng |  |  | dropped |
| NW-077 | utils/heartbeat.js:26 | `getHeartbeatStatus`: estado del programador de ping retirado (siempre "no corre") y resumen de 24 horas | drop | eng |  |  | dropped |
| NW-078 | utils/heartbeat.js:35 | `getLast24hSummary`: estado del programador de ping retirado (siempre "no corre") y resumen de 24 horas | drop | eng |  |  | dropped |
| NW-079 | test/network-watch.test.js:13 | `lnmsDevice`: ayudas de prueba con equipos inventados; V8 prueba en apps/api/test/network.test.ts | drop | eng |  |  | dropped |
| NW-080 | test/network-watch.test.js:32 | `assess`: ayudas de prueba con equipos inventados; V8 prueba en apps/api/test/network.test.ts | drop | eng |  |  | dropped |
