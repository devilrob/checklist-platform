import type { HelpBook } from '@platform/contracts';

/** Help for the parts of the application that belong to no module. A module's own help lives in its folder. */
export const coreHelp: Record<'start' | 'administration', HelpBook> = {
  start: {
    en: {
      title: 'Getting started',
      summary: 'How the whole application fits together, in the order to do things.',
      sections: [
        { title: 'The idea', text: 'The application is a set of modules (daily checklist, inspections, inventory and more) around one company, one set of accounts and one set of permissions. What you see in the menu is what your groups allow.' },
        { title: 'First setup (administrator)', steps: ['Create the first administrator with the setup code, then sign in.', 'Under Configuration, Company: set the name, language, time zone and public address.', 'Under Configuration, Mail: connect the mail server and send the test. Reports and notices need it.', 'Under Configuration, Security: turn on two-step verification for everyone if the company wants it.', 'Under Configuration, Backups: turn on scheduled backups and make the first one.', 'Under Configuration, Modules: switch on only the modules the company uses.', 'Home lists what is still left; the card goes away when all is done.'] },
        { title: 'People and permissions', text: 'Create the accounts under Accounts and roles, and put people in Groups. Each group holds the permissions of what it may do in each module. A person who cannot see a module has no group with its permission.' },
        { title: 'A normal day', text: 'Home shows the state of what matters today. Operations modules (checklist, inspections, network) are done daily; communications and users modules (notices, provisioning, printer PINs) when something happens; Inventory and Knowledge Base are consulted when needed. Every screen has a How does this work? link to its own help.' },
        { title: 'Keeping it healthy', text: 'System status shows alerts and the state of the background process. Audit records who did what. Updates are installed from System status, and every update can be rolled back.' },
      ],
    },
    es: {
      title: 'Primeros pasos',
      summary: 'Cómo encaja toda la aplicación, en el orden en que se hacen las cosas.',
      sections: [
        { title: 'La idea', text: 'La aplicación es un conjunto de módulos (checklist diario, inspecciones, inventario y más) alrededor de una empresa, un conjunto de cuentas y un conjunto de permisos. Lo que ves en el menú es lo que tus grupos permiten.' },
        { title: 'Primera configuración (administrador)', steps: ['Crea el primer administrador con el código de configuración e inicia sesión.', 'En Configuración, Compañía: pon el nombre, el idioma, la zona horaria y la dirección pública.', 'En Configuración, Correo: conecta el servidor de correo y envía la prueba. Los reportes y avisos lo necesitan.', 'En Configuración, Seguridad: activa la verificación en dos pasos para todos si la empresa lo quiere.', 'En Configuración, Copias: activa las copias programadas y haz la primera.', 'En Configuración, Módulos: enciende solo los módulos que la empresa usa.', 'Inicio lista lo que falta; la tarjeta desaparece cuando todo está hecho.'] },
        { title: 'Personas y permisos', text: 'Crea las cuentas en Cuentas y roles y pon a las personas en Grupos. Cada grupo tiene los permisos de lo que puede hacer en cada módulo. Una persona que no ve un módulo no tiene un grupo con su permiso.' },
        { title: 'Un día normal', text: 'Inicio muestra el estado de lo que importa hoy. Los módulos de operaciones (checklist, inspecciones, red) se hacen a diario; los de comunicaciones y usuarios (avisos, alta de usuarios, PIN de impresora) cuando pasa algo; Inventario y Base de conocimiento se consultan cuando hace falta. Cada pantalla tiene un enlace ¿Cómo funciona? a su propia ayuda.' },
        { title: 'Mantenerla sana', text: 'Estado del sistema muestra las alertas y el estado del proceso en segundo plano. Auditoría registra quién hizo qué. Las actualizaciones se instalan desde Estado del sistema y cada una se puede revertir.' },
      ],
    },
  },
  administration: {
    en: {
      title: 'Administration',
      summary: 'Accounts, groups, modules, backups, updates and security.',
      sections: [
        { title: 'Accounts and groups', steps: ['Accounts and roles: create an account with a temporary password, reset a password, disable an account, clear someone\'s two-step enrollment.', 'Groups: a group is a set of permissions. Put people in groups; the three system groups (administrator, operator, viewer) cannot be deleted.', 'Sessions: see who is signed in and close a session.'] },
        { title: 'Security', text: 'Two-step verification (authenticator app) can be required of everyone. Passwords need at least 12 characters and failed sign-ins are limited. A sign-in against the company directory can be added; use a secure connection (LDAPS or StartTLS).' },
        { title: 'Backups', text: 'Scheduled backups keep a number of copies and can copy to a second folder. Restore from the screen; it needs the background services. Keep the server settings file safe too: backups do not include it.' },
        { title: 'Updates', steps: ['System status, Updates and system shows the version available.', 'Update now installs it and checks that the application answers; if it does not, it goes back by itself.', 'Roll back, Restore and Restart are in the same place.'] },
        { title: 'Modules', text: 'Under Modules you switch each module on or off for the company. A module that is off disappears from the menu and its API refuses requests.' },
      ],
    },
    es: {
      title: 'Administración',
      summary: 'Cuentas, grupos, módulos, copias, actualizaciones y seguridad.',
      sections: [
        { title: 'Cuentas y grupos', steps: ['Cuentas y roles: crea una cuenta con una contraseña temporal, restablece una contraseña, desactiva una cuenta, borra la inscripción en dos pasos de alguien.', 'Grupos: un grupo es un conjunto de permisos. Pon a las personas en grupos; los tres grupos del sistema (administrador, operador, lector) no se pueden borrar.', 'Sesiones: mira quién tiene la sesión abierta y cierra una sesión.'] },
        { title: 'Seguridad', text: 'La verificación en dos pasos (aplicación de autenticación) se puede exigir a todos. Las contraseñas necesitan al menos 12 caracteres y los intentos fallidos están limitados. Se puede añadir el inicio de sesión con el directorio de la empresa; usa una conexión segura (LDAPS o StartTLS).' },
        { title: 'Copias', text: 'Las copias programadas guardan un número de copias y pueden copiarse a una segunda carpeta. Se restaura desde la pantalla; necesita los servicios en segundo plano. Guarda también con cuidado el archivo de configuración del servidor: las copias no lo incluyen.' },
        { title: 'Actualizaciones', steps: ['Estado del sistema, Actualizaciones y sistema muestra la versión disponible.', 'Actualizar ahora la instala y comprueba que la aplicación responde; si no responde, vuelve atrás sola.', 'Revertir, Restaurar y Reiniciar están en el mismo sitio.'] },
        { title: 'Módulos', text: 'En Módulos enciendes o apagas cada módulo para la empresa. Un módulo apagado desaparece del menú y su API rechaza las peticiones.' },
      ],
    },
  },
};
