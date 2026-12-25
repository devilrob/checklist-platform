import type { HelpBook } from '@platform/contracts';

export const help: HelpBook = {
  en: {
    title: 'IT notifications',
    summary: 'Notices to the company about outages, maintenance and other messages, with a public status page.',
    sections: [
      { title: 'How it works', text: 'You write a notice, it goes out by email, and you tell how it is going until it is finished. Outage and maintenance notices carry a link to a public page that anyone can read without signing in.' },
      { title: 'Set it up (administrator)', steps: ['Connect the mail server under Configuration, Mail.', 'Open Settings and type the public address of this application; outage and maintenance notices cannot be sent without it.', 'Write who receives notices. If you like, change how they look under Templates.'] },
      { title: 'Send a notice', steps: ['Open New notice and choose what it is about.', 'Write what is happening. The email is drawn beside it while you type.', 'Check who receives it, and choose Now or Later.', 'Press Send a test to me to try it on yourself, or Send notice. What you typed stays if you go to another screen.'] },
      { title: 'Tell how it is going', text: 'Under Now, choose the notice, say how it is, write a line and press Publish and email. Only IT leaves a note that is neither emailed nor public. When it is over, choose Resolved or Completed.' },
      { title: 'When something is in red', text: 'The email failed: see why under Emails and send it again. It should have started, or be over: say how the maintenance goes. A day without news: people are still waiting for a word about the outage.' },
      { title: 'Stop, find and archive', text: 'A notice for later has a button Do not send it. History has every notice, with a search. Archiving takes a notice out of the lists and closes its public page; it can be restored.' },
    ],
  },
  es: {
    title: 'Avisos de TI',
    summary: 'Avisos a la empresa sobre caídas, mantenimientos y otros mensajes, con una página pública de estado.',
    sections: [
      { title: 'Cómo funciona', text: 'Escribes un aviso, sale por correo y cuentas cómo va hasta que termina. Los avisos de caída y mantenimiento llevan un enlace a una página pública que cualquiera lee sin iniciar sesión.' },
      { title: 'Configurarlo (administrador)', steps: ['Conecta el servidor de correo en Configuración, Correo.', 'Abre Ajustes y escribe la dirección pública de esta aplicación; sin ella no se pueden enviar avisos de caída ni de mantenimiento.', 'Escribe quién recibe los avisos. Si quieres, cambia cómo se ven en Plantillas.'] },
      { title: 'Enviar un aviso', steps: ['Abre Nuevo aviso y elige de qué se trata.', 'Escribe qué está pasando. El correo se dibuja al lado mientras escribes.', 'Revisa quién lo recibe y elige Ahora o Más tarde.', 'Pulsa Enviarme una prueba para probarlo contigo, o Enviar aviso. Lo escrito se conserva si vas a otra pantalla.'] },
      { title: 'Contar cómo va', text: 'En Ahora, elige el aviso, di cómo está, escribe una línea y pulsa Publicar y enviar. Solo TI deja una nota que no se envía ni es pública. Al terminar, elige Resuelto o Completado.' },
      { title: 'Cuando algo sale en rojo', text: 'El correo falló: mira el motivo en Correos y envíalo otra vez. Ya debería haber empezado o terminado: di cómo va el mantenimiento. Un día sin novedades: la gente sigue esperando noticias de la caída.' },
      { title: 'Detener, buscar y archivar', text: 'Un aviso para más tarde tiene un botón No enviarlo. Historial tiene todos los avisos, con un buscador. Archivar saca un aviso de las listas y cierra su página pública; se puede restaurar.' },
    ],
  },
};
