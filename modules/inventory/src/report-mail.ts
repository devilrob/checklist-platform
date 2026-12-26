import type { Letter, LetterPart } from '@platform/contracts';
import type { ClassHealth, ExecutiveSummary, Observation } from './insights.js';
import type { Settings } from './model.js';
import { MONTHS } from './report-name.js';

export const DEFAULT_SUBJECT = 'Monthly Inventory - {month} {year}';
/** The subject asked for, with the month and the year filled in. */
export const reportSubject = (month: string, year: number, subject = '') => (subject.trim() || DEFAULT_SUBJECT).replaceAll('{month}', month).replaceAll('{year}', String(year));

export interface MailFacts {
  month: string;
  year: number;
  summary: ExecutiveSummary;
  observations: Observation[];
  classes: ClassHealth[];
  /** Devices with something missing, by what is missing. */
  actions: { problem: string; devices: number }[];
  approvedExceptions: number;
  topOpen: { device: string; title: string; bucket: string; overdue: boolean }[];
}

const SCOPE = { workstation: 'Workstations', server: 'Servers', network: 'Network', pos: 'Point of sale', other: 'Other' } as const;
const STATE = { healthy: 'healthy', attention: 'needs attention', critical: 'critical' } as const;
const OBSERVATION: Record<Observation['code'], (value: number) => string> = {
  coverage_up: (v) => `Scan coverage rose ${v} points.`, coverage_down: (v) => `Scan coverage fell ${v} points.`, critical_open: (v) => `${v} critical or high findings are open.`,
  overdue: (v) => `${v} findings are past their term.`, risks_ending: (v) => `${v} accepted risks have ended or end within 30 days.`, reopened: (v) => `${v} fixed findings came back.`,
  scanner_trouble: (v) => `${v} scan tasks gave a report smaller than usual or incomplete.`, classes_critical: (v) => `${v} kinds of device are in a critical state.`,
  no_scans: () => 'No Greenbone scan has ended this month yet: the scan numbers below are not a clean result.', earlier_open: (v) => `${v} open findings are not counted: no scan of this month looked for them.`,
};

/** The message: only the parts chosen, each from numbers the report carries. */
export function reportLetter(facts: MailFacts, sections: Settings['report']['sections'], attached: boolean, attachNote: string, link = ''): Letter {
  const s = facts.summary;
  const states = facts.classes.map((row) => row.state);
  const bad = states.includes('critical') || s.overdue > 0;
  const parts: (LetterPart | false)[] = [
    { text: [attached ? 'The workbook is attached.' : attachNote, link ? `The reports, with the workbook of each: ${link}` : ''].filter(Boolean).join('\n') },
    sections.summary && { facts: [['Scan coverage', s.coverage === null ? 'n/a' : `${s.coverage}%`], ['Open critical and high findings', String(s.openCriticalHigh)], ['Past their term', String(s.overdue)], ['Accepted risks ending within 30 days', String(s.risksEndingIn30)]] },
    sections.summary && facts.observations.length > 0 && { heading: 'What to know', items: facts.observations.map((entry) => OBSERVATION[entry.code](entry.value)) },
    sections.actions && { heading: 'Devices with something missing', items: facts.actions.length ? facts.actions.slice(0, 10).map((row) => `${row.problem}: ${row.devices}`) : ['None'] },
    sections.coverage && { heading: 'Scan coverage by kind of device', items: facts.classes.map((row) => `${SCOPE[row.scope]}: ${row.coverage ?? 'n/a'}% of ${row.devices}`) },
    sections.exceptions && { facts: [['Approved exceptions', String(facts.approvedExceptions)]] },
    sections.health && { heading: 'Health by kind of device', items: facts.classes.map((row) => `${SCOPE[row.scope]}: ${STATE[row.state]}`) },
    sections.topOpen && { heading: 'Main open findings', items: facts.topOpen.length ? facts.topOpen.map((row) => `${row.bucket}${row.overdue ? ' (past term)' : ''}: ${row.title} on ${row.device}`) : ['None'] },
  ];
  return {
    title: reportSubject(facts.month, facts.year), tone: bad ? 'attention' : 'plain', ...(bad && { status: 'Needs attention' }),
    parts: parts.filter((part): part is LetterPart => part !== false),
  };
}

export { MONTHS };
