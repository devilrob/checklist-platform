import type { HelpBook } from '@platform/contracts';

export const help: HelpBook = {
  en: {
    title: 'Closet inspections',
    summary: 'A periodic check of each network closet, with the same fields every time and a record of who did it.',
    sections: [
      { title: 'How it works', text: 'Each closet is inspected with a form of fields (temperature, cleanliness, labels, whatever the company needs). Every inspection is saved with its date and author, and the report goes by email.' },
      { title: 'Set it up (administrator)', steps: ['Open Closets and add each closet to inspect.', 'Open Inspection fields and choose what is asked in every inspection.', 'Open Settings for recipients and how often a closet is expected to be inspected.'] },
      { title: 'Inspect a closet', steps: ['Open Inspect and pick the closet.', 'Fill the fields; a reading that is outside its range asks for a note.', 'Save. Only one inspection per closet per day is kept; the screen tells you if today is already done.'] },
      { title: 'Follow up', text: 'History has every inspection. Overdue shows which closets are late. Home counts the closets that have gone more than 30 days without one.' },
    ],
  },
  es: {
    title: 'Inspección de armarios',
    summary: 'Una revisión periódica de cada armario de red, con los mismos campos cada vez y un registro de quién la hizo.',
    sections: [
      { title: 'Cómo funciona', text: 'Cada armario se inspecciona con un formulario de campos (temperatura, limpieza, etiquetas, lo que la empresa necesite). Cada inspección se guarda con su fecha y su autor, y el reporte sale por correo.' },
      { title: 'Configurarlo (administrador)', steps: ['Abre Armarios y agrega cada armario a inspeccionar.', 'Abre Campos de la inspección y elige lo que se pregunta en cada inspección.', 'Abre Ajustes para los destinatarios y cada cuánto se espera una inspección.'] },
      { title: 'Inspeccionar un armario', steps: ['Abre Inspeccionar y elige el armario.', 'Llena los campos; una lectura fuera de su rango pide una nota.', 'Guarda. Solo se conserva una inspección por armario al día; la pantalla avisa si hoy ya está hecha.'] },
      { title: 'Dar seguimiento', text: 'Historial tiene todas las inspecciones. Atrasos muestra qué armarios van atrasados. Inicio cuenta los armarios que llevan más de 30 días sin una.' },
    ],
  },
};
