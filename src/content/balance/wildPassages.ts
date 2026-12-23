/**
 * The works that open the passages of the forest's special areas (M7-07, ADR-0131): each waits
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
} as const;
