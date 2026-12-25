import type { HelpBook } from '@platform/contracts';

export const help: HelpBook = {
  en: {
    title: 'User provisioning',
    summary: 'Create the account of a new person in Active Directory and Microsoft 365 with the right groups.',
    sections: [
      { title: 'How it works', text: 'You describe the person, review exactly what would be created, and confirm. While the module is in simulation, nothing is created anywhere: requests only show what would happen. A real creation needs the directory connection switched on by an administrator.' },
      { title: 'Set it up (administrator)', steps: ['Open Settings, Active Directory: fill in the domain controller, the sign-in address suffix and the unit where new accounts go.', 'Open How it is and press Try the connections now.', 'Run some creations in simulation. When everything is right, turn real changes on in What may be changed.'] },
      { title: 'Create a user', steps: ['Open New user and type the first and last name. Department, office and title help to find what the role has.', 'Choose what they should have: the same as another person, the same as their role, or one by one. The list beside shows everything, and any of it can be taken out.', 'Press See what will be created, read it and create. Groups that give power over the directory ask for a reason and your password.'] },
      { title: 'Afterwards', steps: ['Now shows each new person until they have everything, and says what needs a look.', 'Hand over the temporary password within 24 hours: it is shown only once.', 'Microsoft 365 groups are given on their own when the account arrives there and has its license.', 'If you solved something in another way, press It is taken care of.'] },
      { title: 'Groups of a person', text: 'Find somebody by name to see the groups they are in. What can be changed is first; each change asks for a reason and your password. History keeps the requests, the group changes and, for administrators, all the activity.' },
    ],
  },
  es: {
    title: 'Alta de usuarios',
    summary: 'Crea la cuenta de una persona nueva en Active Directory y Microsoft 365 con los grupos correctos.',
    sections: [
      { title: 'Cómo funciona', text: 'Describes a la persona, revisas exactamente qué se crearía y confirmas. Mientras el módulo está en simulación no se crea nada en ningún sitio: las solicitudes solo muestran lo que pasaría. Una creación real necesita que un administrador active la conexión con el directorio.' },
      { title: 'Configurarlo (administrador)', steps: ['Abre Ajustes, Active Directory: completa el controlador de dominio, el sufijo de la dirección de inicio de sesión y la unidad donde van las cuentas nuevas.', 'Abre Cómo está y pulsa Probar las conexiones ahora.', 'Haz algunas altas en simulación. Cuando todo esté bien, enciende los cambios reales en Qué se puede cambiar.'] },
      { title: 'Crear un usuario', steps: ['Abre Nuevo usuario y escribe el nombre y el apellido. El departamento, la oficina y el puesto ayudan a encontrar lo que tiene ese puesto.', 'Elige qué debe tener: lo mismo que otra persona, lo mismo que su puesto, o uno por uno. La lista de al lado muestra todo, y de ahí se puede quitar cualquiera.', 'Pulsa Ver lo que se va a crear, léelo y crea. Los grupos que dan poder sobre el directorio piden un motivo y tu contraseña.'] },
      { title: 'Después', steps: ['Ahora muestra a cada persona nueva hasta que tiene todo, y dice qué hay que mirar.', 'Entrega la contraseña temporal antes de 24 horas: se muestra una sola vez.', 'Los grupos de Microsoft 365 se dan solos cuando la cuenta llega allí y tiene su licencia.', 'Si resolviste algo de otra forma, pulsa Ya está resuelto.'] },
      { title: 'Pertenencia a grupos', text: 'Busca a alguien por su nombre para ver en qué grupos está. Lo que se puede cambiar va primero; cada cambio pide un motivo y tu contraseña. El Historial guarda las solicitudes, los cambios de grupos y, para administradores, toda la actividad.' },
    ],
  },
};
