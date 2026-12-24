/** The foraging grounds (MJ-01, ADR-0143). */
export const HU_GROUNDS = {
  heading: 'Gyűjtőterület',
  hint: 'Ahol sokat gyűjtenek, ott néhány napig kevesebb élelem terem. Kattints egy ismert területre, és a gyűjtők meg a felderítők oda járnak.',
  mapLabel: 'Az ismert gyűjtőterületek',
  level: { rich: 'gazdag', fair: 'közepes', poor: 'kimerült' },
  home: 'A fészek körül: {level} ({percent}%)',
  area: '{distance} cm-re a fészektől: {level} ({percent}%)',
  now: 'Most ide járnak:',
  moveOn: 'Kimerült a gyűjtőterület, válassz másikat!',
} as const;
