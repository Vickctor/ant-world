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
  // The bare southern foot of a hill among the flowers: warm sand, vetches at its edge. Open
  // ground, as quick as the litter.
  {
    id: 'sandSlope',
    x: -400,
    z: 620,
    radiusMm: 90,
    passage: { x: -350, z: 551 },
    pace: 1,
  },
  // The bottom of a hollow, where the rain runs together: wet moss cushions to climb over.
  {
    id: 'mossHollow',
    x: -80,
    z: 780,
    radiusMm: 75,
    passage: { x: -68, z: 697 },
    pace: 0.8,
  },
] as const;
