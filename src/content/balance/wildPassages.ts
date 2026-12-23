/**
 * The works that open the passages of the forest's special areas (M7-07, M7-08, ADR-0131): each waits
 * for its passage to be found and for a trail leading there. The numbers are estimates.
 */
export const WILD_PASSAGES = {
  logPassage: {
    branch: 'forest',
    parent: null,
    gate: { kind: 'passage', place: 'rottenLog' },
    levels: 1,
    by: 'surplus',
    cost: { sugar: 5, protein: 0 },
    workerDays: 5,
  },
  slopePassage: {
    branch: 'forest',
    parent: null,
    gate: { kind: 'passage', place: 'sandSlope' },
    levels: 1,
    by: 'surplus',
    cost: { sugar: 3, protein: 0 },
    workerDays: 4,
  },
  hollowPassage: {
    branch: 'forest',
    parent: null,
    gate: { kind: 'passage', place: 'mossHollow' },
    levels: 1,
    by: 'surplus',
    cost: { sugar: 8, protein: 0 },
    workerDays: 7,
  },
} as const;
