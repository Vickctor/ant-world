/**
 * Hungarian UI text. Every visible string lives here; the model only sends codes.
 * Placeholders: `{name}`, filled by `t(key, { name })`.
 */
export const hu = {
  app: {
    title: 'Hangyavilág',
  },
  phase: {
    founding: 'Alapítás',
    relocation: 'Költözés',
    established: 'Kolónia',
  },
  hud: {
    label: 'Kolónia állapota',
    colonyDay: '{day}. nap',
    accelerated: 'gyorsítva',
    acceleratedHint: 'A biológiai idő ×{scale} sebességgel telik',
  },
  units: {
    days: '{count} nap',
    milliseconds: '{value} ms',
  },
  rejection: {
    'unknown-command': 'ismeretlen parancs',
    'invalid-value': 'érvénytelen érték',
    'no-change': 'nincs változás',
  },
  debug: {
    title: 'Debug',
    loop: 'Időfolyam',
    pause: 'Szünet',
    resume: 'Folytatás',
    step: 'Léptetés',
    speed: 'Sebesség',
    biology: 'Biológia',
    phaseTempo: 'fázis szerint',
    phase: 'Fázis',
    clocks: 'Órák',
    tick: 'Lépés',
    simTime: 'Mozgásidő',
    bioTime: 'Biológiai idő',
    performance: 'Teljesítmény',
    fps: 'Képkocka/s',
    frame: 'Képkockaidő',
    simCost: 'Szimuláció/képkocka',
    simCostMax: 'Szimuláció csúcs',
    steps: 'Lépés/képkocka',
    state: 'Állapot',
    seed: 'Seed',
    hash: 'Állapot-hash',
    gaps: 'Rések (eldobva)',
    lastRejection: 'Utolsó elutasítás',
    none: '–',
  },
} as const;
