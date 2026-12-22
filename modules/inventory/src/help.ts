import type { HelpBook } from '@platform/contracts';

export const help: HelpBook = {
  en: {
    title: 'Inventory',
    summary: 'One list of every device, joined from the systems that know about it, with what each one is missing.',
    sections: [
      { title: 'How it works', text: 'Each system (directory, management tools, protection, scanners) gives its own list of devices. Inventory joins them by name and address and shows, for every device, which systems know it and which do not. A device missing from a system where it should be is a gap.' },
      { title: 'Bring the data in', steps: ['Systems that can be read are read by themselves every day at 6:00; press Sync all to read them now.', 'For the others, press Upload on the system card and choose its export file. Not sure which system a file is from? Use the detect card and the file is recognised.', 'The verdict at the top says how many systems are up to date, failed or not loaded.'] },
      { title: 'Read the result', steps: ['Devices lists everything with filters under Filters; Download CSV saves the current view.', 'Open a device to see what each system says about it.', 'Notes lets you explain a gap on purpose; an approved exception stops counting as open.'] },
      { title: 'Reports', text: 'Generate report builds the Excel workbook; Generate and send also emails it. Both read the systems first, so the report is as new as possible. Each report is kept to download again.' },
      { title: 'Vulnerabilities', text: 'The Vulnerabilities tab follows findings from the scanner by owner and by how long they have been open, with coverage and exceptions. Settings holds the rules, the monthly email and the setup of each system.' },
    ],
  },
  es: {
    title: 'Inventario',
    summary: 'Una sola lista de todos los equipos, unida desde los sistemas que los conocen, con lo que le falta a cada uno.',
    sections: [
      { title: 'Cómo funciona', text: 'Cada sistema (directorio, herramientas de gestión, protección, escáneres) entrega su propia lista de equipos. Inventario las une por nombre y dirección y muestra, de cada equipo, qué sistemas lo conocen y cuáles no. Un equipo que falta en un sistema donde debería estar es una brecha.' },
      { title: 'Traer los datos', steps: ['Los sistemas que se pueden leer se leen solos cada día a las 6:00; pulsa Sincronizar todo para leerlos ahora.', 'Para los demás, pulsa Subir en la tarjeta del sistema y elige su archivo de exportación. ¿No sabes de qué sistema es un archivo? Usa la tarjeta de detección y se reconoce solo.', 'El veredicto de arriba dice cuántos sistemas están al día, con error o sin cargar.'] },
      { title: 'Leer el resultado', steps: ['Equipos lista todo, con filtros en Filtros; Descargar CSV guarda la vista actual.', 'Abre un equipo para ver lo que dice cada sistema de él.', 'Notas permite explicar una brecha a propósito; una excepción aprobada deja de contar como abierta.'] },
      { title: 'Reportes', text: 'Generar reporte arma el libro de Excel; Generar y enviar además lo manda por correo. Ambos leen primero los sistemas, así el reporte es lo más reciente posible. Cada reporte se guarda para descargarlo otra vez.' },
      { title: 'Vulnerabilidades', text: 'La pestaña Vulnerabilidades sigue los hallazgos del escáner por responsable y por cuánto llevan abiertos, con cobertura y excepciones. Ajustes tiene las reglas, el correo mensual y la configuración de cada sistema.' },
    ],
  },
};
