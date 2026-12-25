import type { HelpBook } from '@platform/contracts';

export const help: HelpBook = {
  en: {
    title: 'Knowledge Base',
    summary: 'The company\'s own articles: a problem, its solution, and the steps to fix it again.',
    sections: [
      { title: 'How it works', text: 'Articles describe a problem and its solution, with pictures and files. Readers only see what is published. Every change keeps the text there was before.' },
      { title: 'Write an article', steps: ['Open New article.', 'What is it about: write the title as somebody would search for it, and the problem. Choose a category.', 'How is it solved: write the steps in order. Paste pictures into the text, or add files.', 'Who sees it: publish it, ask for it to be published, or keep it as a draft. Then press the button.'] },
      { title: 'Find one', text: 'Write what happens in Search: a typing mistake or a missing accent does not matter. The buttons below are the categories. More filters has system, severity, tag, status and order.' },
      { title: 'Did it help?', text: 'Answer at the end of the article. A "No" takes the article to Pending, where who publishes corrects it.' },
      { title: 'Pending (who writes)', text: 'What waits for somebody: drafts, and drafts that are ready to be published. Who publishes also sees the articles that are due for review and those that did not help. Open one, and the yellow box says what is left to do.' },
      { title: 'Settings', text: 'Templates and files, for who writes. The administrator also has categories, systems, the space for files and the trash, where deleted articles can be recovered.' },
    ],
  },
  es: {
    title: 'Base de conocimiento',
    summary: 'Los artículos propios de la empresa: un problema, su solución y los pasos para resolverlo otra vez.',
    sections: [
      { title: 'Cómo funciona', text: 'Los artículos describen un problema y su solución, con imágenes y archivos. Los lectores solo ven lo publicado. Cada cambio conserva el texto que había antes.' },
      { title: 'Escribir un artículo', steps: ['Abre Nuevo artículo.', 'De qué trata: escribe el título como lo buscaría alguien, y el problema. Elige una categoría.', 'Cómo se resuelve: escribe los pasos en orden. Pega imágenes en el texto o agrega archivos.', 'Quién lo ve: publícalo, pide que lo publiquen o déjalo como borrador. Después pulsa el botón.'] },
      { title: 'Encontrar uno', text: 'Escribe en Buscar lo que pasa: no importa un error al teclear ni un acento que falta. Los botones de abajo son las categorías. Más filtros tiene sistema, severidad, etiqueta, estado y orden.' },
      { title: '¿Te ayudó?', text: 'Contesta al final del artículo. Un «No» lleva el artículo a Pendientes, donde quien publica lo corrige.' },
      { title: 'Pendientes (quien escribe)', text: 'Lo que espera a alguien: borradores, y borradores listos para publicar. Quien publica ve también los artículos que toca revisar y los que no ayudaron. Abre uno y el cuadro amarillo dice qué falta por hacer.' },
      { title: 'Ajustes', text: 'Plantillas y archivos, para quien escribe. El administrador tiene además categorías, sistemas, el espacio para archivos y la papelera, donde se recuperan los artículos borrados.' },
    ],
  },
};
