import { en as vulnerabilitiesEn, es as vulnerabilitiesEs } from './vuln-texts.js';

const sources = {
  ad: 'Active Directory', locationLogic: 'Location Logic', manageEngine: 'ManageEngine', intune: 'Intune', sophos: 'Sophos', defender: 'Microsoft Defender',
};

const en = {
  title: 'Inventory', settings: 'Settings', sources, mdr: 'MDR',
  columns: { locationLogic: 'Location Logic', ad: 'Active Directory', manageEngine: 'ManageEngine', intune: 'Intune', mdr: 'MDR (Sophos or Defender)' },
  uploads: 'Uploads', uploadHelp: 'Upload the export of each system (CSV or .xlsx). The newest upload of each is what the inventory uses. Nothing here contacts the systems.',
  neverUploaded: 'Not uploaded yet', uploadedAt: 'Uploaded {{when}} by {{who}}', fileInfo: '{{name}}: {{kept}} devices from {{rows}} rows', upload: 'Upload export', needs: 'The file needs a column named: {{columns}}',
  stale: 'Older than {{days}} days: refresh it.', removeUpload: 'Remove this upload', removeConfirm: 'Remove the upload {{name}}? The one before it becomes current again.', removeNow: 'Remove', cancel: 'Cancel', uploaded: 'Uploaded.',
  warnings: {
    rows_without_name: '{{count}} rows had data but no device name and were left out.', repeated_devices: '{{count}} devices appeared more than once; one row of each was kept.',
    older_row_kept_out: 'For a repeated device the row with the later activity date was kept.', different_domains: 'One name appeared under different domains: they may be different devices.',
  },
  emptySources: 'No upload yet for: {{names}}. Devices that only those systems know are not in this list, and gaps may be wrong.',
  devices: 'Devices', search: 'Search', searchHint: 'Name, address, system, person or serial', allSources: 'Any system', inSource: 'Known by', allClasses: 'Any kind', allGaps: 'Any gap', gap: 'Missing from',
  allIssues: 'Any issue', issue: 'Issue', clear: 'Clear filters', none: 'No devices match. Upload an export above, or clear the filters.',
  summary: { devices: 'Devices', missing: 'With a gap', stale: 'Not seen lately', osConflict: 'OS disagrees', noIp: 'No address', unknownClass: 'Kind unknown' },
  classes: { endpoint: 'Endpoint', server: 'Server', network: 'Network', peripheral: 'Peripheral', unknown: 'Unknown' },
  issues: { missing: 'Missing from a system', stale: 'Not seen lately', osConflict: 'OS disagrees', noIp: 'No address', unknownClass: 'Kind unknown' },
  lastPage: 'Go to the last page', name: 'Device', kind: 'Kind', os: 'OS', address: 'Address', present: 'In', gaps: 'Missing', person: 'Person', previous: 'Previous', next: 'Next', page: 'Page {{page}} of {{pages}}',
  fields: { fqdn: 'Full name', os: 'OS', osVersion: 'OS version', ips: 'Addresses', lastSeen: 'Last seen', user: 'Person', type: 'Type', model: 'Model', manufacturer: 'Manufacturer', serial: 'Serial number', assetTag: 'Asset tag' },
  possibleSophos: 'Sophos may know it as {{name}} (not joined)', detail: 'Device detail', close: 'Close', byEachSystem: 'What each system reports', lastSeen: 'Last seen', evidenceTitle: 'Why this kind', expectedTitle: 'Expected in', source: 'System',
  addressFrom: 'Address from {{source}} ({{state}})', osFrom: 'OS from {{source}}', ipStates: { OK: 'agent reported', 'From AD': 'directory', 'From Location Logic': 'asset record', Missing: 'none' },
  evidence: { none: 'No type, OS or host name says what this is.', type: 'Location Logic type "{{value}}"', os: 'The operating system ({{value}})', hostname: 'The host name matches {{value}}' },
  settingsTitle: 'Inventory settings', staleDays: 'Days before a system counts as not seeing a device', retentionDays: 'Days to keep old uploads', retentionHelp: 'The newest upload of each system is always kept.',
  includeIntuneOnly: 'List devices only Intune knows', includeDefenderOnly: 'List devices only Defender knows', workbookActions: 'Put the action lists in the Excel report', workbookDebug: 'Add the Debug sheet to the Excel report', report: 'Download the Excel report',
  expectations: 'What each kind of device must be present in', expectationsHelp: 'A device of a kind is reported as missing from every system ticked on its row. Intune is only expected for Windows 10 and 11.',
  kinds: {
    laptop: 'Laptop', workstation: 'Workstation', pos: 'Point of sale', physical_server: 'Physical or Windows server', virtual_server: 'Virtual server', network: 'Network device', peripheral: 'Printer or scanner',
    ups_pdu: 'UPS or PDU', esxi_appliance: 'ESXi, Linux or appliance', unknown: 'Unknown',
  },
  patterns: 'Host name patterns', patternsHelp: 'Used only when neither the type nor the OS says what a device is. One regular expression per line, matched against the upper-case name.',
  patternKinds: { laptop: 'Laptops', workstation: 'Workstations', server: 'Servers', pos: 'Points of sale' },
  save: 'Save', saved: 'Saved.', vulns: vulnerabilitiesEn,
  errors: {
    failed: 'Something went wrong. Try again.', unknown_source: 'That system is not known.', file_required: 'Choose a file.', file_too_large: 'The file is too large (20 MB at most).',
    unreadable: 'The file could not be read. Use CSV or .xlsx (older .xls files are not supported).', encoding: 'The file text encoding is not supported. Save it as CSV UTF-8.',
    wrong_columns: 'This is not the right export for that system: its columns are missing.', no_devices: 'The file has no usable devices (no rows, or no device names).', too_many_rows: 'The file has too many rows.',
    invalid_pattern: 'One of the host name patterns is not a valid expression.', invalid_input: 'Check the values.', not_found: 'Not found.', forbidden: 'Your role does not allow this.',
    not_a_report: 'This is not a Greenbone report. Export the report as XML.', report_not_finished: 'The scan has not finished: load the report once it is done.', no_task: 'The report does not say which task it belongs to.', no_scan_date: 'The report has no end date.',
    report_already_loading: 'Someone is loading this report right now.', assignee_invalid: 'Choose an active person.', reason_required: 'Write a reason.', assignee_required: 'Assign the finding first.', invalid_transition: 'That action does not fit the state of the finding.',
    risk_expiry_invalid: 'The date must be in the future and inside the longest term.', risk_already_pending: 'A request is already waiting for approval.', risk_request_expired: 'The date of this request has passed: reject it and ask again.', document_not_allowed: 'A record cannot be made for a finding in this state.', evidence_required: 'Record the fix evidence first.', no_pending_risk: 'There is no request to decide.', own_request: 'Someone else must decide on your request.',
    module_disabled: 'This module is switched off.', too_many_requests: 'Too many requests. Wait a minute.',
  },
};

const es: typeof en = {
  title: 'Inventario', settings: 'Ajustes', sources, mdr: 'MDR',
  columns: { locationLogic: 'Location Logic', ad: 'Active Directory', manageEngine: 'ManageEngine', intune: 'Intune', mdr: 'MDR (Sophos o Defender)' },
  uploads: 'Cargas', uploadHelp: 'Sube la exportación de cada sistema (CSV o .xlsx). La carga más reciente de cada uno es la que usa el inventario. Nada aquí consulta los sistemas.',
  neverUploaded: 'Todavía sin carga', uploadedAt: 'Cargado {{when}} por {{who}}', fileInfo: '{{name}}: {{kept}} equipos de {{rows}} filas', upload: 'Subir exportación', needs: 'El archivo necesita una columna llamada: {{columns}}',
  stale: 'Tiene más de {{days}} días: actualízala.', removeUpload: 'Quitar esta carga', removeConfirm: '¿Quitar la carga {{name}}? La anterior vuelve a ser la vigente.', removeNow: 'Quitar', cancel: 'Cancelar', uploaded: 'Cargado.',
  warnings: {
    rows_without_name: '{{count}} filas tenían datos pero ningún nombre de equipo y se dejaron fuera.', repeated_devices: '{{count}} equipos aparecían más de una vez; se conservó una fila de cada uno.',
    older_row_kept_out: 'En un equipo repetido se conservó la fila con la actividad más reciente.', different_domains: 'Un nombre apareció en dominios distintos: pueden ser equipos distintos.',
  },
  emptySources: 'Todavía no hay carga de: {{names}}. Los equipos que solo esos sistemas conocen no están en esta lista y las faltas pueden ser falsas.',
  devices: 'Equipos', search: 'Buscar', searchHint: 'Nombre, dirección, sistema, persona o serie', allSources: 'Cualquier sistema', inSource: 'Conocido por', allClasses: 'Cualquier tipo', allGaps: 'Cualquier falta', gap: 'Falta en',
  allIssues: 'Cualquier problema', issue: 'Problema', clear: 'Quitar filtros', none: 'Ningún equipo coincide. Sube una exportación arriba o quita los filtros.',
  summary: { devices: 'Equipos', missing: 'Con alguna falta', stale: 'Sin verse hace tiempo', osConflict: 'SO distinto', noIp: 'Sin dirección', unknownClass: 'Tipo desconocido' },
  classes: { endpoint: 'Puesto', server: 'Servidor', network: 'Red', peripheral: 'Periférico', unknown: 'Desconocido' },
  issues: { missing: 'Falta en un sistema', stale: 'Sin verse hace tiempo', osConflict: 'SO distinto', noIp: 'Sin dirección', unknownClass: 'Tipo desconocido' },
  lastPage: 'Ir a la última página', name: 'Equipo', kind: 'Tipo', os: 'SO', address: 'Dirección', present: 'En', gaps: 'Falta', person: 'Persona', previous: 'Anterior', next: 'Siguiente', page: 'Página {{page}} de {{pages}}',
  fields: { fqdn: 'Nombre completo', os: 'SO', osVersion: 'Versión del SO', ips: 'Direcciones', lastSeen: 'Visto por última vez', user: 'Persona', type: 'Tipo', model: 'Modelo', manufacturer: 'Fabricante', serial: 'Número de serie', assetTag: 'Etiqueta del activo' },
  possibleSophos: 'Sophos quizá lo tiene como {{name}} (no se unió)', detail: 'Detalle del equipo', close: 'Cerrar', byEachSystem: 'Lo que dice cada sistema', lastSeen: 'Visto por última vez', evidenceTitle: 'Por qué este tipo', expectedTitle: 'Se espera en', source: 'Sistema',
  addressFrom: 'Dirección de {{source}} ({{state}})', osFrom: 'SO de {{source}}', ipStates: { OK: 'la reportó el agente', 'From AD': 'directorio', 'From Location Logic': 'ficha del activo', Missing: 'ninguna' },
  evidence: { none: 'Ni el tipo, ni el SO, ni el nombre dicen qué es.', type: 'Tipo de Location Logic "{{value}}"', os: 'El sistema operativo ({{value}})', hostname: 'El nombre coincide con {{value}}' },
  settingsTitle: 'Ajustes del inventario', staleDays: 'Días para considerar que un sistema ya no ve un equipo', retentionDays: 'Días para conservar cargas viejas', retentionHelp: 'La carga más reciente de cada sistema siempre se conserva.',
  includeIntuneOnly: 'Listar equipos que solo Intune conoce', includeDefenderOnly: 'Listar equipos que solo Defender conoce', workbookActions: 'Incluir las listas de acciones en el Excel', workbookDebug: 'Añadir la hoja Debug al Excel', report: 'Descargar el reporte Excel',
  expectations: 'En qué sistemas debe estar cada tipo de equipo', expectationsHelp: 'Un equipo de un tipo figura como faltante en cada sistema marcado en su fila. Intune solo se espera en Windows 10 y 11.',
  kinds: {
    laptop: 'Portátil', workstation: 'Puesto de trabajo', pos: 'Punto de venta', physical_server: 'Servidor físico o Windows', virtual_server: 'Servidor virtual', network: 'Equipo de red', peripheral: 'Impresora o escáner',
    ups_pdu: 'UPS o PDU', esxi_appliance: 'ESXi, Linux o appliance', unknown: 'Desconocido',
  },
  patterns: 'Patrones de nombre', patternsHelp: 'Se usan solo cuando ni el tipo ni el SO dicen qué es un equipo. Una expresión regular por línea, sobre el nombre en mayúsculas.',
  patternKinds: { laptop: 'Portátiles', workstation: 'Puestos de trabajo', server: 'Servidores', pos: 'Puntos de venta' },
  save: 'Guardar', saved: 'Guardado.', vulns: vulnerabilitiesEs,
  errors: {
    failed: 'Algo salió mal. Inténtalo otra vez.', unknown_source: 'Ese sistema no existe.', file_required: 'Elige un archivo.', file_too_large: 'El archivo es demasiado grande (20 MB como máximo).',
    unreadable: 'No se pudo leer el archivo. Usa CSV o .xlsx (los .xls antiguos no se admiten).', encoding: 'La codificación del texto no se admite. Guárdalo como CSV UTF-8.',
    wrong_columns: 'Esta no es la exportación correcta para ese sistema: faltan sus columnas.', no_devices: 'El archivo no tiene equipos utilizables (sin filas o sin nombres de equipo).', too_many_rows: 'El archivo tiene demasiadas filas.',
    invalid_pattern: 'Uno de los patrones de nombre no es una expresión válida.', invalid_input: 'Revisa los valores.', not_found: 'No se encontró.', forbidden: 'Tu rol no lo permite.',
    not_a_report: 'Esto no es un informe de Greenbone. Exporta el informe como XML.', report_not_finished: 'El escaneo no ha terminado: carga el informe cuando acabe.', no_task: 'El informe no dice a qué tarea pertenece.', no_scan_date: 'El informe no tiene fecha de fin.',
    report_already_loading: 'Alguien está cargando este informe ahora mismo.', assignee_invalid: 'Elige una persona activa.', reason_required: 'Escribe un motivo.', assignee_required: 'Asigna primero el hallazgo.', invalid_transition: 'Esa acción no encaja con el estado del hallazgo.',
    risk_expiry_invalid: 'La fecha debe ser futura y dentro del plazo máximo.', risk_already_pending: 'Ya hay una solicitud esperando aprobación.', risk_request_expired: 'La fecha de esta solicitud ya pasó: recházala y pídela otra vez.', document_not_allowed: 'No se puede crear la constancia con el hallazgo en este estado.', evidence_required: 'Registra primero la evidencia de la corrección.', no_pending_risk: 'No hay solicitud que decidir.', own_request: 'Otra persona debe decidir sobre tu solicitud.',
    module_disabled: 'Este módulo está apagado.', too_many_requests: 'Demasiadas solicitudes. Espera un minuto.',
  },
};

export const texts = { en: { inventory: en }, es: { inventory: es } };
