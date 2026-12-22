import type { HelpBook } from '@platform/contracts';

export const help: HelpBook = {
  en: {
    title: 'Network status',
    summary: 'The state of the network devices and the power equipment, read from LibreNMS.',
    sections: [
      { title: 'How it works', text: 'The application asks LibreNMS for its devices and shows which ones are up, down or need attention, with temperature, humidity and battery for power equipment. It only reads; it never changes anything in LibreNMS.' },
      { title: 'Connect it (administrator)', steps: ['Open Settings in this module.', 'Type the address of LibreNMS and an API token that can read.', 'Save and run a check.'] },
      { title: 'Every day', steps: ['Open Network status to see the last check, or press Check now.', 'Open Devices for the list and the detail of each one.', 'Rows of the daily checklist that depend on the network use the last check as their evidence.'] },
      { title: 'If it says it cannot read', text: 'The message names the reason: wrong token, certificate not trusted, address unreachable, or no power group. Fix that in Settings and check again.' },
    ],
  },
  es: {
    title: 'Estado de red',
    summary: 'El estado de los equipos de red y de energía, leído desde LibreNMS.',
    sections: [
      { title: 'Cómo funciona', text: 'La aplicación le pide a LibreNMS sus equipos y muestra cuáles están activos, caídos o necesitan atención, con temperatura, humedad y batería en los equipos de energía. Solo lee; nunca cambia nada en LibreNMS.' },
      { title: 'Conectarlo (administrador)', steps: ['Abre Ajustes en este módulo.', 'Escribe la dirección de LibreNMS y un token de API que pueda leer.', 'Guarda y haz una revisión.'] },
      { title: 'Cada día', steps: ['Abre Estado de red para ver la última revisión, o pulsa Revisar ahora.', 'Abre Equipos para la lista y el detalle de cada uno.', 'Las filas del checklist diario que dependen de la red usan la última revisión como evidencia.'] },
      { title: 'Si dice que no puede leer', text: 'El mensaje nombra la razón: token equivocado, certificado no confiable, dirección inalcanzable o falta el grupo de energía. Corrígelo en Ajustes y revisa otra vez.' },
    ],
  },
};
