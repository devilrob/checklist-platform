import * as Dialog from '@radix-ui/react-dialog';
import type { ButtonHTMLAttributes, ComponentProps, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react';
import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Icon, type IconName } from './icons.js';
import { Arranging, Boxes, Layout } from './layout.js';

type Variant = 'primary' | 'secondary' | 'danger';

const variants: Record<Variant, string> = {
  primary: 'bg-brand text-white hover:bg-brand-strong',
  secondary: 'border border-slate-300 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800',
  danger: 'bg-red-700 text-white hover:bg-red-800',
};

/** A turning ring for work in progress; hidden from screen readers, which hear `aria-busy` on the control instead. */
export function Spinner() {
  return <span aria-hidden="true" className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent align-[-1px]" />;
}

/** With `busy` the button shows the ring and cannot be pressed again until the work ends. */
export function Button({ variant = 'primary', className = '', type = 'button', busy = false, children, disabled, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; busy?: boolean }) {
  return (
    <button type={type} className={`inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium disabled:opacity-50 ${variants[variant]} ${className}`} disabled={disabled || busy} aria-busy={busy || undefined} {...props}>
      {busy && <Spinner />}
      {children}
    </button>
  );
}

const control = 'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900';

function Labelled({ label, hint, id, children }: { label: string; hint?: string; id: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-medium">{label}</label>
      {children}
      {hint && <p id={`${id}-hint`} className="text-xs text-slate-600 dark:text-slate-400">{hint}</p>}
    </div>
  );
}

export function Field({ label, hint, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  const id = useId();
  return (
    <Labelled label={label} hint={hint} id={id}>
      <input id={id} aria-describedby={hint ? `${id}-hint` : undefined} className={control} {...props} />
    </Labelled>
  );
}

export function TextArea({ label, hint, ...props }: ComponentProps<'textarea'> & { label: string; hint?: string }) {
  const id = useId();
  return (
    <Labelled label={label} hint={hint} id={id}>
      <textarea id={id} aria-describedby={hint ? `${id}-hint` : undefined} className={control} {...props} />
    </Labelled>
  );
}

export function Select({ label, children, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { label: string }) {
  const id = useId();
  return (
    <Labelled label={label} id={id}>
      <select id={id} className={control} {...props}>{children}</select>
    </Labelled>
  );
}

export function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      {title && <h2 className="text-base font-semibold">{title}</h2>}
      {children}
    </section>
  );
}

/** The link to the help of the screen being shown; the shell provides it and `Page` puts it beside the title. */
export const PageHelp = createContext<ReactNode>(null);

/** One layout for every screen: title on the left, its actions on the right, then the content, aligned to the menu. `wide` is for lists that use the whole screen. */
export function Page({ title, actions, wide = false, children }: { title: string; actions?: ReactNode; wide?: boolean; children: ReactNode }) {
  const help = useContext(PageHelp);
  const { texts } = useContext(Layout);
  const [groups, setGroups] = useState(0);
  const [on, setOn] = useState(false);
  const [round, setRound] = useState(0);
  const join = useCallback(() => { setGroups((count) => count + 1); return () => setGroups((count) => count - 1); }, []);
  const arranging = useMemo(() => ({ on, round, join }), [on, round, join]);
  return (
    <div className={`space-y-4 ${wide ? 'max-w-[110rem]' : 'max-w-6xl'}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">{title}</h1>
        {(actions || help || groups > 0) && (
          <div className="flex flex-wrap items-center gap-3">
            {help}
            {groups > 0 && <button type="button" aria-pressed={on} className="inline-flex items-center gap-1.5 text-sm underline print:hidden" onClick={() => setOn(!on)}><Icon name="modules" />{texts.arrange}</button>}
            {actions}
          </div>
        )}
      </div>
      {on && (
        <div role="status" className="flex flex-wrap items-center gap-3 rounded-lg border border-blue-300 bg-blue-50 px-4 py-3 text-sm text-blue-950 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-50">
          <p className="min-w-0 flex-1">{texts.help}</p>
          <Button variant="secondary" className="text-slate-900 dark:text-slate-100" onClick={() => setRound(round + 1)}>{texts.reset}</Button>
          <Button onClick={() => setOn(false)}>{texts.done}</Button>
        </div>
      )}
      <Arranging.Provider value={arranging}>{children}</Arranging.Provider>
    </div>
  );
}

const badgeTones = {
  ok: 'bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-100',
  warn: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-100',
  bad: 'bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-100',
  neutral: 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-100',
};

/** A state in a word, never in colour alone. */
export function Badge({ tone = 'neutral', children }: { tone?: keyof typeof badgeTones; children: ReactNode }) {
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${badgeTones[tone]}`}>{children}</span>;
}

export interface Tab { key: string; label: string }

/** Sub-pages of a module: the current one is filled and underlined. `link` draws each entry with the app's router. */
export function TabBar({ label, tabs, current, link }: { label: string; tabs: Tab[]; current: string; link: (tab: Tab, className: string, active: boolean) => ReactNode }) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-1 border-b border-slate-300 dark:border-slate-700">
      {tabs.map((tab) => {
        const active = tab.key === current;
        return link(tab, `-mb-px border-b-[3px] px-4 py-2 text-sm no-underline ${active ? 'border-blue-700 font-bold text-blue-700 dark:border-blue-400 dark:text-blue-300' : 'border-transparent text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'}`, active);
      })}
    </nav>
  );
}

export function Notice({ tone, children }: { tone: 'error' | 'success' | 'info'; children: ReactNode }) {
  const tones = {
    error: 'border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-100',
    success: 'border-green-300 bg-green-50 text-green-900 dark:border-green-800 dark:bg-green-950 dark:text-green-100',
    info: 'border-slate-300 bg-slate-50 dark:border-slate-700 dark:bg-slate-900',
  };
  return <p role={tone === 'error' ? 'alert' : 'status'} className={`rounded-md border px-3 py-2 text-sm ${tones[tone]}`}>{children}</p>;
}

/** Wide tables scroll inside their own box, never the whole page. */
/** A table; on a phone each row becomes a card whose cells carry their heading, so no column is cut off. */
export function Table({ headings, children }: { headings: string[]; children: ReactNode }) {
  const body = useRef<HTMLTableSectionElement>(null);
  useLayoutEffect(() => {
    body.current?.querySelectorAll('tr').forEach((row) => {
      Array.from(row.children).forEach((cell, index) => { if (headings[index]) cell.setAttribute('data-label', headings[index]); });
    });
  });
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm max-md:block [&_td]:border-t [&_td]:border-slate-200 [&_td]:p-2 [&_th]:p-2 dark:[&_td]:border-slate-800">
        <thead className="max-md:sr-only">
          <tr>{headings.map((heading) => <th key={heading} scope="col">{heading}</th>)}</tr>
        </thead>
        <tbody ref={body} className="max-md:block max-md:space-y-3 [&_tr]:max-md:block [&_tr]:max-md:rounded-lg [&_tr]:max-md:border [&_tr]:max-md:border-slate-200 [&_tr]:max-md:p-1 dark:[&_tr]:max-md:border-slate-800 [&_td]:max-md:flex [&_td]:max-md:gap-2 [&_td]:max-md:border-0 [&_td]:max-md:before:min-w-28 [&_td[data-label]]:max-md:before:shrink-0 [&_td[data-label]]:max-md:before:font-semibold [&_td[data-label]]:max-md:before:content-[attr(data-label)]">{children}</tbody>
      </table>
    </div>
  );
}

/** Asks once before doing it. `main` is for what a screen is there to do, such as sending; without it the answer is drawn as a danger. */
export function Confirm(props: { trigger: string; /** The whole name of the button, where a list repeats it. */ label?: string; title: string; confirm: string; cancel: string; main?: boolean; disabled?: boolean; busy?: boolean; onConfirm: () => void }) {
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <Button variant={props.main ? 'primary' : 'secondary'} disabled={props.disabled} busy={props.busy} aria-label={props.label}>{props.trigger}</Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        {/* Above the side panel, which covers the whole screen of a phone. */}
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
        <Dialog.Content aria-describedby={undefined} className="fixed z-50 top-1/2 left-1/2 w-[min(28rem,90vw)] -translate-1/2 space-y-4 rounded-lg bg-white p-4 dark:bg-slate-900">
          <Dialog.Title className="font-semibold">{props.title}</Dialog.Title>
          <div className="flex justify-end gap-2">
            <Dialog.Close asChild><Button variant="secondary">{props.cancel}</Button></Dialog.Close>
            <Dialog.Close asChild><Button variant={props.main ? 'primary' : 'danger'} onClick={props.onConfirm}>{props.confirm}</Button></Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

const TILE = {
  good: 'bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-100', warn: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-100',
  bad: 'bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-100', plain: 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-100',
} as const;
type TileTone = keyof typeof TILE;
/** What a tile says of itself: its tone, or that its figure has not arrived yet. */
type TileReport = TileTone | 'waiting' | null;
const TILE_RANK: Record<TileTone, number> = { bad: 0, warn: 1, good: 2, plain: 3 };
const TileContext = createContext<{ icon?: IconName; unread: string; report: (tone: TileReport) => void }>({ unread: '', report: () => undefined });

/** One figure for the home page, with a word that says what it is so colour is never the only signal. */
export function Tile({ title, value, state, note, href, tone = 'plain' }: { title: string; value: string; state?: string; note?: string; href: string; tone?: TileTone }) {
  const { icon, report } = useContext(TileContext);
  useEffect(() => { report(tone); return () => report(null); }, [report, tone]);
  return (
    <a href={href} className="flex gap-3 rounded-lg border border-slate-200 bg-white p-4 no-underline shadow-sm hover:border-blue-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800">
      {icon && <span aria-hidden="true" className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${TILE[tone]}`}><Icon name={icon} className="h-6 w-6" /></span>}
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{title}</span>
        <span className="block text-2xl font-semibold">{value}</span>
        {state && <span className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${TILE[tone]}`}>{state}</span>}
        {note && <span className="mt-1 block text-sm text-slate-600 dark:text-slate-400">{note}</span>}
      </span>
    </a>
  );
}

/** In place of a tile without its figure. While it is on its way there is nothing to see; if it could not be read, that is said and asks for a look. */
export function TileGap({ title, href, failed }: { title: string; href: string; failed: boolean }) {
  const { unread, report } = useContext(TileContext);
  useEffect(() => { if (failed) return; report('waiting'); return () => report(null); }, [report, failed]);
  return failed ? <Tile href={href} title={title} tone="warn" value="—" state={unread} /> : null;
}

function TileSlot({ id, icon, unread, onTone, children }: { id: string; icon?: IconName; unread: string; onTone: (id: string, tone: TileReport) => void; children: ReactNode }) {
  const context = useMemo(() => ({ ...(icon && { icon }), unread, report: (tone: TileReport) => onTone(id, tone) }), [id, icon, unread, onTone]);
  return <TileContext.Provider value={context}><div className="flex empty:hidden *:flex-1">{children}</div></TileContext.Provider>;
}

/** The figures of the home page, what needs a look first. `headline` gets how many do, once every figure has arrived or failed. `unread` is what a tile says when its figure could not be read. */
export function TileBoard({ label, unread, headline, items }: { label: string; unread: string; headline: (look: number) => ReactNode; items: { id: string; icon?: IconName; node: ReactNode }[] }) {
  const [tones, setTones] = useState<Record<string, TileTone | 'waiting'>>({});
  const onTone = useCallback((id: string, tone: TileReport) => setTones((current) => {
    if (current[id] === (tone ?? undefined)) return current;
    const next = { ...current };
    if (tone) next[id] = tone; else delete next[id];
    return next;
  }), []);
  const known = Object.values(tones);
  const rank = (id: string) => { const tone = tones[id]; return TILE_RANK[!tone || tone === 'waiting' ? 'plain' : tone]; };
  return (
    <>
      {known.length > 0 && !known.includes('waiting') && headline(known.filter((tone) => tone === 'bad' || tone === 'warn').length)}
      <section aria-label={label}>
        <Boxes name="home.tiles" className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
          {[...items].sort((one, other) => rank(one.id) - rank(other.id)).map((item) => <TileSlot key={item.id} id={item.id} icon={item.icon} unread={unread} onTone={onTone}>{item.node}</TileSlot>)}
        </Boxes>
      </section>
    </>
  );
}

interface ToastItem { id: number; tone: 'success' | 'error' | 'info'; text: string }
const ToastContext = createContext<(tone: ToastItem['tone'], text: string) => void>(() => undefined);

/** A short message that goes away on its own, for what just happened ("saved", "signed out"). Errors stay longer. Read out by screen readers. */
export function ToastProvider({ children, closeLabel }: { children: ReactNode; closeLabel: string }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const next = useRef(0);
  const push = useCallback((tone: ToastItem['tone'], text: string) => {
    next.current += 1;
    const id = next.current;
    setItems((current) => [...current.slice(-3), { id, tone, text }]);
    setTimeout(() => setItems((current) => current.filter((item) => item.id !== id)), tone === 'error' ? 8000 : 4500);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="fixed bottom-4 right-4 z-50 flex max-w-sm flex-col gap-2" role="status" aria-live="polite">
        {items.map((item) => (
          <div key={item.id} className={`flex items-start gap-2 rounded border p-3 text-sm shadow ${item.tone === 'error' ? 'border-red-300 bg-red-50 text-red-900' : item.tone === 'success' ? 'border-green-300 bg-green-50 text-green-900' : 'border-blue-300 bg-blue-50 text-blue-900'}`}>
            <span className="flex-1">{item.text}</span>
            <button type="button" aria-label={closeLabel} onClick={() => setItems((current) => current.filter((other) => other.id !== item.id))}>×</button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

/** What a screen shows when there is nothing yet: a sentence, and the one button that starts it, or why the person cannot. */
export function EmptyState({ text, action, note }: { text: string; action?: ReactNode; note?: string }) {
  return (
    <div className="space-y-3 rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center dark:border-slate-700 dark:bg-slate-900">
      <p>{text}</p>
      {action && <div className="flex justify-center">{action}</div>}
      {note && <p className="text-sm text-slate-600 dark:text-slate-400">{note}</p>}
    </div>
  );
}

/** One first step: done or not, what it is, and the link that does it. */
export function SetupStep({ done, title, text, href, cta, doneLabel, todoLabel }: { done: boolean; title: string; text: string; href: string; cta: string; doneLabel: string; todoLabel: string }) {
  return (
    <li data-done={done} className="flex flex-wrap items-center gap-3 py-3">
      <Badge tone={done ? 'ok' : 'warn'}>{done ? doneLabel : todoLabel}</Badge>
      <div className="min-w-0 flex-1">
        <p className="font-medium">{title}</p>
        <p className="text-sm text-slate-600 dark:text-slate-400">{text}</p>
      </div>
      {!done && <a href={href} className="rounded-md border border-slate-400 px-3 py-1.5 text-sm font-medium dark:border-slate-600">{cta}</a>}
    </li>
  );
}

/** Classes for a link that looks like a button, so a screen has one look per kind of action. */
export const ACTION_PRIMARY = 'inline-block rounded-md bg-blue-700 px-4 py-2 text-sm font-semibold text-white no-underline hover:bg-blue-800';
export const ACTION_SECONDARY = 'inline-block rounded-md border border-slate-400 bg-white px-4 py-2 text-sm font-semibold text-slate-900 no-underline hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100';

/** Filters out of the way until wanted; open while any is in use, and the label says how many are. */
export function FilterFold({ label, active, children }: { label: string; active: number; children: ReactNode }) {
  return (
    <details open={active > 0} className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
      <summary className="cursor-pointer text-sm font-medium">{active > 0 ? `${label} (${active})` : label}</summary>
      <div className="pt-3">{children}</div>
    </details>
  );
}

/** Sections of one settings screen as a list beside the form; the current one is marked. Sits on top on a phone. */
export function SectionNav({ label, sections, current, onChange }: { label: string; sections: { key: string; label: string }[]; current: string; onChange: (key: string) => void }) {
  return (
    <nav aria-label={label} className="flex shrink-0 gap-1 overflow-x-auto md:w-56 md:flex-col md:overflow-visible">
      {sections.map((section) => (
        <button
          key={section.key} type="button" aria-current={section.key === current ? 'true' : undefined} onClick={() => onChange(section.key)}
          className={`rounded-md px-3 py-2 text-left text-sm whitespace-nowrap ${section.key === current ? 'bg-blue-100 font-bold text-blue-900 dark:bg-blue-950 dark:text-blue-100' : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'}`}
        >
          {section.label}
        </button>
      ))}
    </nav>
  );
}
