import i18n from './i18n.js';

/** Kept in this browser, so that they hold before signing in too. */
export function switchLanguage(): void {
  const next = i18n.language === 'es' ? 'en' : 'es';
  localStorage.setItem('language', next);
  void i18n.changeLanguage(next);
}

export function switchTheme(): void {
  const dark = document.documentElement.classList.toggle('dark');
  localStorage.setItem('theme', dark ? 'dark' : 'light');
}
