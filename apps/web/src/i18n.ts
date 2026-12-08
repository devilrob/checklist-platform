import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { webModules } from './modules.js';
import { en, es } from './texts.js';

const stored = localStorage.getItem('language');
export const hasLanguageChoice = stored === 'en' || stored === 'es';
const initial = hasLanguageChoice ? stored! : navigator.language.startsWith('es') ? 'es' : 'en';

const merge = (language: 'en' | 'es', base: object) => ({
  translation: Object.assign({}, base, ...webModules.map((module) => module.texts[language])),
});

void i18n.use(initReactI18next).init({
  lng: initial,
  fallbackLng: 'en',
  resources: { en: merge('en', en), es: merge('es', es) },
  interpolation: { escapeValue: false },
});
document.documentElement.lang = initial;
i18n.on('languageChanged', (language) => {
  document.documentElement.lang = language;
});

export default i18n;
