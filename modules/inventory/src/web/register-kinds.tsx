import { Icon } from '@platform/ui';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { FAMILIES, FAMILY_NAMES, type TemplateView } from '../templates.js';

const K = 'inventory.register';

/** The column needs room: with a device open beside the list, only the widest screens have it. */
const COLUMN = {
  wide: {
    nav: 'max-lg:overflow-x-auto max-lg:pb-2 lg:sticky lg:top-4 lg:block lg:max-h-[calc(100vh-2rem)] lg:space-y-3 lg:overflow-y-auto', family: 'max-lg:contents', title: 'max-lg:sr-only',
    kind: 'max-lg:min-h-11 max-lg:shrink-0 max-lg:border max-lg:border-slate-300 max-lg:whitespace-nowrap lg:w-full dark:max-lg:border-slate-700',
  },
  tight: {
    nav: 'max-[1699px]:overflow-x-auto max-[1699px]:pb-2 min-[1700px]:sticky min-[1700px]:top-4 min-[1700px]:block min-[1700px]:max-h-[calc(100vh-2rem)] min-[1700px]:space-y-3 min-[1700px]:overflow-y-auto', family: 'max-[1699px]:contents', title: 'max-[1699px]:sr-only',
    kind: 'max-[1699px]:min-h-11 max-[1699px]:shrink-0 max-[1699px]:border max-[1699px]:border-slate-300 max-[1699px]:whitespace-nowrap min-[1700px]:w-full dark:max-[1699px]:border-slate-700',
  },
};

function Kind({ look, pressed, count, icon, onClick, children }: { look: string; pressed: boolean; count: number; icon?: TemplateView['icon']; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button" aria-pressed={pressed} onClick={onClick}
      className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-left text-sm ${look} ${pressed ? 'bg-blue-100 font-semibold text-blue-900 dark:bg-blue-950 dark:text-blue-100' : 'hover:bg-slate-200 dark:hover:bg-slate-800'}`}
    >
      {icon && <Icon name={icon} className="h-5 w-5 shrink-0" />}
      <span className="min-w-0 flex-1 break-words">{children}</span>
      <span className="tabular-nums">{count}</span>
    </button>
  );
}

/** The kinds of device there are, by family and with how many the search leaves of each: a column beside the list, or a row above it on a narrow screen. */
export function KindRail({ templates, counts, value, tight, onPick }: { templates: TemplateView[]; counts: Record<string, number>; value: string; tight: boolean; onPick: (id: string) => void }) {
  const { t } = useTranslation();
  const look = COLUMN[tight ? 'tight' : 'wide'];
  const used = templates.filter((template) => template.inUse > 0 || template.id === value);
  return (
    <nav aria-label={t('inventory.kind')} className={`flex min-w-0 gap-2 ${look.nav}`}>
      <Kind look={look.kind} pressed={value === ''} count={Object.values(counts).reduce((sum, count) => sum + count, 0)} onClick={() => onPick('')}>{t(`${K}.allKinds`)}</Kind>
      {FAMILY_NAMES.map((family) => {
        const kinds = used.filter((template) => (FAMILIES[family] as readonly string[]).includes(template.kind)).sort((a, b) => a.name.localeCompare(b.name));
        return kinds.length > 0 && (
          <div key={family} className={look.family}>
            <h2 className={`px-3 pb-1 text-xs font-semibold text-slate-600 uppercase dark:text-slate-400 ${look.title}`}>{t(`${K}.families.${family}`)}</h2>
            {kinds.map((template) => <Kind key={template.id} look={look.kind} icon={template.icon} pressed={template.id === value} count={counts[template.id] ?? 0} onClick={() => onPick(template.id)}>{template.name}</Kind>)}
          </div>
        );
      })}
    </nav>
  );
}
