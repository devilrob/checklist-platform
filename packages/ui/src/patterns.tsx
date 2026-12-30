/** The shapes every module's screens are made of, so that they look and behave the same. */
import { type InputHTMLAttributes, type ReactNode, useEffect, useRef, useState } from 'react';
import { Button } from './components.js';
import { Icon, type IconName } from './icons.js';

export type StepState = 'done' | 'now' | 'attention' | 'later';
const CIRCLE: Record<StepState, string> = {
  done: 'bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-100', now: 'bg-blue-700 text-white', attention: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-100', later: 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-100',
};

/** What to do, in order. Side by side on a wide screen, or `stacked` beside the work. */
export function StepList({ label, stacked = false, children }: { label: string; stacked?: boolean; children: ReactNode }) {
  return (
    <ol aria-label={label} className={`grid divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900 ${stacked ? 'divide-y' : 'max-lg:divide-y lg:auto-cols-fr lg:grid-flow-col lg:divide-x'}`}>
      {children}
    </ol>
  );
}

/** One step; `stateLabel` says its state to who cannot see the circle. */
export function StepItem({ number, state, stateLabel, title, text, children }: { number: number; state: StepState; stateLabel: string; title: string; text?: string; children?: ReactNode }) {
  return (
    <li aria-current={state === 'now' ? 'step' : undefined} className={`flex gap-3 p-4 ${state === 'now' ? 'bg-blue-50 dark:bg-blue-950/50' : ''}`}>
      <span aria-hidden="true" className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-bold ${CIRCLE[state]}`}>{state === 'done' ? <Icon name="check" className="h-5 w-5" /> : state === 'attention' ? '!' : number}</span>
      <div className="min-w-0 flex-1 space-y-1 text-sm">
        <p className="text-base font-semibold"><span className="sr-only">{stateLabel}: </span>{title}</p>
        {text && <p className="opacity-90">{text}</p>}
        {children && <div className="flex flex-wrap items-center gap-3 pt-1">{children}</div>}
      </div>
    </li>
  );
}

/** One numbered part of a form that is filled in from top to bottom. */
export function Step({ number, title, children }: { number: number; title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <h2 className="flex items-center gap-3 text-base font-semibold"><span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-700 font-bold text-white">{number}</span>{title}</h2>
      {children}
    </section>
  );
}

/** The value once the person stops typing for a moment, so that the server is not asked at every key. */
export function useSettled<T>(value: T, wait = 400): T {
  const [settled, setSettled] = useState(value);
  const key = JSON.stringify(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), wait);
    return () => clearTimeout(timer);
  }, [key, wait]);
  return settled;
}

/** A big button with an icon that chooses what the screen shows. */
export function ChoiceTile({ icon, pressed, onClick, children }: { icon: IconName; pressed: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button" aria-pressed={pressed} onClick={onClick}
      className={`flex items-center gap-3 rounded-lg border px-4 py-3 text-left ${pressed ? 'border-blue-900 bg-blue-900 text-white' : 'border-slate-300 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800'}`}
    >
      <Icon name={icon} className="h-7 w-7" />
      <span className="min-w-0">{children}</span>
    </button>
  );
}

/** A round button for a quick view of a list, or one of a few choices. */
export function Pill({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button" aria-pressed={pressed} onClick={onClick}
      className={`rounded-full border px-3 py-1.5 text-sm ${pressed ? 'border-blue-700 bg-blue-100 font-semibold text-blue-900 dark:bg-blue-950 dark:text-blue-100' : 'border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'}`}
    >
      {children}
    </button>
  );
}

/** Adds files. The browser's own control says "No file chosen" even when there are some. */
export function FileButton({ label, onFiles, ...props }: { label: string; onFiles: (files: File[]) => void } & Pick<InputHTMLAttributes<HTMLInputElement>, 'accept' | 'aria-label' | 'capture' | 'disabled' | 'multiple'>) {
  return (
    <label className={`rounded-md border border-slate-400 bg-white px-3 py-2 text-sm font-medium focus-within:outline-2 dark:border-slate-600 dark:bg-slate-900 ${props.disabled ? 'opacity-50' : 'cursor-pointer'}`}>
      {label}
      <input
        {...props} type="file" className="sr-only"
        // Emptied at once, so that the same file can be chosen again.
        onChange={(event) => { const files = Array.from(event.target.files ?? []); event.target.value = ''; if (files.length) onFiles(files); }}
      />
    </label>
  );
}

/** Room for a `SidePanel` beside a list while one is open. */
export const WITH_PANEL = 'grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_24rem]';
/** The same, with a wider panel where the screen has room for it. */
export const WITH_ROOMY_PANEL = 'grid items-start gap-4 xl:max-[1699px]:grid-cols-[minmax(0,1fr)_24rem] min-[1700px]:grid-cols-[minmax(0,1fr)_34rem]';

/** One item of a list, beside it on a wide screen and over it on a narrow one. Opening takes the person there; Escape closes. */
export function SidePanel({ label, icon, title, subtitle, close, onClose, children }: { label: string; icon?: IconName; title: string; subtitle?: string; close: string; onClose: () => void; children: ReactNode }) {
  const panel = useRef<HTMLElement>(null);
  useEffect(() => { panel.current?.focus({ preventScroll: true }); panel.current?.scrollIntoView({ block: 'nearest' }); }, []);
  // Saving can take away the field or the button that had the focus, and then the key no longer goes through the panel.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape' && event.target === document.body) onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <aside
      ref={panel} tabIndex={-1} aria-label={label} onKeyDown={(event) => { if (event.key === 'Escape') onClose(); }}
      className="space-y-4 overflow-y-auto border-slate-200 bg-white p-5 max-xl:fixed max-xl:inset-y-0 max-xl:right-0 max-xl:z-40 max-xl:w-[min(28rem,100vw)] max-xl:border-l max-xl:shadow-xl xl:sticky xl:top-4 xl:max-h-[calc(100vh-2rem)] xl:rounded-lg xl:border dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex items-start gap-3">
        {icon && <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-slate-200 dark:bg-slate-800"><Icon name={icon} className="h-7 w-7" /></span>}
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold break-words">{title}</h2>
          {subtitle && <p className="text-sm opacity-80">{subtitle}</p>}
        </div>
        <Button variant="secondary" onClick={onClose}>{close}</Button>
      </div>
      {children}
    </aside>
  );
}
