import type { HelpBook } from '@platform/contracts';

export const help: HelpBook = {
  en: {
    title: 'User provisioning',
    summary: 'Create the account of a new person in Active Directory and Microsoft 365 with the right groups.',
    sections: [
      { title: 'How it works', text: 'You describe the person, review exactly what would be created, and confirm. While the module is in simulation, nothing is created anywhere: requests only show what would happen. A real creation needs the directory connection switched on by an administrator.' },
      { title: 'Set it up (administrator)', steps: ['Open Settings and set the sign-in address suffix and the default organizational unit; New user stays blocked until they are set.', 'Choose the mode: simulation first, real creation only when the connection has been tested.', 'Open Health to see whether the directory and Microsoft 365 answer.'] },
      { title: 'Create a user', steps: ['Open New user. Optionally copy the groups of a similar person by typing their username.', 'Type first and last name; open More details for username, unit, department and the rest.', 'Add the Active Directory and Microsoft 365 groups.', 'Press Review to see what would be created, then confirm. Groups that give power over the directory ask for a reason and your password.'] },
      { title: 'Afterwards', text: 'Requests lists what was asked and its state. Group membership reviews group membership. Activity records every action and who did it.' },
    ],
  },
  es: {
    title: 'Alta de usuarios',
    summary: 'Crea la cuenta de una persona nueva en Active Directory y Microsoft 365 con los grupos correctos.',
    sections: [
      { title: 'Cómo funciona', text: 'Describes a la persona, revisas exactamente qué se crearía y confirmas. Mientras el módulo está en simulación no se crea nada en ningún sitio: las solicitudes solo muestran lo que pasaría. Una creación real necesita que un administrador active la conexión con el directorio.' },
      { title: 'Configurarlo (administrador)', steps: ['Abre Ajustes y pon el sufijo de la dirección de inicio de sesión y la unidad organizativa predeterminada; Nuevo usuario queda bloqueado hasta que estén puestos.', 'Elige el modo: primero simulación, creación real solo cuando se probó la conexión.', 'Abre Salud para ver si el directorio y Microsoft 365 responden.'] },
      { title: 'Crear un usuario', steps: ['Abre Nuevo usuario. Si quieres, copia los grupos de una persona parecida escribiendo su usuario.', 'Escribe nombre y apellido; abre Más datos para usuario, unidad, departamento y lo demás.', 'Agrega los grupos de Active Directory y de Microsoft 365.', 'Pulsa Revisar para ver qué se crearía y luego confirma. Los grupos que dan poder sobre el directorio piden un motivo y tu contraseña.'] },
      { title: 'Después', text: 'Solicitudes lista lo pedido y su estado. Pertenencia a grupos revisa la pertenencia a grupos. Actividad registra cada acción y quién la hizo.' },
    ],
  },
};
