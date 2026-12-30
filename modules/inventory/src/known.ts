import { z } from 'zod';
import { isCritical, isHours, isTime } from './recovery.js';
import type { SourceKey, SourceRecord } from './model.js';
import { isIPv4 } from './normalize.js';
import type { TechnicalDatum } from './technical.js';
import { type Datum, DATA, type Definition, type FieldInput, giversOf, type System } from './templates.js';

/** The data of a device beyond what every one has: what the systems know of it, and what may be written. Pure. */

/** Kept in a column of their own; the rest goes in `values`, by name of the datum or id of the company's own. */
export const COLUMNS = ['tag', 'serial', 'maker', 'model', 'place', 'state', 'category', 'owner', 'person', 'boughtOn', 'warranty', 'ip'] as const satisfies readonly Datum[];
export const isColumn = (field: string): boolean => (COLUMNS as readonly string[]).includes(field);

/** Data that is not free text. The words of each option are the screen's. */
export const SHAPES: Partial<Record<Datum, Pick<FieldInput, 'type' | 'options'>>> = {
  cost: { type: 'number', options: [] }, rackUnits: { type: 'number', options: [] }, rto: { type: 'number', options: [] }, rpo: { type: 'number', options: [] }, battery: { type: 'date', options: [] }, license: { type: 'date', options: [] },
  form: { type: 'choice', options: ['rack', 'tower', 'blade', 'virtual'] }, backup: { type: 'choice', options: ['local', 'cloud', 'both', 'none'] },
};
/** Data whose values are offered to whoever writes the next one. */
export const LISTS = ['place', 'maker', 'model', 'owner', 'use', 'supplier'] as const satisfies readonly Datum[];
export type ListName = (typeof LISTS)[number];

const READ: Partial<Record<Datum, (record: SourceRecord) => string>> = {
  serial: (record) => record.serial, maker: (record) => record.manufacturer, model: (record) => record.model, os: (record) => record.os, osVersion: (record) => record.osVersion, ip: (record) => record.ips[0] ?? '', person: (record) => record.user,
};

export type Records = Partial<Record<SourceKey, SourceRecord>>;
export type Given = Record<string, { value: string; system: System; /** When it was asked, for what is not read every day. */ at?: string }>;
/** What the systems of a template know of a device: from the one chosen or, when it has nothing, from another of them, which is named. */
export function givenBy(template: Pick<Definition, 'fields' | 'systems'>, records: Records): Given {
  const given: Given = {};
  for (const { field, from } of template.fields) {
    if (from === 'each' || from === 'once') continue;
    for (const system of [from, ...template.systems.filter((other) => other !== from && giversOf(field).includes(other))]) {
      const record = records[system];
      if (!record) continue;
      const [listed, asked, told] = [READ[field as Datum]?.(record).trim(), record.facts?.data[field as TechnicalDatum], record.technical?.[field as TechnicalDatum]];
      const value = listed || asked || told;
      if (value) { given[field] = { value, system, ...(!listed && asked ? { at: record.facts!.at } : {}) }; break; }
    }
  }
  return given;
}

/** A field of the company's own goes by its id. One removed since may have been personal, and the history still has what it held. */
const OWN_ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
export const isPersonal = (field: string, own: ReadonlyMap<string, FieldInput>): boolean => own.get(field)?.personal ?? (OWN_ID.test(field) || 'personal' in (DATA[field as Datum] ?? {}));

const day = z.iso.date();
const fits = (shape: Pick<FieldInput, 'type' | 'options'> | undefined, value: string) => {
  if (!shape || shape.type === 'text') return true;
  if (shape.type === 'number') return /^-?\d+([.,]\d+)?$/.test(value);
  return shape.type === 'date' ? day.safeParse(value).success : shape.options.includes(value);
};
/** The values that are not of their type, or that the template does not carry. An empty one is a value taken away. */
export function wrongValues(values: Record<string, string>, template: Pick<Definition, 'fields'>, own: ReadonlyMap<string, FieldInput>): string[] {
  const carried = new Set(template.fields.map((entry) => entry.field));
  return Object.entries(values).filter(([field, value]) => value !== '' && (!carried.has(field) || isColumn(field) || !(isTime(field) ? isHours(value) : fits(own.get(field) ?? SHAPES[field as Datum], value)))).map(([field]) => field);
}

/**
 * What the template asks to be written and is not: the data marked as required and, with category 1, 2 or 3, how soon it has to be back and how
 * much data may be lost. `shows` leaves out what whoever asks may not see, and `frees` the person of a device in no one's hands.
 */
export const unwritten = (template: Pick<Definition, 'fields'>, cells: Readonly<Record<string, string>>, { frees, shows = () => true }: { frees: boolean; shows?: (field: string) => boolean }): string[] =>
  template.fields.filter(({ field, from, required }) => (from === 'each' || from === 'once') && (isTime(field) ? isCritical(cells.category) : required) && !cells[field] && shows(field) && !(field === 'person' && frees)).map((entry) => entry.field);

/** What a save leaves: what was sent over what there was. An empty value takes one away; what was not sent stays, so nobody erases what they were not shown. */
export const mergeValues = (before: Record<string, string>, sent: Record<string, string>): Record<string, string> =>
  Object.fromEntries(Object.entries({ ...before, ...sent }).filter(([, value]) => value !== '').sort(([a], [b]) => a.localeCompare(b)));

/** "Ana Lopez <ana@example.com>", or only the name. */
export function personOf(text: string): { name: string; email: string } {
  const found = /^(.*?)\s*<([^<>\s]+@[^<>\s]+)>$/.exec(text.trim());
  return found?.[1] ? { name: found[1], email: found[2]!.toLowerCase() } : { name: text.trim(), email: '' };
}
export const personText = (person: { name: string; email: string }) => (person.email ? `${person.name} <${person.email}>` : person.name);

/** One name in each line, cell, comma or semicolon, as they come out of a sheet; a repeated one once. */
export const namesIn = (text: string): string[] => [...new Map(text.split(/[\r\n\t,;]+/).map((name) => name.trim()).filter(Boolean).map((name) => [name.toLowerCase(), name])).values()];
/** Addresses in a line, and the ones that are not. */
export function addressesIn(text: string): { ips: string[]; wrong: string[] } {
  const all = [...new Set(text.split(/[\s,;]+/).filter(Boolean))];
  return { ips: all.filter(isIPv4), wrong: all.filter((ip) => !isIPv4(ip)) };
}
/** The tags that follow the first one: TR-009, TR-010. Null when it does not end in a number. */
export function tagsAfter(first: string, count: number): string[] | null {
  const found = /^(.*?)(\d{1,15})$/.exec(first.trim());
  return found ? Array.from({ length: count }, (_, index) => found[1]! + String(Number(found[2]) + index + 1).padStart(found[2]!.length, '0')) : null;
}
