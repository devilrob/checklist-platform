import type { HelpBook } from '@platform/contracts';

export const help: HelpBook = {
  en: {
    title: 'Inventory',
    summary: 'One list of every device, joined from the systems that know about it, with what each one is missing.',
    sections: [
      { title: 'How it works', text: 'Each system (directory, management tools, protection, scanners) gives its own list of devices. Inventory joins them by name and address and shows, for every device, which systems know it and which do not. A device missing from a system where it should be is a gap.' },
      { title: 'Bring the data in', steps: ['Systems that are switched on are read by themselves every day at 6:00. The Sources tab shows each one; press Sync all there to read them now.', 'For the others, press Upload export in the Sources tab and choose the file. Not sure which system a file is from? Use Choose a file below the list and it is recognised.', 'The first step at the top of Devices says how many sources are up to date, failed or not loaded.'] },
      { title: 'Read the result', steps: ['Follow the three steps at the top: the data, the notes, the report. The one to do now is marked.', 'Devices opens on the ones that need something. Press a kind (laptops, servers...) or a button above the list to change what it shows; Download this list saves it.', 'Press a device to open it beside the list: what is wrong, what to do, and where it is.', 'Notes lets you explain a gap on purpose; an approved exception stops counting as open.'] },
      { title: 'Reports', text: 'In the Reports tab, or in the third step, Generate the report builds the Excel workbook; Generate and send it also emails it. Both read the systems first, so the report is as new as possible. Each report is kept to download again.' },
      { title: 'Vulnerabilities', text: 'The Vulnerabilities tab follows findings from the scanner by owner and by how long they have been open, with coverage and exceptions. Settings holds the rules, the monthly email and the setup of each system.' },
    ],
  },
  es: {
    title: 'Inventario',
    summary: 'Una sola lista de todos los equipos, unida desde los sistemas que los conocen, con lo que le falta a cada uno.',
    sections: [
      { title: 'Cómo funciona', text: 'Cada sistema (directorio, herramientas de gestión, protección, escáneres) entrega su propia lista de equipos. Inventario las une por nombre y dirección y muestra, de cada equipo, qué sistemas lo conocen y cuáles no. Un equipo que falta en un sistema donde debería estar es una brecha.' },
      { title: 'Traer los datos', steps: ['Los sistemas encendidos se leen solos cada día a las 6:00. La pestaña Fuentes muestra cada uno; pulsa ahí Sincronizar todo para leerlos ahora.', 'Para los demás, pulsa Subir exportación en la pestaña Fuentes y elige el archivo. ¿No sabes de qué sistema es? Usa Elegir archivo debajo de la lista y se reconoce solo.', 'El primer paso, arriba en Equipos, dice cuántas fuentes están al día, con error o sin cargar.'] },
      { title: 'Leer el resultado', steps: ['Sigue los tres pasos de arriba: los datos, las notas, el reporte. El que toca ahora está marcado.', 'Equipos se abre con los que necesitan algo. Pulsa un tipo (laptops, servidores...) o un botón encima de la lista para cambiar lo que muestra; Descargar esta lista la guarda.', 'Pulsa un equipo para abrirlo al lado de la lista: qué le pasa, qué hacer y dónde está.', 'Notas permite explicar una brecha a propósito; una excepción aprobada deja de contar como abierta.'] },
      { title: 'Reportes', text: 'En la pestaña Reportes, o en el tercer paso, Generar el reporte arma el libro de Excel; Generar y enviar además lo manda por correo. Ambos leen primero los sistemas, así el reporte es lo más reciente posible. Cada reporte se guarda para descargarlo otra vez.' },
      { title: 'Vulnerabilidades', text: 'La pestaña Vulnerabilidades sigue los hallazgos del escáner por responsable y por cuánto llevan abiertos, con cobertura y excepciones. Ajustes tiene las reglas, el correo mensual y la configuración de cada sistema.' },
    ],
  },
};
