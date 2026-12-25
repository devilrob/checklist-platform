import type { HelpBook } from '@platform/contracts';

export const help: HelpBook = {
  en: {
    title: 'Network status',
    summary: 'What needs a look in the network and in the power of the closets, read from LibreNMS.',
    sections: [
      { title: 'How it works', text: 'Every 15 minutes the application asks LibreNMS for its devices and keeps what it answers. It only reads; it never changes anything in LibreNMS.' },
      { title: 'Every day', steps: ['Open Now. If something needs a look it is in the list, the worst first; if not, it says that everything is fine.', 'Press a device to see what is wrong, what to do and since when. From there you can open it in LibreNMS.', 'Closets shows the temperature, humidity and battery of each closet.', 'Check now asks LibreNMS at that moment, for example after fixing something.'] },
      { title: 'Look back', text: 'History has the last 30 days. Press a day to see which devices had problems and from when to when.' },
      { title: 'Connect it (administrator)', steps: ['Open Settings in this module.', 'Type the address of LibreNMS and an API token that can read.', 'Press Save and try it: it says how many devices it found, or why it could not connect.', 'To leave a switch or firewall out, open it in Devices and press Stop watching it.'] },
      { title: 'If it says it was not verified', text: 'The message names the reason: wrong token, certificate not trusted, address that cannot be reached, or no power group. Something not verified is never shown as fine. If it says that the last check is old, the background worker may be stopped: look at System status.' },
      { title: 'Where else it is used', text: 'Checklist takes the state of the network and power as evidence when it is sent, and Closet inspections shows the readings of the closet.' },
    ],
  },
  es: {
    title: 'Estado de la red',
    summary: 'Lo que hay que mirar en la red y en la energía de los closets, leído desde LibreNMS.',
    sections: [
      { title: 'Cómo funciona', text: 'Cada 15 minutos la aplicación le pide a LibreNMS sus equipos y guarda lo que responde. Solo lee; nunca cambia nada en LibreNMS.' },
      { title: 'Cada día', steps: ['Abre Ahora. Si hay que mirar algo, está en la lista, lo peor primero; si no, dice que todo está bien.', 'Pulsa un equipo para ver qué pasa, qué hacer y desde cuándo. Desde ahí puedes abrirlo en LibreNMS.', 'Closets muestra la temperatura, la humedad y la batería de cada closet.', 'Revisar ahora le pregunta a LibreNMS en ese momento, por ejemplo después de arreglar algo.'] },
      { title: 'Mirar atrás', text: 'Historial tiene los últimos 30 días. Pulsa un día para ver qué equipos tuvieron problemas y desde qué hora hasta qué hora.' },
      { title: 'Conectarlo (administrador)', steps: ['Abre Ajustes en este módulo.', 'Escribe la dirección de LibreNMS y un token de API que pueda leer.', 'Pulsa Guardar y probar: dice cuántos equipos encontró, o por qué no pudo conectar.', 'Para dejar fuera un switch o firewall, ábrelo en Equipos y pulsa Dejar de vigilarlo.'] },
      { title: 'Si dice que no se verificó', text: 'El mensaje nombra la razón: token equivocado, certificado no confiable, dirección inalcanzable o falta el grupo de energía. Algo sin verificar nunca se muestra como bien. Si dice que la última revisión es vieja, puede estar detenido el proceso en segundo plano: mira Estado del sistema.' },
      { title: 'Dónde más se usa', text: 'Checklist toma el estado de la red y la energía como evidencia al enviarse, e Inspecciones de closets muestra las lecturas del closet.' },
    ],
  },
};
