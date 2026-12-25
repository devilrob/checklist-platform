import type { HelpBook } from '@platform/contracts';

export const help: HelpBook = {
  en: {
    title: 'Checklist',
    summary: 'Lists of points someone checks every day, on some days or when needed, signed and sent by email as proof it was done.',
    sections: [
      { title: 'How it works', text: 'An administrator writes a checklist once. The person on duty opens Today, answers each point and sends it. The report goes by email and stays in History.' },
      { title: 'Set it up (administrator)', steps: ['Open Templates and press New checklist: write its points, one line each, and its name.', 'Choose when it is due: every day, Monday to Friday, chosen days, or only when needed. A due time is optional; with one, people are told when it was not sent.', 'In Settings, write who receives the reports and the email subject. They are the same for every checklist.', 'To delete one, press Delete in Templates. What was sent with it stays in History. To stop using it for a while, open it and switch it off.', 'Make sure mail is connected under Configuration, Mail; without it nothing is sent.'] },
      { title: 'Fill it in', steps: ['Open Today. The most urgent checklist is already open; the buttons above show the others and how each one stands.', 'Follow the steps on the right: answer each point, add photos or files if any, and send.', 'If something failed, say what. A point the system reads by itself shows what it found; if it could not read it, write a note.', 'You can leave and come back: your answers are kept as a draft.'] },
      { title: 'See what was done', text: 'History lists every report; press a date to open it beside the list, with its PDF. Calendar shows which days were sent and which were missed; press a day that was sent to see it.' },
    ],
  },
  es: {
    title: 'Checklist',
    summary: 'Listas de puntos que alguien revisa cada día, algunos días o cuando hace falta, firmadas y enviadas por correo como prueba de que se hizo.',
    sections: [
      { title: 'Cómo funciona', text: 'Un administrador escribe el checklist una vez. La persona de turno abre Hoy, responde cada punto y lo envía. El reporte sale por correo y queda en Historial.' },
      { title: 'Configurarlo (administrador)', steps: ['Abre Plantillas y pulsa Nuevo checklist: escribe sus puntos, uno por línea, y su nombre.', 'Elige cuándo toca: todos los días, lunes a viernes, algunos días, o solo cuando haga falta. La hora límite es opcional; si la pones, se avisa cuando no se envió.', 'En Ajustes, escribe quién recibe los reportes y el asunto del correo. Son los mismos para todos los checklists.', 'Para borrar uno, pulsa Borrar en Plantillas. Lo que se envió con él queda en Historial. Para dejar de usarlo un tiempo, ábrelo y apágalo.', 'Comprueba que el correo esté conectado en Configuración, Correo; sin él no se envía nada.'] },
      { title: 'Llenarlo', steps: ['Abre Hoy. El checklist más urgente ya está abierto; los botones de arriba muestran los demás y cómo va cada uno.', 'Sigue los pasos de la derecha: responde cada punto, agrega fotos o archivos si hay, y envía.', 'Si algo falló, escribe qué. Un punto que el sistema lee solo muestra lo que encontró; si no pudo leerlo, escribe una nota.', 'Puedes salir y volver: tus respuestas quedan como borrador.'] },
      { title: 'Ver lo que se hizo', text: 'Historial lista cada reporte; pulsa una fecha para abrirlo al lado de la lista, con su PDF. Calendario muestra qué días se enviaron y cuáles faltaron; pulsa un día enviado para verlo.' },
    ],
  },
};
