/** The command buttons' icons (ADR-0105): strokes on a 22 × 22 grid, from the design. */
export const COMMAND_ICONS = {
  squad:
    'M7 6a2.2 2.2 0 1 0 .1 0M15 6a2.2 2.2 0 1 0 .1 0M3 18c0-3.5 2-5.5 4-5.5s4 2 4 5.5M11 18c0-3.5 2-5.5 4-5.5s4 2 4 5.5',
  trail: 'M4 18C5 10 9 14 11 9s4-5 7-5M18 4l-3-1M18 4l-1 3',
  post: 'M6 20V3M6 4h11l-3 3.5L17 11H6M3 20h6',
  gather:
    'M11 3c3 0 5.5 2.2 5.5 5.2C16.5 12 11 19 11 19S5.5 12 5.5 8.2C5.5 5.2 8 3 11 3ZM11 6v4.5M8.8 8.3h4.4',
  avoid: 'M11 3a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM5.4 5.4l11.2 11.2',
  favourite: 'M11 3l2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.8-5 2.8 1.1-5.5L3 8.7 8.6 8Z',
  brood: 'M3 16c0-6 3.5-9 8-9s8 3 8 9ZM8 13h.1M11 12h.1M14 13h.1',
  store:
    'M3 16c0-6 3.5-9 8-9s8 3 8 9ZM11 9.5c-1 1.5-1.8 2.2-1.8 3.2a1.8 1.8 0 0 0 3.6 0c0-1-.8-1.7-1.8-3.2Z',
  wintering: 'M11 3v16M4 7l14 8M18 7 4 15',
  dig: 'M4 18 14 8M11 4.5c3-1 6.5 2.5 6.5 6.5',
  clear: 'M5 5l12 12M17 5 5 17',
  home: 'M3 18c2-6 5-9.5 8-9.5s6 3.5 8 9.5ZM11 18v-4M11 2v4M6 4l2 2.5M16 4l-2 2.5',
  seal: 'M3 18c0-6 3-10 8-10s8 4 8 10ZM7 18v-3h8v3M8 15v-2h6v2',
  rescue: 'M11 3c-3 0-4.5 3-4.5 5.5S8 13 11 13s4.5-2 4.5-4.5S14 3 11 3ZM11 15v5M8 17.5l3 2.5 3-2.5',
} as const;

export type CommandIcon = keyof typeof COMMAND_ICONS;
