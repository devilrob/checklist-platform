import { Button } from '@platform/ui';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { cleanVisual } from '../document.js';

const COMMANDS = [
  { key: 'bold', command: 'bold', label: 'B' },
  { key: 'italic', command: 'italic', label: 'I' },
  { key: 'underline', command: 'underline', label: 'U' },
  { key: 'list', command: 'insertUnorderedList', label: '•' },
] as const;

/** The data a template can show, by its name; the code it leaves in the text is the tooltip. */
export function VariableButtons({ variables, onInsert, onMouseDown }: { variables: string[]; onInsert: (token: string) => void; onMouseDown?: (event: React.MouseEvent) => void }) {
  const { t } = useTranslation();
  return (
    <div role="group" aria-label={t('notifications.variables')} className="space-y-2">
      <p className="text-sm font-medium">{t('notifications.variables')}</p>
      <div className="flex flex-wrap gap-2">
        {variables.map((name) => (
          <button key={name} type="button" title={`{{${name}}}`} onMouseDown={onMouseDown} onClick={() => onInsert(`{{${name}}}`)} className="rounded-full border border-slate-300 px-3 py-1 text-sm hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">
            + {t(`notifications.vars.${name}`, { defaultValue: t(`notifications.fields.${name}`) })}
          </button>
        ))}
      </div>
    </div>
  );
}

/** The body of a template as formatted text. Variables such as {{description}} stay as plain text. */
export function VisualEditor({ html, onChange, variables }: { html: string; onChange: (html: string) => void; variables: string[] }) {
  const { t } = useTranslation();
  const box = useRef<HTMLDivElement>(null);
  // It is written once: afterwards the box is the source, so the caret does not jump while typing.
  useEffect(() => {
    if (box.current) box.current.innerHTML = html;
  }, []);
  const changed = () => onChange(cleanVisual(box.current?.innerHTML ?? ''));
  const run = (command: string, value?: string) => {
    box.current?.focus();
    document.execCommand(command, false, value);
    changed();
  };
  const keep = (event: React.MouseEvent) => event.preventDefault();
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2" role="toolbar" aria-label={t('notifications.formatting')}>
        {COMMANDS.map((entry) => <Button key={entry.key} variant="secondary" aria-label={t(`notifications.format.${entry.key}`)} onMouseDown={keep} onClick={() => run(entry.command)}>{entry.label}</Button>)}
        <Button variant="secondary" onMouseDown={keep} onClick={() => { const url = window.prompt(t('notifications.linkAddress')); if (url && /^(https?:\/\/|mailto:|\{\{)/i.test(url)) run('createLink', url); }}>{t('notifications.format.link')}</Button>
      </div>
      <VariableButtons variables={variables} onMouseDown={keep} onInsert={(token) => run('insertText', token)} />
      <div
        ref={box} contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true" aria-label={t('notifications.body')}
        className="min-h-48 rounded-md border border-slate-300 p-3 dark:border-slate-700" onInput={changed}
      />
    </div>
  );
}
