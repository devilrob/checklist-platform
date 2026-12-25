import type { HelpBook } from '@platform/contracts';

export const help: HelpBook = {
  en: {
    title: 'Closet inspections',
    summary: 'A regular look at each network closet, with the same points every time and a record of who did it.',
    sections: [
      { title: 'How it works', text: 'An administrator lists the closets and the points to check. Each day the application asks for the closets that have waited longest. Someone goes there, answers the points and sends it. The report goes by email and stays in History.' },
      { title: 'Set it up (administrator)', steps: ['Open Closets and add each one; the form stays ready for the next.', 'Open Points and write what is checked, with its possible answers. A point can follow a reading (temperature, humidity or battery).', 'Open Settings to choose how many closets are asked for each day, by what time, and who receives the report.'] },
      { title: 'Inspect a closet', steps: ['Open Today. The first closet to do is already open; any other can be chosen above.', 'Follow the steps on the right: answer each point, add photos if any, and send.', 'Use the readings fills in the points that the PDU and UPS answer by themselves. If you choose something else, it is recorded.', 'You can leave and come back: your answers are kept as a draft.', 'If the closet was already inspected today the screen says who did it, and another inspection is only recorded if you ask for it.'] },
      { title: 'Follow up', text: 'History has every inspection; press a date to open it beside the list. Calendar shows which days were done, how long each closet has waited and which ones come next. Home counts the closets with more than 30 days without one.' },
    ],
  },
  es: {
    title: 'Inspecciones de closets',
    summary: 'Una revisión periódica de cada closet de red, con los mismos puntos cada vez y un registro de quién la hizo.',
    sections: [
      { title: 'Cómo funciona', text: 'Un administrador anota los closets y los puntos a revisar. Cada día la aplicación pide los closets que llevan más tiempo esperando. Alguien va, responde los puntos y lo envía. El reporte sale por correo y queda en Historial.' },
      { title: 'Configurarlo (administrador)', steps: ['Abre Closets y agrega cada uno; el formulario queda listo para el siguiente.', 'Abre Puntos y escribe qué se revisa, con sus respuestas posibles. Un punto puede seguir una lectura (temperatura, humedad o batería).', 'Abre Ajustes para elegir cuántos closets se piden cada día, antes de qué hora y quién recibe el reporte.'] },
      { title: 'Inspeccionar un closet', steps: ['Abre Hoy. El primer closet por hacer ya está abierto; arriba puedes elegir cualquier otro.', 'Sigue los pasos de la derecha: responde cada punto, agrega fotos si hay, y envía.', 'Usar las lecturas llena los puntos que la PDU y el UPS responden solos. Si eliges otra cosa, queda registrado.', 'Puedes salir y volver: tus respuestas quedan como borrador.', 'Si el closet ya se inspeccionó hoy, la pantalla dice quién lo hizo, y solo se registra otra inspección si la pides.'] },
      { title: 'Dar seguimiento', text: 'Historial tiene todas las inspecciones; pulsa una fecha para abrirla al lado de la lista. Calendario muestra qué días se cumplieron, cuánto lleva esperando cada closet y cuáles siguen. Inicio cuenta los closets con más de 30 días sin una.' },
    ],
  },
};
