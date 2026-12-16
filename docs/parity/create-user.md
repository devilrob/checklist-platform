# Ficha de paridad: Crear usuario (Create User Hybrid)

Estado: **borrador para decisión**. Es lectura de código, nada se ejecutó contra AD, Exchange ni Graph.
Fuente V7: `create-user-hybrid/backend` (`provisioningService.js`, `cloudService.js`, rutas `users`, `cloud`, `pending-cloud`, `membership-*`, `stepup`, `auth`, `audit`, 15 scripts `.ps1`).
Fuente V8: `modules/provisioning`, `packages/directory`.

Leyenda de estado: **Hecho** = V8 lo cubre igual o mejor · **Parcial** = existe pero distinto o incompleto · **Falta** = V8 no lo hace.
La columna "Decisión" la rellenas tú: conservar, mejorar o quitar.

## Hallazgo principal

V8 crea la cuenta con lo que se escribe en el formulario. V7 construye la cuenta **a partir del usuario modelo**: su OU, sus atributos, sus correos alias, sus grupos de AD, sus grupos y buzones de la nube. Esa derivación casi no se portó. Hasta cerrar las filas "Falta" que marques como necesarias, **V8 no debe crear usuarios reales**.

## A. Crear la cuenta

| # | Función en V7 | V8 | Estado | Decisión |
|---|---|---|---|---|
| A1 | Modo "copiar de usuario" toma la **OU del modelo** (`template.targetOu`) | Hecho: el servidor lee al modelo al revisar y al crear; la OU escrita gana, luego la del modelo, luego la por defecto | **Hecho** (paso 1) | |
| A2 | Copia departamento, oficina, cargo, empresa y descripción del modelo si no se escriben | Hecho en el servidor (y la pantalla los rellena) | **Hecho** (paso 1) | |
| A3 | Copia los **correos alias (`proxyAddresses`)** del modelo y arma los del nuevo | Hecho: dominios del modelo, conserva cuál es el principal; sin modelo, el dominio configurado | **Hecho** (paso 1) | |
| A4 | Modo manual: recomienda grupos de AD según usuarios activos parecidos (mismo departamento/oficina/cargo; ≥90 % requerido, ≥50 % sugerido) | Hecho: usa el grupo más estrecho que exista (exacto → departamento y oficina → departamento), cuenta solo personas activas, ignora Domain Users, los ≥90 % entran al plan una sola vez y el resto se ofrece con un botón; los privilegiados o sin verificar se muestran pero no se pueden añadir | **Hecho** (paso 1b). Diferencia: V7 elegía el nivel por cobertura; V8 usa el más estrecho con gente | |
| A5 | Recomendación de grupos de la nube y buzones compartidos por usuarios parecidos (muestra de 10) | Hecho para **grupos** de nube: muestra de hasta 10 personas parecidas, solo cuenta a quienes Microsoft conoce, ≥90 % entran solos si son seguros (M365), ≥50 % se ofrecen. Los **buzones compartidos** se muestran desde el paso 4: se cuentan los que usa al menos la mitad, sin asignarlos | **Parcial** (paso 3) | |
| A6 | Nombre de usuario sugerido, cuenta admin con sufijo, UPN con sufijo configurado | `suggestUsername`, `(Admin)` y sufijo | Hecho | |
| A7 | Rechaza si el usuario ya existe en AD (sam o upn) | `inspect` → `taken` | Hecho | |
| A8 | Contraseña temporal generada, cambio obligatorio al primer inicio, se muestra una sola vez | Contraseña en secreto, `POST requests/:id/password` una vez | Hecho | |
| A9 | `planKey`: lo creado debe coincidir con lo revisado, si no, 409 | Plan guardado en la solicitud antes de crear | Parcial (revisar que no se pueda cambiar tras revisar) | |
| A10 | Modo simulación (dry-run) por defecto | Simulación por defecto | Hecho | |
| A11 | Cuenta creada y fallo posterior = "parcial", nunca "fallido"; el aviso `CUH_ACCOUNT_CREATED` | Igual (`partial`, `exists`) | Hecho | |

## B. Grupos y privilegios

| # | Función en V7 | V8 | Estado | Decisión |
|---|---|---|---|---|
| B1 | Copia los grupos de AD del modelo salvo los protegidos (`adminCount=1`) | Copia y marca `privileged` / `unverified`, el usuario decide | Hecho | |
| B2 | Lista blanca de **grupos privilegiados** con confirmación, motivo y auditoría **antes** de escribir | Igual: lista autorizada (se cambia con motivo y contraseña), solo a mano, motivo, auditoría antes y después. La segunda confirmación es la contraseña de la plataforma: V8 aún no tiene código de dos pasos como V7 | **Hecho** (paso 6) | |
| B3 | **Step-up**: pide otra vez credenciales de AD o de Microsoft para acciones sensibles | Existe solo en las **membresías**: `MembershipController.change` llama a `reauthenticate`, que verifica la contraseña de la propia plataforma del operador y limita los intentos fallidos. No pide credenciales de AD ni de Microsoft, y **no cubre la creación de cuentas** | **Parcial** (otro tipo de credencial y menos alcance) | |
| B4 | Grupos de seguridad de la nube solo si el operador los elige | Igual | Hecho | |

## C. Nube y Exchange

| # | Función en V7 | V8 | Estado | Decisión |
|---|---|---|---|---|
| C1 | Lee los grupos de la nube del modelo con Graph (`templateMemberships`): listas de distribución, M365, seguridad de correo, dinámicas (solo informativas) | Hecho (solo lectura): al copiar muestra todos; los M365 seguros entran al plan, los de seguridad se ofrecen, y listas de distribución, de correo, dinámicos y sincronizados se muestran con el motivo. Si Microsoft falla, es un aviso y el plan sigue | **Hecho** (paso 3) | |
| C2 | Lee los **buzones compartidos** del modelo (FullAccess y SendAs) con Exchange Online | Se muestran al copiar de un modelo (acceso total, enviar como y en nombre de), desde la última lectura guardada. No se asignan todavía | **Hecho** (solo lectura, paso 4) | |
| C3 | Catálogo de buzones compartidos y caché de permisos, con sincronización en segundo plano | Una lectura cada día y bajo demanda, en su propia cola; los datos tienen 12 h de vigencia; una lectura fallida o vacía conserva lo anterior | **Hecho** (paso 4) | |
| C4 | Cola de tareas de nube con reintentos, espera a que la cuenta llegue a Microsoft 365, "ya es miembro", errores de rol de Exchange | Cola con reintentos y espera de 5 minutos, para Graph y Exchange; falta de permiso = rechazado sin reintentar | **Hecho** (paso 5) | |
| C5 | Aplica permisos de buzón compartido y listas de distribución vía Exchange (PowerShell) | Al crear la cuenta se añaden las listas y los permisos elegidos, con comprobación antes y después. Interruptor propio en Ajustes, apagado por defecto. Solo añade (quitar es de la revisión de membresías) | **Hecho** (paso 5, sin probar contra un Exchange real) | |
| C6 | Inicio de sesión de Microsoft del operador (MSAL delegado) | Una conexión de aplicación guardada en configuración | **Distinto** (decisión de seguridad) | |

## D. Revisión de membresías

| # | Función en V7 | V8 | Estado | Decisión |
|---|---|---|---|---|
| D1 | Buscar usuario y recurso, ver membresías directas, heredadas, grupo primario | Búsqueda por nombre, directas y heredadas con el grupo por el que llegan, estado de la cuenta y licencias, filtro y resumen, buzones compartidos (solo lectura, desde la caché) | **Hecho** (paso 7). No se consulta a Exchange si el destinatario ya existe | |
| D2 | Escrituras de membresía con política, vista previa y guardas | Quitar y agregar en AD y Microsoft 365, con interruptor por directorio (apagado), motivo, contraseña y, en AD, la cuenta de administrador del operador | **Hecho** (paso 7). Sin bloqueos por recurso como el step-up de V7 | |
| D3 | Lectura de destinatarios de Exchange para preparar cambios (`exchangeMembershipAdapter`, `probe-exchange-readiness`) | Comprobación de solo lectura en Salud: módulo, certificado, lecturas y comandos permitidos. No se hacen cambios manuales de Exchange, así que no se preparan | **Parcial** (paso 7b): sin las pruebas de alcance RBAC de V7 | |

## E. Acceso, auditoría y operación

| # | Función en V7 | V8 | Estado | Decisión |
|---|---|---|---|---|
| E1 | El operador entra con su **cuenta de administrador de AD**; esa credencial crea el usuario y se borra de la sesión | Se pide al crear, se comprueba, se guarda cifrada solo hasta que termina el trabajo (máximo 1 hora) y la cuenta de servicio solo lee | **Hecho** (paso 6) | |
| E2 | Límite de intentos de inicio de sesión de AD | Tiene el de la plataforma | Parcial | |
| E3 | Auditoría de operador, de nube y de sesiones, consultable | Pantalla Actividad (personas / automática / todo, resumen de 30 días) y Salud | **Hecho** (paso 7b). Sin agrupar por sesión | |
| E4 | Importación de V7 a V8: solicitudes y tareas | `import.ts` (no importa tareas pendientes ni sesiones por regla) | Hecho | |

## Lo que propongo

1. **Arreglar ya, riesgo bajo, solo con datos falsos:** A1, A3 (OU y alias del modelo), mostrar de dónde sale la OU.
2. **Decidir tú:** A4 y A5 (recomendaciones por usuarios parecidos), B2 (privilegiados con confirmación), B3 (step-up), E1 (credencial del operador o de servicio).
3. **Nube y Exchange (C1–C5, D3):** son lo grande. Primero solo lectura (C1, C2, C3), luego decidir qué escritura es automática y cuál no. Cada paso solo se prueba con datos falsos hasta que autorices recursos desechables.
4. **Corte:** este módulo sigue en V7 hasta que las filas que marques como necesarias estén en "Hecho" y lo hayamos ensayado con recursos desechables.
