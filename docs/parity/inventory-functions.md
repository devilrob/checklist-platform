# Inventory Master: inventario función por función (V7 → V8)

Complementa `inventory.md` (la ficha por funcionalidad). Aquí están los **detalles de comportamiento que no pueden perderse**. Decisión del dueño: **todo lo de V7 pasa a V8**, módulo por módulo.

## Cómo se leyó (honesto)

| Parte de V7 (`inventory-master/backend`, 20.398 líneas) | Profundidad |
|---|---|
| `pipeline/consolidator`, `classifier`, `normalizers`, `ip-validator`, `hostname-parser`, `sequence-matcher`, `source-registry`, `source-detector` | **Leídos completos** |
| `pipeline/pipeline.js` | Leído hasta la llamada de consolidación y los avisos; la segunda mitad, solo por encima |
| `module.js` (4.578), `vulnerability-coverage` (2.522), `summary-builder`, `excel-exporter`, `endpoint-notes`, `source-adapters/*`, clientes, historial, políticas, documentos, correo | **Solo nombres de funciones y rutas** |
| Pantalla (`public/inventory-master`) | **Sin leer** |

Cada tramo "solo nombres" se lee a fondo **justo antes de portarlo**.

## 1. Leer y detectar archivos (`readers`, `source-registry`, `source-detector`)

| V7 | Qué hace | V8 |
|---|---|---|
| `detectSource`, `buildAutoMapping` | Adivina de qué sistema es cada archivo por columnas y nombre; se suben todos juntos | **Falta** (V8 sube uno por fuente) |
| `probableGeneratedOutput` | Rechaza un reporte ya generado usado como entrada | **Falta** (las columnas obligatorias lo rechazan casi siempre) |
| `locationLogicVariant` | Distingue reporte de Location Logic mixto, solo cómputo, solo red o desconocido | **Falta** |
| `parseVulnerabilityReports`, `applyVAFindingStatus` | CSV de hallazgos cruzado por IP | Reemplazado por los reportes de Greenbone |
| `sourceWarnings` | Filas sin nombre y nombres repetidos; si ninguna fila sirve, se detiene | Hecho (`records.ts`) |

## 2. Juntar equipos (`consolidator`, `normalizers`, `hostname-parser`, `ip-validator`)

| V7 | Detalle que hay que conservar | V8 |
|---|---|---|
| `normalizeHostname` | Mayúsculas, sin dominio ni `$`; **los espacios desaparecen** (`DESK 01` = `DESK01`); `_` pasa a `-`; una IP se conserva entera | Hecho (paso 1) |
| `supersedes`, `countRepeat` | Fila repetida: gana la activa más reciente; avisa si los dominios difieren | Hecho |
| Variante de Location Logic en `consolidate` | En un reporte mixto solo los de cómputo son equipos; impresoras y demás quedan fuera; uno solo de red no crea equipos | Hecho (paso 2). Lo que es solo de red se sigue viendo en pantalla y en cobertura, sin nada esperado, y sale en su hoja |
| `buildNetworkSheet` | Hoja "Network Infrastructure" con todas las filas de red, sin quitar repetidas | Hecho (paso 2) |
| `scoreHostnameCandidates`, `ratio` | Registro de Sophos con nombre parecido (≥ 92 %, mismos números, misma clase): se **sugiere**, no se une | Hecho (paso 1) |
| `bestDisplayName` | AD > ManageEngine > Sophos > LL > Intune > Defender | Hecho |
| `bestOS` | ManageEngine > Sophos > AD > LL > Intune > Defender; marca conflicto | Hecho (V8 compara familia y versión, no el texto exacto) |
| `decideIP` | Entre Sophos y ManageEngine, el visto más recientemente; si no, Location Logic | Hecho (V8 además usa la de AD antes que LL) |
| `resolveIPv4` con `dnsLookup` | Comprobación opcional contra DNS: "DNS OK" / "DNS Only" | **Falta** (con los conectores) |
| Intune/Defender sin pareja | Con archivos subidos siempre entran; por API, solo si se activa | Hecho (ajustes `includeIntuneOnly`, `includeDefenderOnly`) |
| `recommendedNote`, `assetNotes` | Nota propuesta según lo que falta; nota guardada por equipo | Hecho (paso 3): nota por equipo y conjunto de faltas. V8 no escribe la nota propuesta en la celda (V7 tampoco en el libro final) |
| Orden | Por cantidad de sistemas (Sophos+Defender cuenta una vez) y nombre | Parcial (V8 cuenta las fuentes) |

## 3. Clasificar (`classifier`)

| V7 | Detalle que hay que conservar | V8 |
|---|---|---|
| `classifyByType`, `matchedKeywords` | Palabras completas; "server" gana sobre las clases de equipo de usuario | Hecho |
| `classifyByOS` | Un SO de servidor queda con subclase genérica y cae en la fila **desconocido** | **Distinto a propósito**: en V8 todo servidor cae en una fila de servidor |
| `classifyByHostname` | Patrones configurables; V7 trae además los `EAM-*` de la empresa | Hecho (los patrones de empresa se ponen en ajustes) |
| `adEligibility` | Linux o Unix en el SO, y ESXi o texto de appliance en SO, tipo o **nombre**, mandan sobre la clase para AD | Hecho (paso 1) |
| `intuneEligibility` | Solo cliente Windows 10/11 **confirmado**: sin SO no se espera | Hecho (paso 1) |
| `sophosEligibility`, `manageEngineEligibility`, `locationLogicEligibility` | La matriz de expectativas manda | Hecho |
| `validateClassificationRules` y edición de palabras clave | El administrador puede editar las listas de palabras | **Falta** (V8: patrones y matriz) |
| Columnas de diagnóstico (hoja Debug), `deviceTypeLabel` | Explica por qué cada equipo quedó así | Hecho (paso 2), con menos columnas |

## El Excel (paso 2)

Leídos completos `excel-exporter.js` y `summary-builder.js`. V8 genera las hojas de V7: equipos (mismas columnas y colores), red, resumen, listas de acciones, Debug (opcional) y metadatos. Las hojas de cobertura y hallazgos son las de V8.

Diferencias a propósito:

- "Installed" de la cobertura accionable cuenta solo equipos elegibles (V7 podía pasar de 100 %).
- En "IP Validation", una fila de red con dirección cuenta como "From LL" (V7 la contaba como "Missing").
- En "OS Breakdown", "Ubuntu Server" y similares cuentan como Linux (V7 los contaba como Windows Server).
- Columna "Device Type" siempre presente (en V7 es opcional y empieza apagada).
- Sin reporte de Intune cargado no se espera Intune de nadie (igual que V7).

Pendiente, con su paso: secciones de salud y excepciones de vulnerabilidades (7); nombre del archivo e historial (4).

## Notas y excepciones (paso 3)

Leídos `note-store.js`, `endpoint-notes.js` (claves, estados, política, obligatorias, antigüedad) y las rutas `endpoint-notes`. V8: `notes.ts`, `notes-api.ts`, pantalla "Notas".

Igual que V7: la nota es del equipo y de su conjunto de faltas; dos estados; cualquiera que lleve el inventario escribe y solo un administrador aprueba; historial de versiones; aviso de nota antigua (30 días) o que dice estar protegido sin estarlo; el reporte no sale si falta una nota obligatoria (ajustable); categorías y umbrales en ajustes.

Distinto a propósito:

- "Missing Systems" es un equipo con varias faltas de sistemas.
- Una falta que no existe y no tiene nota guardada se rechaza (V7 guardaba cualquier clave).
- No hay aviso de texto de relleno ni política de excepciones de vulnerabilidades (paso 7).

Sin portar: `device-trace`, `note-trace`, `required-notes-reconcile` (diagnóstico de administrador) y visibilidad de secciones del resumen.

## Lectura automática (paso 4)

Active Directory: leídos `source-adapters/ad-live.js` y `core/adDirectoryProvider.js`. V8 usa el módulo de PowerShell (como el alta de usuarios) en vez de LDAP: equipos habilitados, cada día a las 6:00 y al pedirlo, apagado por defecto; si falla o no trae nada se conserva la última lectura. Igual que V7, sin dirección IPv4 (LDAP no la da). Distinto: V7 lee al generar el reporte si está activado; V8 lee a diario. 
Sophos, Intune, Defender, Location Logic y ManageEngine: leídos sus adaptadores y clientes; mismos filtros y valores por defecto. Distinto a propósito:

- Si una de las dos consultas de ManageEngine falla, no se usa nada (V7 guardaba la parte).
- Defender puede usar la aplicación de Intune si no tiene una propia; V7 usaba la del alta de usuarios. V8 no toma la de ese módulo.
- Sin ajustes de tamaño de página ni tiempo de espera, y sin "probar conexión": "Leer ahora" hace de prueba.
- Sin el diagnóstico de un equipo en Defender (`lookup`) ni el detalle de por qué se excluyó cada uno.

Greenbone: la lectura automática carga el último reporte terminado de cada tarea, por páginas, como si se subiera
a mano. No lee destinos ni versión (V8 usa los equipos del propio reporte). Falta el acceso por SSH (`gvm-cli` sobre el
socket), que es el que usa el entorno East: necesita la librería `ssh2`.

## 4. Lo que falta leer a fondo

| V7 | Por sus nombres y rutas, hace | Paso |
|---|---|---|
| rutas `device-trace`, `note-trace`, `required-notes-reconcile` | Diagnóstico de notas para el administrador | sin paso |
| `source-adapters/*`, `*-client`, `*-secret`, `source-settings`, `settings-validators`, rutas `admin/<fuente>` y `source-run` | Traer los datos directamente de AD, ManageEngine, Sophos, Location Logic, Intune y Defender | 4 |
| `history-store`, `report-naming`, rutas `history`, `jobs`, `download` | Historial de ejecuciones y descargas | 4 |
| `live-inventory`, rutas `inventory/live` | Vista en vivo, filtros, detalle, CSV | 5 |
| `email-renderer`, `mailBridge`, rutas `email-preview`, `send-latest` | Correo del reporte | 6 |
| `greenbone-*`, `vulnerability-*`, `vulnerability-coverage*` | API/SSH de Greenbone, cobertura, políticas de asignación y SLA, avisos, excepciones, analítica, documentos | 7 |

## Orden de porte

1. **Juntar y clasificar igual que V7** (hecho en el primer PR).
2. Redes de Location Logic y **Excel como el de V7** (hecho).
3. Notas por equipo y excepciones aprobadas (hecho).
4. Conectores de solo lectura, uno por uno, con respuestas falsas; contra el real solo con permiso por cada uno.
5. Inventario en vivo y CSV.
6. Correo del reporte.
7. Vulnerabilidades.
8. Importador de V7.
