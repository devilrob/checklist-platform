import type { HelpBook } from '@platform/contracts';

export const help: HelpBook = {
  en: {
    title: 'Knowledge Base',
    summary: 'The company\'s own articles: a problem, its solution, and the steps to fix it again.',
    sections: [
      { title: 'How it works', text: 'Articles describe a problem and its solution, with pictures and files. They are drafts until an administrator publishes them; readers only see what is published. Every change keeps a version.' },
      { title: 'Write an article', steps: ['Press New article.', 'Fill Title, Problem and Solution; choose category, system, severity and tags so it can be found.', 'Add pictures or files if they help.', 'Save as a draft. An administrator publishes it when it is ready.'] },
      { title: 'Find one', text: 'Type in Search; the words you typed are highlighted in the results. Open Filters to narrow by category, system, severity, tag, status or order. "Only those due for review" lists articles that need a second look.' },
      { title: 'Keep it tidy (administrator)', text: 'Under Lists, files and trash you manage categories and systems, delete files and restore deleted articles.' },
    ],
  },
  es: {
    title: 'Base de conocimiento',
    summary: 'Los artículos propios de la empresa: un problema, su solución y los pasos para resolverlo otra vez.',
    sections: [
      { title: 'Cómo funciona', text: 'Los artículos describen un problema y su solución, con imágenes y archivos. Son borradores hasta que un administrador los publica; los lectores solo ven lo publicado. Cada cambio guarda una versión.' },
      { title: 'Escribir un artículo', steps: ['Pulsa Nuevo artículo.', 'Llena Título, Problema y Solución; elige categoría, sistema, gravedad y etiquetas para poder encontrarlo.', 'Agrega imágenes o archivos si ayudan.', 'Guarda como borrador. Un administrador lo publica cuando está listo.'] },
      { title: 'Encontrar uno', text: 'Escribe en Buscar; las palabras que escribiste se resaltan en los resultados. Abre Filtros para acotar por categoría, sistema, gravedad, etiqueta, estado u orden. «Solo los que toca revisar» lista los artículos que necesitan otra mirada.' },
      { title: 'Mantenerlo ordenado (administrador)', text: 'En Listas, archivos y papelera administras categorías y sistemas, borras archivos y restauras artículos eliminados.' },
    ],
  },
};
