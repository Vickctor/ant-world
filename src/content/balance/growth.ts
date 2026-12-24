/**
 * The colony's growth levels (MJ-02, ADR-0144): at each size something is needed before the
 * colony grows on, and upgrade points are spent on it; until then the queen only makes up for the
 * losses. The sizes are the milestone's; the needs are what a colony that big lacks in this game.
 */
export const GROWTH_BALANCE = {
  /** A level's needs are told from this share of its size, so there is time to see to them. */
  toldFrom: 0.8,
  /** The laying falls from full to nothing as the ants and the young grow from the size to this. */
  heldAt: 1.1,
  levels: [
    {
      ants: 40,
      points: 2,
      needs: [
        { kind: 'chamber', purpose: 'brood', count: 1 },
        { kind: 'chamber', purpose: 'store', count: 1 },
      ],
    },
    {
      ants: 80,
      points: 3,
      needs: [
        { kind: 'chamber', purpose: 'brood', count: 2 },
        { kind: 'guards', count: 4 },
      ],
    },
    {
      ants: 150,
      points: 4,
      needs: [
        { kind: 'chamber', purpose: 'store', count: 2 },
        { kind: 'grounds', count: 1 },
      ],
    },
    {
      ants: 220,
      points: 5,
      needs: [
        { kind: 'chamber', purpose: 'brood', count: 3 },
        { kind: 'guards', count: 8 },
      ],
    },
    // The big colony (M8-05, ADR-0149).
    {
      ants: 300,
      points: 6,
      needs: [
        { kind: 'chamber', purpose: 'store', count: 3 },
        { kind: 'guards', count: 12 },
      ],
    },
    {
      ants: 450,
      points: 7,
      needs: [
        { kind: 'chamber', purpose: 'brood', count: 5 },
        { kind: 'grounds', count: 1 },
      ],
    },
    {
      ants: 600,
      points: 8,
      needs: [
        { kind: 'chamber', purpose: 'store', count: 4 },
        { kind: 'guards', count: 18 },
      ],
    },
    {
      ants: 800,
      points: 10,
      needs: [
        { kind: 'chamber', purpose: 'brood', count: 7 },
        { kind: 'guards', count: 25 },
      ],
    },
  ],
} as const;
