/**
 * The field journal's observations (M2-07b, ADR-0034, ADR-0042), in the journal's order: what
 * the ant is doing, and what must be there for the observation to be dealt. The owner chose
 * about fifteen, from what the ants already do, a click on the ant to make one, and the place
 * in the task's text. A task's text, place, fact and source are UI text (src/ui/i18n).
 *
 * The activities take in the short steps around the work, so the ant can be caught: a nurse on
 * its way to the larvae with a full crop is feeding them as far as the player can tell.
 */
export const OBSERVATION_BOOK = [
  {
    id: 'feedLarva',
    activities: ['toBrood', 'feeding'],
    needs: [{ kind: 'brood', stage: 'larva' }],
  },
  { id: 'feedQueen', activities: ['toQueen', 'feedingQueen'], needs: [] },
  {
    id: 'carryEgg',
    activities: ['pickingBrood', 'carryingBrood', 'droppingBrood'],
    young: 'egg',
    needs: [{ kind: 'brood', stage: 'egg' }],
  },
  {
    id: 'carryPupa',
    activities: ['pickingBrood', 'carryingBrood', 'droppingBrood'],
    young: 'pupa',
    needs: [{ kind: 'brood', stage: 'pupa' }],
  },
  {
    id: 'drawFromStores',
    activities: ['toPantry', 'filling'],
    needs: [{ kind: 'brood', stage: 'larva' }],
  },
  { id: 'rest', activities: ['resting'], needs: [] },
  // At night and in the midday rest (M1-12).
  { id: 'doze', activities: ['dozing'], needs: [] },
  {
    id: 'carryWaste',
    activities: ['pickingWaste', 'carryingWaste', 'dumping'],
    needs: [{ kind: 'waste' }],
  },
  { id: 'carryCorpse', activities: ['carryingCorpse'], needs: [{ kind: 'corpses' }] },
  // Out in the garden: a scout walking out through the nest is not exploring it yet.
  { id: 'scout', activities: ['scouting'], outside: true, needs: [] },
  { id: 'tendAphids', activities: ['tending'], needs: [{ kind: 'aphids' }] },
  {
    id: 'carryHoneydew',
    activities: ['carrying'],
    food: 'honeydew',
    needs: [{ kind: 'food', food: 'honeydew' }],
  },
  {
    id: 'carryInsect',
    activities: ['carrying'],
    food: 'insect',
    needs: [{ kind: 'food', food: 'insect' }],
  },
  {
    id: 'carrySeed',
    activities: ['carrying'],
    food: 'seeds',
    needs: [{ kind: 'food', food: 'seeds' }],
  },
  // A rain drop: drunk where it lies, then carried home in the crop.
  {
    id: 'drinkRain',
    activities: ['gathering', 'carrying'],
    food: 'water',
    needs: [{ kind: 'food', food: 'water' }],
  },
] as const;

export const OBSERVATION_BALANCE = {
  /** Open observations at a time (ADR-0034). */
  places: 3,
} as const;
