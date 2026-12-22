import type { HelpBook } from '@platform/contracts';

export const help: HelpBook = {
  en: {
    title: 'Daily checklist',
    summary: 'A list of points someone checks every day, signed and sent by email as proof it was done.',
    sections: [
      { title: 'How it works', text: 'An administrator builds a checklist once (a template). Each day the person on duty opens Run checklist, answers each row, signs and sends. The report goes by email and stays in History.' },
      { title: 'Set it up (administrator)', steps: ['Open Templates and create the first template: its name, its rows, and the days and due time.', 'Choose who receives the report in the template.', 'Check Settings for the email subject.', 'Make sure mail is connected under Configuration, Mail; without it nothing is sent.'] },
      { title: 'Run it each day', steps: ['Open Run checklist and pick the template.', 'Answer every row. A row linked to the network or to power shows what the system found; if the system cannot confirm it, write a note.', 'Add evidence if the row asks for it.', 'Sign and send. Sending twice by mistake never makes two reports.'] },
      { title: 'See what was done', text: 'History lists every report with its PDF. Compliance shows a calendar: which days were sent and which were missed. Home shows today at a glance.' },
    ],
  },
  es: {
    title: 'Checklist diario',
    summary: 'Una lista de puntos que alguien revisa cada día, firmada y enviada por correo como prueba de que se hizo.',
    sections: [
      { title: 'Cómo funciona', text: 'Un administrador arma el checklist una vez (una plantilla). Cada día la persona de turno abre Ejecutar, responde cada fila, firma y envía. El reporte sale por correo y queda en Historial.' },
      { title: 'Configurarlo (administrador)', steps: ['Abre Plantillas y crea la primera: su nombre, sus filas, los días y la hora límite.', 'Elige en la plantilla quién recibe el reporte.', 'Revisa en Ajustes el asunto del correo.', 'Comprueba que el correo esté conectado en Configuración, Correo; sin él no se envía nada.'] },
      { title: 'Ejecutarlo cada día', steps: ['Abre Ejecutar y elige la plantilla.', 'Responde todas las filas. Una fila ligada a la red o a la energía muestra lo que encontró el sistema; si no puede confirmarlo, escribe una nota.', 'Agrega evidencia si la fila la pide.', 'Firma y envía. Enviar dos veces por error nunca crea dos reportes.'] },
      { title: 'Ver lo que se hizo', text: 'Historial lista cada reporte con su PDF. Cumplimiento muestra un calendario: qué días se enviaron y cuáles se perdieron. Inicio resume el día de hoy.' },
    ],
  },
};
