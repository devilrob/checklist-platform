import type { HelpBook } from '@platform/contracts';

export const help: HelpBook = {
  en: {
    title: 'Inventory',
    summary: 'One list of every device, joined from the systems that know about it, with what each one is missing.',
    sections: [
      { title: 'How it works', text: 'Each system (directory, management tools, protection, scanners) gives its own list of devices. Inventory joins them by name and address and shows, for every device, which systems know it and which do not. A device missing from a system where it should be is a gap.' },
      { title: 'Bring the data in', steps: ['Systems that are switched on are read by themselves every day at 6:00. The Sources tab shows each one; press Sync all there to read them now.', 'For the others, press Upload export in the Sources tab and choose the file. Not sure which system a file is from? Use Choose a file below the list and it is recognised.', 'The first step at the top of Devices says how many sources are up to date, failed or not loaded.'] },
      { title: 'Read the result', steps: ['Follow the three steps at the top: the data, the notes, the report. The one to do now is marked.', 'Devices opens on the ones that need something. Press a kind (laptops, servers...) or a button above the list to change what it shows; Download this list saves it.', 'Press a device to open it beside the list: what is wrong, what to do, and where it is.', 'Notes shows the devices whose gap nobody has explained. Press one, write why, and Save and go to the next takes you through the list; an approved exception stops counting as open.'] },
      { title: 'Reports', text: 'In the Reports tab, or in the third step, Generate the report builds the Excel workbook; Generate and send it also emails it. Both read the systems first, so the report is as new as possible. Each report is kept to download again.' },
      { title: 'Vulnerabilities', steps: ['To fix lists what the scanner found, the worst first. Press one to open it.', 'Follow its four steps: someone takes it, it is being fixed, write what was done, and the next scan confirms it. Only the step that comes now asks for something.', 'If it cannot be fixed now, ask there for the risk to be accepted for a time, or mark it as a false alarm.', 'Devices scanned says which devices no valid scan covers, and How it is going shows the progress month by month.'] },
      { title: 'Settings', text: 'One section for each question: where each device must be, how each system is read, how a device is recognised, the notes, the monthly report and the vulnerability terms. Save keeps what you changed in all of them, and each one can go back to the factory values.' },
    ],
  },
  es: {
    title: 'Inventario',
    summary: 'Una sola lista de todos los equipos, unida desde los sistemas que los conocen, con lo que le falta a cada uno.',
    sections: [
      { title: 'Cómo funciona', text: 'Cada sistema (directorio, herramientas de gestión, protección, escáneres) entrega su propia lista de equipos. Inventario las une por nombre y dirección y muestra, de cada equipo, qué sistemas lo conocen y cuáles no. Un equipo que falta en un sistema donde debería estar es una brecha.' },
      { title: 'Traer los datos', steps: ['Los sistemas encendidos se leen solos cada día a las 6:00. La pestaña Fuentes muestra cada uno; pulsa ahí Sincronizar todo para leerlos ahora.', 'Para los demás, pulsa Subir exportación en la pestaña Fuentes y elige el archivo. ¿No sabes de qué sistema es? Usa Elegir archivo debajo de la lista y se reconoce solo.', 'El primer paso, arriba en Equipos, dice cuántas fuentes están al día, con error o sin cargar.'] },
      { title: 'Leer el resultado', steps: ['Sigue los tres pasos de arriba: los datos, las notas, el reporte. El que toca ahora está marcado.', 'Equipos se abre con los que necesitan algo. Pulsa un tipo (laptops, servidores...) o un botón encima de la lista para cambiar lo que muestra; Descargar esta lista la guarda.', 'Pulsa un equipo para abrirlo al lado de la lista: qué le pasa, qué hacer y dónde está.', 'Notas muestra los equipos cuya brecha nadie ha explicado. Pulsa uno, escribe por qué, y Guardar y seguir con el próximo te lleva por la lista; una excepción aprobada deja de contar como abierta.'] },
      { title: 'Reportes', text: 'En la pestaña Reportes, o en el tercer paso, Generar el reporte arma el libro de Excel; Generar y enviar además lo manda por correo. Ambos leen primero los sistemas, así el reporte es lo más reciente posible. Cada reporte se guarda para descargarlo otra vez.' },
      { title: 'Vulnerabilidades', steps: ['Por arreglar lista lo que encontró el escáner, lo peor primero. Pulsa uno para abrirlo.', 'Sigue sus cuatro pasos: alguien lo toma, se está corrigiendo, escribir qué se hizo, y el próximo escaneo lo confirma. Solo pide algo el paso que toca ahora.', 'Si no se puede corregir ahora, pide ahí que se acepte el riesgo por un tiempo, o márcalo como falsa alarma.', 'Equipos escaneados dice qué equipos no tienen un escaneo válido, y Cómo va muestra el avance mes a mes.'] },
      { title: 'Ajustes', text: 'Una sección por cada pregunta: dónde debe estar cada equipo, cómo se lee cada sistema, cómo se reconoce un equipo, las notas, el reporte mensual y los plazos de las vulnerabilidades. Guardar conserva lo que cambiaste en todas, y cada una puede volver a los valores de fábrica.' },
    ],
  },
};
