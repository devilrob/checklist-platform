import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';

const PARTICIPLE = /(ado|ido|cho|to)$/;
const ENDING: Record<string, string> = { f: 'a', mp: 'os', fp: 'as' };

/** An audit action code as words in the chosen language: "notifications.link.revoked" reads "Avisos de TI: enlace revocado". The code stays as the tooltip. */
export function useActionText(): (action: string) => string {
  const { t } = useTranslation();
  return (action) => actionText(action, t);
}

export function actionText(action: string, t: TFunction): string {
  {
    const [area = '', ...rest] = action.split('.');
    const head = t(`actions.areas.${area}`, { defaultValue: area.charAt(0).toUpperCase() + area.slice(1) });
    const phrase = t(`actions.phrases.${action.replace(/\./g, '_')}`, { defaultValue: '' });
    if (phrase) return `${head}: ${phrase}`;
    const words: string[] = [];
    for (const word of rest.join(' ').split(/[ _-]+/).filter(Boolean)) {
      let text = t(`actions.words.${word}`, { defaultValue: word });
      // A Spanish participle agrees with the noun before it: "plantilla creada", "ajustes guardados".
      const ending = ENDING[t(`actions.gender.${words[words.length - 1] ?? ''}`, { defaultValue: '' })];
      if (ending && PARTICIPLE.test(text)) text = text.replace(/o$/, ending);
      words.push(text);
    }
    return words.length ? `${head}: ${words.join(' ')}` : head;
  }
}
