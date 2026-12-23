/**
 * The forest's special areas (M7-07, ADR-0131): open spots of the 2 m forest, clear of trunks
 * and stones, within a trail's reach of the nest. Millimetres, as the forest's.
 */
export const WILD_PLACES = [
  // Under the pine: an old log fallen to wood mould. Crumbs and splinters slow the ants.
  {
    id: 'rottenLog',
    x: 300,
    z: -580,
    radiusMm: 85,
    passage: { x: 266, z: -502 },
    pace: 0.7,
  },
] as const;
