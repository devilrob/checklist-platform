import type { HelpBook } from '@platform/contracts';

export const help: HelpBook = {
  en: {
    title: 'Printer PINs',
    summary: 'The PIN each person uses at the printers: created, emailed and exported for the print system.',
    sections: [
      { title: 'How it works', text: 'A PIN works when the printers know it and the person has it. Now shows who is missing one of the two, so that nobody is forgotten.' },
      { title: 'Set it up', steps: ['Open Settings and add the departments.', 'In Printers and PIN, type the usual domain and the permission set, with the name it has in HP.', 'In The email, write what people will read. It is drawn beside it.', 'Bring the first people with People from a file, or add them one by one.'] },
      { title: 'A new person', steps: ['Open Add person and write who it is. The PIN is made on its own.', 'Leave Email the PIN now ticked, or do it later from Now.', 'In Now, download the file for HP, load it in the HP print system and delete the file: it is not encrypted.'] },
      { title: 'It was done in another way', text: 'If somebody already has their PIN, or the printers already know it, choose them and press It is already done. Nothing is sent and no file is made.' },
      { title: 'A new PIN or a new name', text: 'After a new PIN, both steps are asked for again. After a change of name, address or domain, only the printers are.' },
      { title: 'Seeing a PIN', text: 'Open the person in People and press Show PIN. It hides on its own after half a minute, and History keeps who saw it.' },
      { title: 'Somebody leaves', text: 'Make them inactive or delete them, and remove them in the HP print system too: this application only makes the file. Deleted people are in the trash, in History.' },
    ],
  },
  es: {
    title: 'PIN de impresora',
    summary: 'El PIN que cada persona usa en las impresoras: se crea, se envía por correo y se exporta para el sistema de impresión.',
    sections: [
      { title: 'Cómo funciona', text: 'Un PIN sirve cuando las impresoras lo conocen y la persona lo tiene. Ahora muestra a quién le falta una de las dos cosas, para que nadie se olvide.' },
      { title: 'Configurarlo', steps: ['Abre Ajustes y agrega los departamentos.', 'En Impresoras y PIN, escribe el dominio habitual y el conjunto de permisos, con el nombre que tiene en HP.', 'En El correo, escribe lo que leerán las personas. Se dibuja al lado.', 'Trae las primeras personas con Personas desde un archivo, o agrégalas una por una.'] },
      { title: 'Una persona nueva', steps: ['Abre Agregar persona y escribe quién es. El PIN se genera solo.', 'Deja marcado Enviar el PIN ahora, o hazlo después desde Ahora.', 'En Ahora, descarga el archivo para HP, cárgalo en el sistema de impresión de HP y borra el archivo: no va cifrado.'] },
      { title: 'Se hizo de otra forma', text: 'Si alguien ya tiene su PIN, o las impresoras ya lo conocen, elige a esa persona y pulsa Ya está hecho. No se envía nada ni se hace ningún archivo.' },
      { title: 'Un PIN o un nombre nuevo', text: 'Después de un PIN nuevo se vuelven a pedir los dos pasos. Después de cambiar el nombre, el correo o el dominio, solo el de las impresoras.' },
      { title: 'Ver un PIN', text: 'Abre la persona en Personas y pulsa Mostrar PIN. Se oculta solo a los treinta segundos, y el Historial guarda quién lo vio.' },
      { title: 'Alguien se va', text: 'Ponla inactiva o bórrala, y quítala también en el sistema de impresión de HP: esta aplicación solo hace el archivo. Las personas borradas están en la papelera, en Historial.' },
    ],
  },
};
