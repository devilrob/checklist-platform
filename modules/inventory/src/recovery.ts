import { z } from 'zod';
import type { Near } from './register.js';

/** How soon a device has to be back (RTO) and how much data may be lost (RPO), in hours, and what the ones it depends on make of it. Pure. */

export const TIMES = ['rto', 'rpo'] as const;
export type Time = (typeof TIMES)[number];
export const isTime = (field: string): field is Time => (TIMES as readonly string[]).includes(field);
/** The categories that have to say both; "not applicable" does not. */
export const CRITICAL = ['1', '2', '3'] as const;
export const isCritical = (category: string | undefined): boolean => (CRITICAL as readonly string[]).includes(category ?? '');

const HOURS = /^\d{1,5}([.,]\d{1,2})?$/;
export const isHours = (text: string): boolean => HOURS.test(text);
export const hoursOf = (text: string | undefined): number | null => (text && isHours(text) ? Number(text.replace(',', '.')) : null);

/** What a company usually asks of each category. It is offered to a new device, which may say otherwise. */
export const RECOVERY_KEY = 'inventory.recovery';
const hours = z.number().min(0).max(99_999).multipleOf(0.01).nullable();
const both = z.object({ rto: hours, rpo: hours });
export const targetsSchema = z.object({ 1: both, 2: both, 3: both });
export type Targets = z.infer<typeof targetsSchema>;
export const NO_TARGETS: Targets = { 1: { rto: null, rpo: null }, 2: { rto: null, rpo: null }, 3: { rto: null, rpo: null } };
export const targetOf = (targets: Targets, category: string, time: Time): string => (isCritical(category) ? String(targets[category as '1'][time] ?? '') : '');

export type Hours = Record<Time, number | null>;
/** A device to depend on, with the times it really has: its own, or the longer ones of what it depends on in turn. */
export interface Support extends Near, Hours { /** In the trash. */ gone?: true }
export interface Real extends Hours { /** The ones that take longer than the device promises. */ by: string[] }
/** Everything is taken to start recovering at the same moment, so the slowest one decides. */
export function withSupport(own: Hours, support: ({ name: string } & Hours)[]): Real {
  const real = (time: Time) => support.reduce<number | null>((most, other) => (other[time] === null ? most : Math.max(most ?? 0, other[time])), own[time]);
  return { rto: real('rto'), rpo: real('rpo'), by: support.filter((other) => TIMES.some((time) => own[time] !== null && other[time] !== null && other[time] > own[time])).map((other) => other.name) };
}

export interface Node extends Support { dependsOn: string[] | null; out: boolean }
export type Graph = ReadonlyMap<string, Node>;
/** All it needs to work, however far. Two that depend on each other are counted once; what is out of service supports nothing. */
export function supportOf(id: string, graph: Graph): Node[] {
  const seen = new Set([id]);
  const found: Node[] = [];
  const queue = [...(graph.get(id)?.dependsOn ?? [])];
  for (let next = queue.pop(); next !== undefined; next = queue.pop()) {
    const node = graph.get(next);
    if (!node || seen.has(next)) continue;
    seen.add(next);
    found.push(node);
    if (!node.out) queue.push(...(node.dependsOn ?? []));
  }
  return found.sort((a, b) => a.name.localeCompare(b.name));
}

export interface Recovery extends Real {
  /** It depends on these and nobody wrote their times, so they are not counted. */
  unknown: string[];
  /** It depends on these, which are out of service or in the trash. */
  stopped: string[];
}
export function recoveryOf(id: string, graph: Graph): Recovery {
  const own = graph.get(id) ?? { rto: null, rpo: null };
  const all = supportOf(id, graph);
  const working = all.filter((node) => !node.out);
  return { ...withSupport(own, working), unknown: working.filter((node) => node.rto === null || node.rpo === null).map((node) => node.name), stopped: all.filter((node) => node.out).map((node) => node.name) };
}
/** It cannot keep what it promises, or it stands on something that is gone. */
export const isLate = (recovery: Recovery): boolean => recovery.by.length > 0 || recovery.stopped.length > 0;

/** The ones in service that stop, directly or not, when this one does. */
export function affectedBy(id: string, graph: Graph): Node[] {
  const over = new Map<string, Node[]>();
  for (const node of graph.values()) if (!node.out) for (const other of node.dependsOn ?? []) over.set(other, [...(over.get(other) ?? []), node]);
  const found = new Map<string, Node>();
  const queue = [id];
  for (let next = queue.pop(); next !== undefined; next = queue.pop()) for (const node of over.get(next) ?? []) if (node.id !== id && !found.has(node.id)) { found.set(node.id, node); queue.push(node.id); }
  return [...found.values()].sort((a, b) => a.name.localeCompare(b.name));
}
