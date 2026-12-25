/** One set of icons for the whole interface: 24x24 outlines drawn with the text colour, never read aloud (the label beside them says it). */
const PATHS = {
  home: 'M3 11.5 12 4l9 7.5M5 10v10h5v-6h4v6h5V10',
  operations: 'M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2',
  communications: 'M3 6h18v12H3zM3 7l9 7 9-7',
  users: 'M16 20v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M10 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M20 20v-2a4 4 0 0 0-3-3.9',
  assets: 'M3 7l9-4 9 4-9 4zM3 12l9 4 9-4M3 17l9 4 9-4',
  knowledge: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21h15M9 8h6',
  reports: 'M5 21V9M12 21V4M19 21v-8M3 21h18',
  configuration: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 4v6M8 14v6',
  network: 'M5 12.5a10 10 0 0 1 14 0M8 15.5a6 6 0 0 1 8 0M12 19h.01',
  inspections: 'M4 4h16v16H4zM4 10h16M10 4v16',
  bell: 'M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20h4',
  userPlus: 'M16 20v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M10 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M19 8v6M16 11h6',
  printer: 'M6 9V3h12v6M6 18H4v-7h16v7h-2M7 14h10v7H7z',
  company: 'M4 21V6l8-3 8 3v15M9 21v-5h6v5M9 10h.01M15 10h.01',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  modules: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  backup: 'M4 7c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 7v10c0 1.7 3.6 3 8 3s8-1.3 8-3V7',
  pulse: 'M3 12h4l3-8 4 16 3-8h4',
  help: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17h.01',
  language: 'M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18',
  theme: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5',
  laptop: 'M5 5h14v11H5zM2 19h20',
  workstation: 'M3 4h18v12H3zM12 16v4M8 20h8',
  server: 'M4 3h16v7H4zM4 14h16v7H4zM8 6.5h.01M8 17.5h.01M12 6.5h4M12 17.5h4',
  switch: 'M3 9h18v7H3zM7 12.5h.01M11 12.5h.01M15 12.5h.01M18 12.5h.01',
  power: 'M13 3 5 14h6l-1 7 9-12h-6z',
  battery: 'M3 8h15v8H3zM21 11v2M7 11v2M11 11v2',
  register: 'M7 3h10v7H7zM5 14h14l2 7H3zM8 17.5h.01M12 17.5h.01M16 17.5h.01M12 10v4',
  check: 'M5 12l5 5L20 7',
  cross: 'M6 6l12 12M18 6 6 18',
  minus: 'M6 12h12',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5',
  signOut: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, className = 'h-4 w-4' }: { name: IconName; className?: string }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" className={`shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[name]} />
    </svg>
  );
}
