# Crear usuario: inventario función por función (V7 → V8)

Complementa `create-user.md` (la ficha por funcionalidad). Aquí se baja a funciones y a los **detalles de comportamiento que no pueden perderse** al portar. Decisión del dueño: **todo lo de V7 pasa a V8**; se trabaja módulo por módulo, empezando por este.

## Cómo se leyó (honesto)

| Parte de V7 | Profundidad |
|---|---|
| `adService.js`, `validationService.js`, `provisioningService.js`, `routes/users.js`, `routes/cloud.js` | **Leídos completos** |
| `cloudService.js` (1.188 líneas) | Leído: líneas 1-430, 495-682, 1100-1188 (lectura de plantilla, buzones compartidos, aplicar tarea, reintentos). **Sin leer a fondo:** sincronizaciones de catálogo y de caché de permisos (684-1100) |
| `graphService`, `stepUpService`, `membership*`, `sharedMailbox*`, `pendingCloud`, `privilegedGroup`, `audit`, `microsoftAuth`, `exchangeMembershipAdapter`, `worker.js`, `module.js`, `middleware/stepUp.js` | **Solo firmas de funciones** |
| 15 scripts `.ps1` | Solo los cmdlets que ejecutan |
| Frontend (`public/create-user-hybrid`, 4.389 líneas) | Solo la lista de funciones, pantallas y rutas que llama |

Cada tramo "solo firmas" se lee a fondo **justo antes de portarlo** (ver orden al final).

## 1. Directorio (AD): `adService.js`

| Función V7 | Qué hace de verdad | Detalle que hay que conservar | V8 |
|---|---|---|---|
| `config` | Lee entorno: URL LDAP, baseDn, bind, credencial de escritura, controlador, OU por defecto, sufijo UPN | Varios nombres de variable aceptados | Ajustes en base de datos y secretos |
| `status` | Modo de lectura (`ldap_bind` o PowerShell con identidad actual), modo de escritura, dominios de alias | Dominios de alias = `CREATE_USER_HYBRID_PROXY_DOMAINS` o sufijo | Parcial |
| `secureLdapClient` | Sube `ldap://` a StartTLS; sin TLS rechaza salvo opción explícita; nombre de servidor y CA propia configurables | Nunca enviar contraseña sin cifrar por defecto | V8 usa PowerShell/AD module, no LDAP directo. **Decidir** si se mantiene LDAP |
| `activeUsers` / `readActiveUsers` | Todos los usuarios activos (paginado de 500), caché de 2 min, comparte la lectura entre previews | Excluye cuentas deshabilitadas (`userAccountControl` bit 2) | **Falta** (se usa para recomendaciones) |
| `searchUsers` | Búsqueda por cn, sam, upn (máx. 25) | Escapa el filtro LDAP | Parcial (`lookup/user` es de uno) |
| `userBySam` | Busca por sam, cn o upn; exacto gana; nombre repetido → 409 "ambiguo"; trae grupos directos con metadatos y **transitivos con ruta de herencia**, SID, grupo primario | Quita `Domain Users`; metadatos incompletos se marcan `metadataComplete=false` | Parcial: V8 `findUser` trae `memberOf` y no la OU, ni alias en la pantalla de copia |
| `psOneUser`, `psActiveUsers`, `psUser`, `psArray` | Ruta de respaldo por PowerShell cuando no hay bind LDAP | Si falla el script, intenta búsqueda y exige coincidencia única | V8 solo PowerShell |
| `existingTargetUser` | Comprueba duplicado por sam y por upn, solo coincidencia **exacta** | Ignora homónimos y "ambiguo" | Hecho (`taken`) |
| `scopes` | Listas de departamentos, oficinas y cargos para autocompletar, encadenadas | Filtra oficina por departamento y cargo por ambos | **Falta** |
| `searchGroups` | Grupos por nombre (50) con tipo y `adminCount` | | Hecho (`lookup/groups`) |
| `groupsByDn` | Estado de protección de grupos concretos | Los que no devuelve AD quedan "sin confirmar" | Hecho |
| `proxyAddresses` | Arma los alias: usa los **dominios de los alias del modelo**; el primero SMTP mayúscula es el principal; si no hay modelo, dominios configurados | `SMTP:` principal y `smtp:` secundarios, sam en minúscula | **Falta** (V8 fija `SMTP:<upn>`) |
| `createUser` | Crea por PowerShell con credencial explícita; datos libres por stdin (un `-` inicial no se toma como parámetro); acentos escapados; marca `CUH_ACCOUNT_CREATED` | Si falla después de crear, cuenta "creada sin verificar" y se invalida la caché | Hecho en lo esencial |
| `addGroups`, `addGroupMember`, `removeGroupMember`, `membershipState` | Altas/bajas de grupo con credencial; distingue "sin permisos" (403) de otros errores | Mensaje claro si la cuenta admin no puede modificar ese grupo | Parcial (membresías) |
| `searchOUs` | Busca OU por nombre o DN (100) | | Hecho (`lookup/ous`) |
| `validateCredentials` | Valida usuario/contraseña de AD; patrón opcional de nombre admin; rechaza contraseña vacía (bind anónimo); distingue credencial rechazada (401) de DC caído (502, no cuenta para el bloqueo) | Traduce códigos de AD (cuenta bloqueada, expirada, deshabilitada…) | **Distinto** (V8 no pide credencial al operador) |
| `normalizeAdGroupRecord`, `mergeAdGroupRecords`, `reconcileAdMembershipEvidence`, `resolveAdInheritanceRecords` | Unifica grupos directos y transitivos, calcula la **ruta de herencia** más corta (máx. 500 nodos, 10 niveles) | Evita ciclos; hasta 10 rutas por grupo | Parcial (`classifyAd` sin rutas) |

## 2. Validación: `validationService.js`

| Función V7 | Detalle que conservar | V8 |
|---|---|---|
| `userPayload` | Nombre/apellido solo letras; sam generado si falta; UPN con sufijo; en modo plantilla o manual departamento/oficina/cargo son opcionales; contraseña tecleada se usa tal cual (sin limpiar espacios) | Parcial (Zod en `model.ts`) |
| `username`, `generateSam` | Sam de 2-20 caracteres; admin = inicial + apellido (máx. 15) + `admin`; transliteración de ß, æ, ø, ł… | Hecho (`suggestUsername`); **comprobar ß/æ/ø/ł** |
| `dn`, `identity`, `requiredText`, `optionalText` | Rechazan `` ` | $ < > `` y NUL; DN debe empezar por CN/OU/DC | Parcial |
| `cloudType`, `cloudObject` | Tipos permitidos (M365, seguridad, DL, MailSec, dinámicas, buzón compartido, permiso); acción por defecto según FullAccess/SendAs | **Falta** (V8 solo grupos de Graph) |
| `generatePassword` | 12 bytes aleatorios + `!` | Hecho |
| `redact`, `sanitizeForPersistence`, `consumeSensitiveInput`, `clearSensitiveObject`, `isSensitiveKey` | Ninguna clave con password/secret/token se guarda ni se registra; la contraseña de admin se consume y se borra del cuerpo | Hecho en lo general (registro de V8) |
| `dryRun`, `moduleEnabled`, `boolEnv` | Simulación por defecto | Hecho |

## 3. Creación y vista previa: `provisioningService.js`

| Función V7 | Qué hace | V8 |
|---|---|---|
| `buildPreview` | Modo plantilla: toma OU, departamento, oficina, cargo, empresa, descripción y alias del modelo; **excluye grupos protegidos** (`adminCount=1`) con aviso; lee grupos de la nube del modelo; arma el plan, avisos y huella (`planKey`). Modo manual: recomienda por usuarios parecidos | Parcial (ver `create-user.md` A1-A5) |
| `adGroupRecommendations`, `matchTier`, `decisionForCoverage` | Escalones EXACTO → DEPARTAMENTO+OFICINA → DEPARTAMENTO; ≥90 % requerido, ≥50 % sugerido, resto se ignora; excluye `Domain Users` | **Falta** |
| `cloudRecommendationsFromSimilar` | Muestra de 10 usuarios parecidos; grupos de la nube por Graph + buzones por caché local; ≥90/50 %, resto "solo evidencia" con umbral de visibilidad (≥10 % o ≥2 usuarios); DL dinámicas "solo informativas" | **Falta** |
| `create` | Consume la credencial del admin; vuelve a calcular el plan; **rechaza si el plan cambió** desde que se revisó (409); autoriza privilegiados con auditoría **antes** de escribir; crea; añade grupos; encola nube; audita; devuelve contraseña una sola vez; limpia credenciales en todos los caminos | Parcial |
| `creationFailure` | Mensaje diferenciado si AD no respondió a tiempo ("compruebe si la cuenta existe antes de reintentar") | **Comprobar** en V8 |

## 4. Nube y Exchange: `cloudService.js`, `graphService.js`, `exchangeMembershipAdapter.js`, scripts

| Función V7 | Qué hace | V8 |
|---|---|---|
| `templateMemberships` | Grupos de la nube del modelo por Graph; excluye seguridad pura; los errores se convierten en avisos, no rompen la vista previa | **Falta** |
| `sharedMailboxTemplateMemberships` | Buzones compartidos del modelo desde la **caché de permisos** (no llama a Exchange en vivo); maneja estados: deshabilitado, sincronizando, atascado, fallido, vacío; sirve caché vieja con aviso | **Hecho** (`mailbox.ts`, `mailbox-sync.ts`) |
| `syncSharedMailboxCatalog` / `…PermissionCache` | Sincronizan en segundo plano catálogo (`Get-Mailbox -RecipientTypeDetails SharedMailbox`) y permisos (`Get-MailboxPermission`, `Get-(EXO)RecipientPermission`); detectan sincronización atascada | **Hecho**: un solo script y una sola caché. Solo certificado por huella (V7 admitía también archivo PFX) |
| `applyPendingTask` | Por elemento: Graph si es grupo M365/seguridad; **Exchange por PowerShell** para listas de distribución, seguridad con correo, FullAccess, SendAs; "ya es miembro" cuenta como éxito; exige `BypassSecurityGroupManagerCheck` en listas; estados: completada, parcial, fallida, necesita revisión; no repite lo ya aplicado | Parcial (solo Graph `addMember`) |
| `retryPendingClaimed`, `nextRetryAt` | Usuario aún no existe en Entra → espera; error transitorio de Exchange → reintento (30 s, 1, 2, 5, 10 min); falta de rol RBAC → revisión del admin; permanentes → fallido | Parcial (V8: 12 intentos, 5 min × 2ⁿ, máx. 6 h) |
| `exchangeMembershipAdapter` | Banderas de funciones, autoridad del recurso (sincronizado desde AD, dinámico, heredado, vía grupo, uno mismo, denegado, metadatos incompletos → **rechazo permanente con motivo**), huella del estado, verificación posterior | **Falta** |
| `apply-cloud-item.ps1` | `Add/Remove-DistributionGroupMember`, `Add/Remove-MailboxPermission` (FullAccess), `Add/Remove-RecipientPermission` (SendAs), `Set-Mailbox` (SendOnBehalf), autenticación de aplicación con certificado | **Hecho para añadir** (`apply-exchange.ps1`): quitar queda para la revisión de membresías |
| `probe-exchange-readiness.ps1` | Comprueba qué cmdlets puede ejecutar la aplicación en Exchange | **Falta** |
| `graphService`: `writableGroup`, `addMember`, `userMemberships`, `resolveGroupInheritancePaths`, `classifyGraphError` | Valida que el grupo sea escribible antes de añadir; clasifica errores (ya es miembro, permanente, reintentable) | Parcial (`GraphClient`) |

## 5. Seguridad de operación

| Función V7 | Qué hace | V8 |
|---|---|---|
| `privilegedGroupService` | Lista blanca de grupos privilegiados, `authorize` con segundo factor, motivo y super-admin deliberado; se audita antes y después | **Hecho** (`judge`, `privileged-groups`); segundo factor: contraseña de la plataforma, no código TOTP |
| `stepUpService` + `middleware/stepUp.js` | Concesiones de un solo uso (credencial AD o Microsoft), con huella de la operación, caducidad, **bloqueos por recurso** y **idempotencia** para escrituras de membresía | **Falta** |
| `membershipWritePolicy` | Banderas globales y por proveedor para permitir escrituras | Parcial (banderas de V8 apagadas por defecto) |
| `membershipGuardService` | Revalida el estado antes de quitar, huella esperada, autoridad de la fuente | Parcial |
| `adLoginThrottle` | Límite de intentos por usuario/IP | Plataforma |
| `microsoftAuthService` | MSAL delegado + aplicación; caché de sesión por actor; bloquea inquilinos inválidos | **Distinto** |
| `auditService` | Categorías, actor normalizado, sesiones, "bajo nivel" oculto, resúmenes | Parcial |
| `worker.js` | Procesa tareas pendientes en lote (5), prefiere identidad de aplicación, detecta listo para la nube (usuario ya en Entra/Exchange), normaliza tareas bloqueadas por autenticación | Parcial (`applyCloudTasks`) |

## 6. Pantalla de V7 (referencia de lo que el operador ve)

Inicio de sesión en dos pasos (AD y Microsoft) · "Copiar de un usuario de AD" con búsqueda progresiva · datos del usuario con insignias "heredado/escrito" · opciones avanzadas (usuario, UPN, contraseña, OU) · **Plan de aprovisionamiento** (grupos de AD, grupos de la nube y buzones agrupados por tipo y colapsables, avisos, añadir/quitar elementos, estado de buzones con sondeo automático) · confirmación de privilegiados (motivo + código) · contraseña de AD en ventana · credenciales temporales con copiar · **Tareas pendientes de la nube** con detalle, filtros, reintentar, ejecutar, cancelar, borrar · **Revisión de membresías** (resumen, AD, Microsoft 365, Exchange, solo lectura/heredado, filtros, quitar y añadir con autenticación y motivo) · **Actividad** (operador, sesiones, nube, sistema) · **Salud y gobierno** (verificación de configuración y lista de privilegiados).

## Orden propuesto de porte (cada paso: lectura a fondo + PR con datos falsos)

1. **Copiar del modelo** (OU, alias, atributos, grupos protegidos excluidos) + lista de recomendaciones por usuarios parecidos de AD. *Lee a fondo:* nada nuevo, ya está leído.
2. **Plan y revisión**: huella del plan (hecha: 409 si cambió), avisos y edición del plan (ya existían en V8: grupos privilegiados, sin verificar, usuario repetido, añadir/quitar), y **mensajes de fallo de AD (hecho en el paso 2)**: permisos, ya existe, política de contraseña, OU inexistente, sin conexión, tiempo agotado.
3. **Nube, solo lectura**: grupos del modelo por Graph y recomendaciones de la nube. *Leer a fondo:* `graphService`.
4. **Buzones compartidos, solo lectura**: catálogo, caché de permisos y su estado. *Leer a fondo:* `sharedMailbox*`, líneas 684-1100 de `cloudService`, los dos scripts de sincronización.
5. **Aplicar a la nube**: Graph y Exchange con las reglas de autoridad, reintentos y estados. *Leer a fondo:* `exchangeMembershipAdapter`, `apply-cloud-item.ps1`, `worker.js`, `pendingCloudService`. Solo con respuestas falsas; sin tocar Exchange real hasta que autorices un recurso desechable.
6. **Privilegiados y step-up**: según tu decisión sobre B2/B3/E1 de la ficha. *Leer a fondo:* `privilegedGroupService`, `stepUpService`, `middleware/stepUp.js`.
7. **Revisión de membresías completa** (quitar/añadir, Exchange) y **Actividad/Salud**.
