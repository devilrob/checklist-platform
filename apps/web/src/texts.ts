export const en = {
  app: { loading: 'Loading…', unreachable: 'The server did not answer. Try again.' },
  nav: {
    menu: 'Menu', skip: 'Skip to content', home: 'Home', operations: 'Operations', communications: 'Communications', users: 'Users',
    assets: 'Assets and security', knowledge: 'Knowledge', reports: 'Reports', configuration: 'Configuration',
    audit: 'Audit', company: 'Company', mail: 'Mail', accounts: 'Accounts and roles', modules: 'Modules', status: 'System status',
    signOut: 'Sign out', theme: 'Light or dark', language: 'Español',
  },
  auth: {
    signIn: 'Sign in', email: 'Email', password: 'Password', current: 'Current password', next: 'New password',
    hint: 'At least 12 characters.', change: 'Change password', mustChange: 'Choose your own password to continue.',
  },
  setup: { title: 'First setup', intro: 'The setup code is in the file setup-code.txt in the server data folder.', code: 'Setup code', organization: 'Company name', name: 'Your name', create: 'Create administrator' },
  home: { welcome: 'Welcome, {{name}}', intro: 'Choose a section from the menu.', summary: 'Summary' },
  common: { save: 'Save', saved: 'Saved.', cancel: 'Cancel', more: 'Show older' },
  company: { name: 'Company name', locale: 'Language', timezone: 'Time zone', publicUrl: 'Public address', publicUrlHint: 'Used in links sent by email.' },
  mail: {
    server: 'SMTP server', port: 'Port', security: 'Security', tls: 'TLS', starttls: 'STARTTLS', none: 'None (not encrypted)', username: 'User',
    password: 'Password', configured: 'A password is stored. Leave empty to keep it.', remove: 'Remove the stored password', from: 'From address',
    test: 'Send test email', to: 'Send to', queued: 'Test email queued.', sent: 'Test email sent.', failed: 'Test email failed: {{error}}',
  },
  accounts: {
    add: 'Add account', name: 'Name', role: 'Role', status: 'Status', lastLogin: 'Last sign-in', never: 'Never', active: 'Active', disabled: 'Disabled',
    disable: 'Disable', enable: 'Enable', temporary: 'Temporary password', confirmDisable: 'Disable {{name}} and end their sessions?',
    admin: 'Administrator', operator: 'Operator', viewer: 'Viewer', create: 'Create', reset: 'Set temporary password', account: 'Account',
  },
  modules: { enabled: 'Enabled', 'knowledge-base': 'Knowledge Base' },
  status: {
    version: 'Version', worker: 'Background process', running: 'Running', stopped: 'Not answering', lastBackup: 'Last backup', none: 'None yet',
    available: 'Version {{version}} is available. An administrator installs it on the server.',
    workerDown: 'The background process is not running: emails and backups are waiting.',
    noBackups: 'Backups are off. Set PG_BIN in the server settings.',
  },
  audit: { when: 'When', who: 'Who', action: 'Action', target: 'Target' },
  errors: {
    invalid_credentials: 'Wrong email or password.', too_many_attempts: 'Too many attempts. Wait 15 minutes.', wrong_setup_code: 'The setup code is not correct.',
    invalid_input: 'Check the highlighted data: {{fields}}', email_in_use: 'That email already has an account.', last_administrator: 'There must be an active administrator.',
    password_required_for_new_server: 'Type the password again for the new server.', smtp_not_configured: 'Save the mail settings first.',
    generic: 'It did not work. Try again.',
  },
};

export const es: typeof en = {
  app: { loading: 'Cargando…', unreachable: 'El servidor no respondió. Intenta de nuevo.' },
  nav: {
    menu: 'Menú', skip: 'Saltar al contenido', home: 'Inicio', operations: 'Operaciones', communications: 'Comunicaciones', users: 'Usuarios',
    assets: 'Activos y seguridad', knowledge: 'Conocimiento', reports: 'Reportes', configuration: 'Configuración',
    audit: 'Auditoría', company: 'Compañía', mail: 'Correo', accounts: 'Cuentas y roles', modules: 'Módulos', status: 'Estado del sistema',
    signOut: 'Cerrar sesión', theme: 'Claro u oscuro', language: 'English',
  },
  auth: {
    signIn: 'Entrar', email: 'Correo', password: 'Contraseña', current: 'Contraseña actual', next: 'Contraseña nueva',
    hint: 'Mínimo 12 caracteres.', change: 'Cambiar contraseña', mustChange: 'Elige tu propia contraseña para continuar.',
  },
  setup: { title: 'Configuración inicial', intro: 'El código está en el archivo setup-code.txt de la carpeta de datos del servidor.', code: 'Código de instalación', organization: 'Nombre de la compañía', name: 'Tu nombre', create: 'Crear administrador' },
  home: { welcome: 'Hola, {{name}}', intro: 'Elige una sección del menú.', summary: 'Resumen' },
  common: { save: 'Guardar', saved: 'Guardado.', cancel: 'Cancelar', more: 'Ver anteriores' },
  company: { name: 'Nombre de la compañía', locale: 'Idioma', timezone: 'Zona horaria', publicUrl: 'Dirección pública', publicUrlHint: 'Se usa en los enlaces de los correos.' },
  mail: {
    server: 'Servidor SMTP', port: 'Puerto', security: 'Seguridad', tls: 'TLS', starttls: 'STARTTLS', none: 'Ninguna (sin cifrar)', username: 'Usuario',
    password: 'Contraseña', configured: 'Hay una contraseña guardada. Déjalo vacío para conservarla.', remove: 'Quitar la contraseña guardada', from: 'Remitente',
    test: 'Enviar correo de prueba', to: 'Enviar a', queued: 'Correo de prueba en cola.', sent: 'Correo de prueba enviado.', failed: 'Falló el correo de prueba: {{error}}',
  },
  accounts: {
    add: 'Agregar cuenta', name: 'Nombre', role: 'Rol', status: 'Estado', lastLogin: 'Último acceso', never: 'Nunca', active: 'Activa', disabled: 'Desactivada',
    disable: 'Desactivar', enable: 'Activar', temporary: 'Contraseña temporal', confirmDisable: '¿Desactivar a {{name}} y cerrar sus sesiones?',
    admin: 'Administrador', operator: 'Operador', viewer: 'Consulta', create: 'Crear', reset: 'Poner contraseña temporal', account: 'Cuenta',
  },
  modules: { enabled: 'Activado', 'knowledge-base': 'Base de conocimiento' },
  status: {
    version: 'Versión', worker: 'Proceso en segundo plano', running: 'Funcionando', stopped: 'No responde', lastBackup: 'Último respaldo', none: 'Todavía ninguno',
    available: 'Hay una versión {{version}}. Un administrador la instala en el servidor.',
    workerDown: 'El proceso en segundo plano no funciona: los correos y respaldos están en espera.',
    noBackups: 'No hay respaldos. Falta PG_BIN en la configuración del servidor.',
  },
  audit: { when: 'Cuándo', who: 'Quién', action: 'Acción', target: 'Sobre' },
  errors: {
    invalid_credentials: 'Correo o contraseña incorrectos.', too_many_attempts: 'Demasiados intentos. Espera 15 minutos.', wrong_setup_code: 'El código no es correcto.',
    invalid_input: 'Revisa estos datos: {{fields}}', email_in_use: 'Ese correo ya tiene una cuenta.', last_administrator: 'Debe quedar un administrador activo.',
    password_required_for_new_server: 'Escribe de nuevo la contraseña para el servidor nuevo.', smtp_not_configured: 'Guarda primero la configuración de correo.',
    generic: 'No funcionó. Intenta de nuevo.',
  },
};
