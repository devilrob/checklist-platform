/** What each person moves to their taste: the menu, the edge between two areas and the order of the boxes. Kept in their browser. */
import { Children, createContext, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactElement, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Icon } from './icons.js';

export interface LayoutTexts { resize: string; arrange: string; done: string; reset: string; help: string; earlier: string; later: string; move: string }
/** Whose browser settings these are, and the words of the controls; the shell provides them. */
export const Layout = createContext<{ owner: string; texts: LayoutTexts }>({ owner: '', texts: { resize: '', arrange: '', done: '', reset: '', help: '', earlier: '', later: '', move: '' } });

/** A value this person keeps in this browser. One that cannot be read is as if there were none. */
export function useKept<T>(name: string, valid: (value: unknown) => value is T): [T | null, (value: T | null) => void] {
  const key = `layout:${useContext(Layout).owner}:${name}`;
  const read = useCallback((): T | null => {
    try {
      const value: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
      return valid(value) ? value : null;
    } catch {
      return null;
    }
  }, [key, valid]);
  const [value, setValue] = useState(read);
  useEffect(() => setValue(read()), [read]);
  return [value, (next) => {
    setValue(next);
    try {
      if (next === null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(next));
    } catch { /* A full or forbidden storage: it holds until the page is closed. */ }
  }];
}

export const isWidth = (value: unknown): value is number => typeof value === 'number' && value >= 100 && value <= 4000;
const isOrder = (value: unknown): value is string[] => Array.isArray(value) && value.every((entry) => typeof entry === 'string');
export const isTrue = (value: unknown): value is true => value === true;

/** The edge between two areas: dragged, or moved with the arrow keys. A double click puts it back. `side`: the area it measures is after it, or before. */
export function Edge({ side, className, style, min = 160, onWidth }: { side: 'after' | 'before'; className: string; style?: CSSProperties; min?: number; onWidth: (width: number | null, over: boolean) => void }) {
  const { texts } = useContext(Layout);
  const edge = useRef<HTMLDivElement>(null);
  const dragging = useRef<number | null>(null);
  const [width, setWidth] = useState<number | null>(null);
  const area = () => edge.current!.parentElement!.getBoundingClientRect();
  const measure = () => { const [at, box] = [edge.current!.getBoundingClientRect(), area()]; return side === 'after' ? box.right - at.right : at.left - box.left; };
  const fit = (next: number) => Math.round(Math.min(Math.max(next, min), area().width * 0.7));
  const dragged = (event: PointerEvent) => { const [box, half] = [area(), edge.current!.offsetWidth / 2]; return fit((side === 'after' ? box.right - event.clientX : event.clientX - box.left) - half); };
  const onKey = (event: KeyboardEvent) => {
    const step = event.key === 'ArrowLeft' ? -16 : event.key === 'ArrowRight' ? 16 : 0;
    if (!step) return;
    event.preventDefault();
    const next = fit(measure() + (side === 'after' ? -step : step));
    setWidth(next);
    onWidth(next, true);
  };
  return (
    <div
      ref={edge} role="separator" tabIndex={0} aria-orientation="vertical" aria-label={texts.resize} title={texts.resize} aria-valuemin={min} aria-valuemax={4000} aria-valuenow={width ?? min} style={style}
      onFocus={() => setWidth(Math.round(measure()))} onKeyDown={onKey} onDoubleClick={() => onWidth(null, true)}
      onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); dragging.current = null; }}
      onPointerMove={(event) => { if (!event.currentTarget.hasPointerCapture(event.pointerId)) return; dragging.current = dragged(event); setWidth(dragging.current); onWidth(dragging.current, false); }}
      onPointerUp={() => { if (dragging.current !== null) onWidth(dragging.current, true); dragging.current = null; }}
      className={`group absolute inset-y-0 z-10 w-4 cursor-col-resize touch-none outline-none print:hidden ${className}`}
    >
      <span aria-hidden="true" className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 rounded group-hover:bg-blue-600 group-focus-visible:bg-blue-600" />
      <span aria-hidden="true" className="sticky top-[45vh] mx-auto mt-6 block h-10 w-1.5 rounded-full bg-slate-400 group-hover:bg-blue-600 dark:bg-slate-500" />
    </div>
  );
}

/** From which width of the screen the two areas are side by side. Whole names, so that the styles are found. */
const SPLITS = {
  after: { lg: 'lg:grid-cols-[minmax(0,1fr)_var(--area)]', xl: 'xl:grid-cols-[minmax(0,1fr)_var(--area)]', wide: 'min-[1700px]:grid-cols-[minmax(0,1fr)_var(--area)]' },
  before: { lg: 'lg:grid-cols-[var(--area)_minmax(0,1fr)]', xl: 'xl:grid-cols-[var(--area)_minmax(0,1fr)]', wide: 'min-[1700px]:grid-cols-[var(--area)_minmax(0,1fr)]' },
};
const SHOWN = { lg: 'hidden lg:block', xl: 'hidden xl:block', wide: 'hidden min-[1700px]:block' };

/** Two areas side by side with an edge that each person puts where they like. `rem` is the width of the one after it (or `before`) until then. */
export function Split({ name, open = true, rem = 24, side = 'after', from = 'xl', children }: { name: string; open?: boolean; rem?: number; side?: 'after' | 'before'; from?: keyof typeof SHOWN; children: ReactNode }) {
  const [kept, keep] = useKept(`edge.${name}`, isWidth);
  const [moving, setMoving] = useState<number | null>(null);
  const width = moving ?? kept;
  const area = width ? `min(${width}px, 70%)` : `min(${rem}rem, 40%)`;
  return (
    <div className={open ? `relative grid grid-cols-[minmax(0,1fr)] items-start gap-4 ${SPLITS[side][from]}` : ''} style={open ? { '--area': area } as CSSProperties : undefined}>
      {children}
      {open && <Edge side={side} className={SHOWN[from]} style={side === 'after' ? { right: 'var(--area)' } : { left: 'var(--area)' }} onWidth={(next, over) => { if (over) { setMoving(null); keep(next); } else setMoving(next); }} />}
    </div>
  );
}

/** Whether the boxes of the screen are being arranged, and how many groups of them there are; `Page` provides it. */
export const Arranging = createContext<{ on: boolean; round: number; join: () => () => void }>({ on: false, round: 0, join: () => () => undefined });

/** Boxes each person puts in the order they like. Which one is which is its place in the code, or its key. */
export function Boxes({ name, className = 'space-y-4', children }: { name: string; className?: string; children: ReactNode }) {
  const { texts } = useContext(Layout);
  const { on, round, join } = useContext(Arranging);
  const [order, keep] = useKept(`boxes.${name}`, isOrder);
  const [held, setHeld] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const boxes = Children.toArray(children).map((node) => ({ id: String((node as ReactElement).key), node }));
  const several = boxes.length > 1;
  useEffect(() => (several ? join() : undefined), [several, join]);
  const reset = useRef(round);
  useEffect(() => { if (reset.current !== round) { reset.current = round; keep(null); } });
  // One that was not there when the order was kept goes after the one it follows in the code.
  const ids = (order ?? []).filter((id) => boxes.some((box) => box.id === id));
  boxes.forEach((box, index) => { if (!ids.includes(box.id)) ids.splice(index ? ids.indexOf(boxes[index - 1]!.id) + 1 : 0, 0, box.id); });
  const sorted = ids.map((id) => boxes.find((box) => box.id === id)!);
  // One with nothing to show has no place to a person: it is not numbered, and moving goes past it.
  const [blank, setBlank] = useState('');
  useEffect(() => {
    if (!on) return;
    const look = () => setBlank([...root.current!.children].filter((box) => box.querySelector(':scope > [data-content]')!.matches(':empty, :has(> div:only-child:empty)')).map((box) => (box as HTMLElement).dataset.box).join('\n'));
    look();
    const watch = new MutationObserver(look);
    watch.observe(root.current!, { childList: true, subtree: true });
    return () => watch.disconnect();
  }, [on]);
  const seen = sorted.map((box) => box.id).filter((id) => !blank.split('\n').includes(id));
  /** Puts it where the other one is. */
  const put = (id: string, other: string) => {
    const at = ids.indexOf(other);
    const rest = ids.filter((entry) => entry !== id);
    rest.splice(at, 0, id);
    keep(rest);
  };
  const shift = (id: string, by: number) => { const other = seen[seen.indexOf(id) + by]; if (!other) return; put(id, other); requestAnimationFrame(() => root.current?.querySelector<HTMLElement>(`[data-box="${CSS.escape(id)}"] [data-grip]`)?.focus()); };
  const tool = 'rounded-md border border-slate-300 bg-white px-2 py-1 text-sm font-medium disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900';
  return (
    <div ref={root} className={className}>
      {sorted.map(({ id, node }) => { const place = seen.indexOf(id) + 1; return (
        <div
          key={id} data-box={id} className={`min-w-0 has-[>[data-content]:empty]:hidden has-[>[data-content]>div:only-child:empty]:hidden ${on && several ? `rounded-lg p-2 outline-2 outline-dashed ${held && held !== id ? 'outline-blue-600' : 'outline-slate-400'} ${held === id ? 'opacity-60' : ''}` : ''}`}
          onDragOver={(event) => { if (held) event.preventDefault(); }}
          onDrop={(event) => { if (!held) return; event.preventDefault(); if (held !== id) put(held, id); setHeld(null); }}
        >
          {on && several && (
            <div className="mb-2 flex gap-2">
              <button
                type="button" data-grip draggable aria-label={`${texts.move} ${place}`} title={texts.move} className={`${tool} flex cursor-grab items-center gap-2`}
                onDragStart={(event) => { event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', id); setHeld(id); }} onDragEnd={() => setHeld(null)}
                onKeyDown={(event) => { const by = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0; if (by) { event.preventDefault(); shift(id, by); } }}
              ><Icon name="grip" />{place}</button>
              <button type="button" className={tool} disabled={place === 1} aria-label={`${texts.earlier} ${place}`} title={texts.earlier} onClick={() => shift(id, -1)}>↑</button>
              <button type="button" className={tool} disabled={place === seen.length} aria-label={`${texts.later} ${place}`} title={texts.later} onClick={() => shift(id, 1)}>↓</button>
            </div>
          )}
          <div data-content>{node}</div>
        </div>
      ); })}
    </div>
  );
}
