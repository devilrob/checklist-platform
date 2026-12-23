import { useTranslation } from 'react-i18next';

/** An audit action code as words in the chosen language: "notifications.link.revoked" reads "Avisos de TI: enlace revocado". The code stays as the tooltip. */
export function useActionText(): (action: string) => string {
  const { t } = useTranslation();
  return (action) => {
    const [area = '', ...rest] = action.split('.');
    const head = t(`actions.areas.${area}`, { defaultValue: area.charAt(0).toUpperCase() + area.slice(1) });
    const words = rest.join(' ').split(/[ _-]+/).filter(Boolean).map((word) => t(`actions.words.${word}`, { defaultValue: word })).join(' ');
    return words ? `${head}: ${words}` : head;
  };
}
