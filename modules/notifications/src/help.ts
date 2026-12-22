import type { HelpBook } from '@platform/contracts';

export const help: HelpBook = {
  en: {
    title: 'IT notifications',
    summary: 'Notices to the company about outages, maintenance and other messages, with a public status page.',
    sections: [
      { title: 'How it works', text: 'You write a notice, choose its kind (outage, maintenance, general message, data loss alert), preview it and send it by email. Outage and maintenance notices carry a link to a public status page that you keep updating until it is closed.' },
      { title: 'Set it up (administrator)', steps: ['Make sure mail is connected under Configuration, Mail.', 'Open Settings and type the public address of this application; outage and maintenance notices cannot be sent without it.', 'Choose the default recipients and, if you like, your own templates under Templates.'] },
      { title: 'Send a notice', steps: ['Open New notice and choose the kind.', 'Fill the fields marked with *; the rest is under More details.', 'Add the recipients. Use Send later to schedule it.', 'Press Preview to see the email, Send a test to me to try it on yourself, then Send notice.'] },
      { title: 'Follow it', text: 'Open a notice to add updates, close it and see who it went to. People with the public link see the same updates on the status page. Notices list can be filtered and archived.' },
    ],
  },
  es: {
    title: 'Avisos de TI',
    summary: 'Avisos a la empresa sobre caídas, mantenimientos y otros mensajes, con una página pública de estado.',
    sections: [
      { title: 'Cómo funciona', text: 'Escribes un aviso, eliges su tipo (caída, mantenimiento, mensaje general, alerta de pérdida de datos), lo previsualizas y lo envías por correo. Los avisos de caída y mantenimiento llevan un enlace a una página pública de estado que sigues actualizando hasta cerrarlo.' },
      { title: 'Configurarlo (administrador)', steps: ['Comprueba que el correo esté conectado en Configuración, Correo.', 'Abre Ajustes y escribe la dirección pública de esta aplicación; sin ella no se pueden enviar avisos de caída ni de mantenimiento.', 'Elige los destinatarios por defecto y, si quieres, tus propias plantillas en Plantillas.'] },
      { title: 'Enviar un aviso', steps: ['Abre Nuevo aviso y elige el tipo.', 'Llena los campos marcados con *; el resto está en Más datos.', 'Agrega los destinatarios. Usa Enviar después para programarlo.', 'Pulsa Vista previa para ver el correo, Enviar prueba a mí para probarlo contigo, y luego Enviar aviso.'] },
      { title: 'Darle seguimiento', text: 'Abre un aviso para agregar actualizaciones, cerrarlo y ver a quién llegó. Quien tenga el enlace público ve las mismas actualizaciones en la página de estado. La lista de avisos se puede filtrar y archivar.' },
    ],
  },
};
