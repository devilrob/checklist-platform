import { z } from 'zod';
import { type Given, unwritten } from './known.js';
import { EXPECTED_COLUMNS, type ExpectedColumn, type SourceKey } from './model.js';
import { isCritical, isLate, type Recovery } from './recovery.js';
import type { Kept } from './register.js';
import type { Cells } from './sheet.js';
import { type Definition, NORM_DATA } from './templates.js';
import type { WarrantyState } from './warranty.js';

/** Which devices of the register a list shows. The screen, its counts and the export ask the same. Pure. */

const word = z.string().trim().max(200).default('');
export const VIEWS = ['in', 'needs', 'out'] as const;
export type View = (typeof VIEWS)[number];
export const AGES = [3, 5, 7] as const;
const chosen = <T extends readonly [string, ...string[]]>(values: T) => z.union([z.literal(''), z.enum(values)]).default('');
export const filterSchema = z.object({
  q: word, template: z.union([z.literal(''), z.uuid()]).default(''), view: chosen(VIEWS), state: word, place: word, maker: word,
  warranty: chosen(['ok', 'soon', 'over', 'none']), missing: chosen(EXPECTED_COLUMNS as unknown as readonly [ExpectedColumn, ...ExpectedColumn[]]),
  /** Bought at least these years ago. */
  age: z.union([z.literal(''), z.enum(AGES.map(String) as [string, ...string[]])]).default(''),
});
export type DeviceFilter = z.infer<typeof filterSchema>;

export interface Facts { device: Kept; cells: Cells; /** What the systems say of it. */ given: Given; warranty: WarrantyState; missing: ExpectedColumn[]; lacking: string[]; out: boolean; recovery: Recovery; /** Out of service, and in these systems all the same. */ stillIn: SourceKey[] }

/**
 * The data that a standard of its template asks for and that neither a person wrote nor a system gives, what the template marks as required, and
 * what a critical device depends on when nobody has said. A device registered before a datum was required is not held back: it shows here.
 */
export const lackingIn = (template: Pick<Definition, 'norms' | 'fields' | 'tools'>, cells: Cells, given: Given, asked: Parameters<typeof unwritten>[2]): string[] => [...new Set([
  ...template.norms.flatMap((norm) => NORM_DATA[norm] as string[]).filter((field) => !cells[field] && !given[field]), ...unwritten(template, cells, asked),
  ...(template.tools.includes('depends') && isCritical(cells.category) && !cells.dependsOn ? ['dependsOn'] : []),
])];

export const needsSomething = (facts: Facts): boolean => facts.stillIn.length > 0 || (!facts.out && (facts.missing.length > 0 || isLate(facts.recovery) || facts.lacking.length > 0 || facts.warranty === 'soon'));

/** `today` is a day of the company's calendar. */
export function passes(facts: Facts, filter: DeviceFilter, today: string): boolean {
  const { device, cells, given } = facts;
  if (filter.view && (filter.view === 'needs' ? !needsSomething(facts) : facts.out !== (filter.view === 'out'))) return false;
  if (filter.template && device.template !== filter.template) return false;
  if (filter.state && device.state !== filter.state) return false;
  if (filter.place && device.place.toLowerCase() !== filter.place.toLowerCase()) return false;
  if (filter.maker && device.maker.toLowerCase() !== filter.maker.toLowerCase()) return false;
  if (filter.warranty && facts.warranty !== filter.warranty) return false;
  if (filter.missing && !facts.missing.includes(filter.missing)) return false;
  if (filter.age && !(device.boughtOn && device.boughtOn <= `${Number(today.slice(0, 4)) - Number(filter.age)}${today.slice(4)}`)) return false;
  const needle = filter.q.toLowerCase();
  return !needle || ['name', 'tag', 'serial', 'maker', 'model', 'place', 'owner', 'person', 'ip'].some((column) => (cells[column] || given[column]?.value)?.toLowerCase().includes(needle));
}
