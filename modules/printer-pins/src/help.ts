import type { HelpBook } from '@platform/contracts';

export const help: HelpBook = {
  en: {
    title: 'Printer PINs',
    summary: 'The PIN each person uses at the printers: created, emailed and exported for the print system.',
    sections: [
      { title: 'How it works', text: 'Every person has a PIN. You can create it, email it to them, show it when needed and export the list in the format the print system imports. Showing a PIN is recorded in Activity.' },
      { title: 'Set it up', steps: ['Open Settings and add the departments.', 'Type the default domain and the email text under Settings.', 'Import the first list of people with Import people, or add them one by one.'] },
      { title: 'Every day', steps: ['Add person to create one; the PIN can be emailed at once.', 'Select people in the list to send their PIN, export the file or change their department.', 'Use Show PIN on a person only when they need to hear it; that is logged.'] },
      { title: 'Deleting', text: 'A deleted person goes to the trash under Settings and can be restored. Activity shows who did what and when.' },
    ],
  },
  es: {
    title: 'PIN de impresora',
    summary: 'El PIN que cada persona usa en las impresoras: se crea, se envía por correo y se exporta para el sistema de impresión.',
    sections: [
      { title: 'Cómo funciona', text: 'Cada persona tiene un PIN. Puedes crearlo, enviárselo por correo, mostrarlo cuando haga falta y exportar la lista en el formato que importa el sistema de impresión. Mostrar un PIN queda registrado en Actividad.' },
      { title: 'Configurarlo', steps: ['Abre Ajustes y agrega los departamentos.', 'Escribe el dominio por defecto y el texto del correo en Ajustes.', 'Importa la primera lista de personas con Importar personas, o agrégalas una por una.'] },
      { title: 'Cada día', steps: ['Agregar persona crea una; el PIN puede enviarse por correo al momento.', 'Selecciona personas en la lista para enviar su PIN, exportar el archivo o cambiar su departamento.', 'Usa Mostrar PIN en una persona solo cuando necesite escucharlo; queda registrado.'] },
      { title: 'Eliminar', text: 'Una persona eliminada va a la papelera en Ajustes y se puede restaurar. Actividad muestra quién hizo qué y cuándo.' },
    ],
  },
};
