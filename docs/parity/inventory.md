# Ficha de paridad: Inventory Master (inventario y vulnerabilidades)

Estado: **borrador para decisión**. Lectura de código: V7 se revisó a nivel de rutas, archivos y funciones principales, no línea por línea (20.398 líneas de backend, `module.js` tiene 4.578). Nada se ejecutó contra proveedores reales.
Fuente V7: `inventory-master/backend` (`module.js`, `pipeline/*`, `source-adapters/*`, `vulnerability-*`, `live-inventory.js`, `endpoint-notes.js`, `history-store.js`, `*-client.js`).
Fuente V8: `modules/inventory` (inventario, cobertura, vulnerabilidades, documentos, analítica).

Leyenda: **Hecho** · **Parcial** · **Falta**. La columna "Decisión" la rellenas tú: conservar, mejorar o quitar.

## Hallazgo principal

V8 trabaja con **archivos subidos a mano**: una exportación por fuente (AD, Location Logic, ManageEngine, Intune, Sophos, Defender) y reportes de Greenbone. V7 además **consulta a los proveedores directamente** (API/SSH), guarda historial de ejecuciones, notas por equipo, inventario en vivo, correo del reporte y un motor de políticas de vulnerabilidades con notificaciones. Lo de consolidar, clasificar y calcular el ciclo de vida de hallazgos sí está portado; lo operativo del día a día no.
Ya estaba anotado en `docs/v7-retirement.md`: no hay importador para este módulo.

## A. Entrada de datos

| # | Función en V7 | V8 | Estado | Decisión |
|---|---|---|---|---|
| A1 | Subir exportaciones CSV/Excel de las fuentes (`/api/upload`) | `POST snapshots`: valida columnas, encoding, filas repetidas | Hecho | |
| A2 | **Sincronización directa** con proveedores: AD, ManageEngine, Sophos, Location Logic, Intune, Defender (botón "sync" por fuente y todas) | No existe; solo archivos | **Falta** | |
| A3 | Greenbone por **API y por SSH** (`greenbone-client`, `greenbone-transport-ssh`) y reportes XML | Solo reporte XML subido (`POST reports`) | **Parcial** (Greenbone es de solo lectura por regla fija) | |
| A4 | Pantalla de ajustes por fuente: URL, token, CA, probar conexión, última sincronización | Ajustes generales (`settings`); sin conexión por fuente | **Falta** | |
| A5 | Descubrimiento y evaluación de cobertura bajo demanda (`vulnerability-coverage/discovery`, `readiness`) | `coverage` | Parcial | |
| A6 | Importación de V7 (historial, hallazgos, excepciones, documentos) | **No hay**; hay que cargar todo otra vez | **Falta** | |

## B. Consolidar y clasificar

| # | Función en V7 | V8 | Estado | Decisión |
|---|---|---|---|---|
| B1 | Consolidador por hostname/IP/serie, parser de hostnames, validador de IP, secuencias | `consolidate.ts`, `normalize.ts`, `reconcile.ts` | Hecho (confirmar con datos golden de V7) | |
| B2 | Clasificador por reglas y palabras clave, expectativa de qué fuente debe ver cada equipo, prueba de clasificación en admin | `classify.ts`; ajustes de patrones y matriz de expectativas | Parcial (no hay "probar clasificación") | |
| B3 | Resumen y cuentas por fuente, equipos "faltantes" | `assets`, `Missing from` | Hecho | |
| B4 | **Notas por equipo** con historial y notas requeridas (`endpoint-notes`, 650 líneas), conciliación y trazas | No existe | **Falta** | |
| B5 | Inventario en vivo con filtros, detalle y exportación CSV | `assets` con detalle; sin vivo ni CSV | **Parcial** | |

## C. Vulnerabilidades

| # | Función en V7 | V8 | Estado | Decisión |
|---|---|---|---|---|
| C1 | Hallazgos con clave estable, ciclo de vida, ausencia confirmada, reabrir | `lifecycle.ts` (`scannerTransition`, clave estable) | Hecho | |
| C2 | Asignar, reasignar, quitar, iniciar remediación, evidencia | `findings/:id/actions` | Hecho | |
| C3 | Aceptación de riesgo: solicitud, aprobación, vencimiento, pausa de SLA | `risk/:decision`, vence cada día | Hecho | |
| C4 | SLA por severidad con aviso previo | `slaDays`, `warnPercent` | Hecho | |
| C5 | **Políticas de asignación automática** (crear, clonar, vista previa, modo, archivar, aplicar) y sugerencias aceptar/rechazar, en bloque | No existe | **Falta** | |
| C6 | **Políticas de SLA** editables y **notificaciones** (intents) con entrega por correo | SLA fijo en ajustes; sin notificaciones | **Falta** | |
| C7 | Política de excepciones recurrentes, restaurar política por defecto | No existe | **Falta** | |
| C8 | Analítica: resumen, técnica, calendario de riesgos, anomalías del escáner, excepciones recurrentes, CSV | Una ruta `vulnerabilities/analytics` y gráficos | **Parcial** | |
| C9 | Documentos de remediación y de riesgo (DOCX de la empresa), validación previa, descarga | `documents.ts`, subida/descarga | Parcial (la plantilla `.dotx` de la empresa no viaja, ver `v7-retirement.md`) | |
| C10 | Reglas fijas: Greenbone solo lectura, QoD mínimo 70, cobertura READY requerida | Solo lectura: sí. QoD: `minQod` es configurable y admite valores bajo 70 (70 es solo el valor por defecto). Cobertura: `coverageOf` calcula estados informativos y la subida de reportes (`VulnerabilitiesController.upload`) no exige cobertura READY | **Parcial**: falta fijar el umbral mínimo de 70 y exigir READY para reportar. Debe decidirse y cerrarse antes del corte | |

## D. Reportes y salida

| # | Función en V7 | V8 | Estado | Decisión |
|---|---|---|---|---|
| D1 | Excel de consolidación con hojas por fuente, resumen y formato (`excel-exporter`, 571 líneas) | `export.xlsx` con 4 hojas (Summary, Devices, Findings, Coverage) | **Parcial** | |
| D2 | Hojas de cobertura de vulnerabilidades (`vulnerability-coverage-sheets`) | La hoja `Coverage` básica | **Parcial** | |
| D3 | **Historial** de ejecuciones: ver, descargar reporte y datos crudos, borrar | Lista de `snapshots` y reportes | Parcial | |
| D4 | **Correo** del último reporte con vista previa, prueba y envío | No existe | **Falta** | |
| D5 | Trabajos y descargas (`/api/jobs`, `/api/download`) para generar y bajar | Descarga directa | Parcial | |

## Lo que propongo

1. **Decidir tú primero qué sigue siendo necesario.** Mucho de V7 pudo nacer por necesidad real (A2, B4, C5-C7, D4) y mucho por acumulación. Marca en la columna cuáles usas de verdad en producción.
2. **Mayor valor probable:** A2 (sincronización directa; hoy es subir 6 archivos a mano), B4 (notas por equipo), D1 (Excel con el formato que ya conoces).
3. **Proveedores:** cada sincronización se construye primero con respuestas falsas y de solo lectura. Contra el proveedor real solo tras tu autorización por cada uno, sin dejar escrituras.
4. **Importador V7 → V8** (A6): sin él, el corte pierde historial, excepciones y documentos. Tú decides si hace falta o si empiezas limpio.
5. **Corte:** este módulo sigue en V7. V8 corre en paralelo solo para comparar resultados con el mismo conjunto de archivos.

## Limitaciones de esta ficha

- No leí `module.js` función por función ni todos los adaptadores; hay comportamientos de V7 (validaciones, mensajes, casos borde) que solo aparecerán al portar cada fila.
- "Hecho" significa que existe y las pruebas de V8 pasan; no significa probado contra los resultados reales de V7. Eso requiere el conjunto de datos golden con archivos saneados.
