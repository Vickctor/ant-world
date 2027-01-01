/** How many of the chain's goals are open at once. */
export const CHAIN_OPEN = 3;

/**
 * The great missions (M10-07, ADR-0137; the game's own numbers): the colony's way from its first
 * worker on, in this order. The rewards are food in store (mg) or an upgrade unlocked before its
 * time. The last goal is the nuptial flight (M6).
 */
export const CHAIN_BOOK = [
  { id: 'firstWorker', when: { stamp: 'firstWorker' }, reward: { sugar: 2 } },
  { id: 'aphids', when: { stamp: 'aphids' }, reward: { sugar: 3 } },
  { id: 'workers25', when: { stamp: 'workers25' }, reward: { unlock: 'widerScouting' } },
  { id: 'insect', when: { stamp: 'insect' }, reward: { protein: 3 } },
  { id: 'workers50', when: { stamp: 'workers50' }, reward: { unlock: 'carefulNurses' } },
  { id: 'rain', when: { stamp: 'rain' }, reward: { unlock: 'autoSeal' } },
  { id: 'firstUpgrade', when: { upgrades: 1 }, reward: { sugar: 5 } },
  { id: 'week', when: { stamp: 'week' }, reward: { unlock: 'deepChamber' } },
  { id: 'workers100', when: { stamp: 'workers100' }, reward: { unlock: 'winterFat' } },
  { id: 'workers200', when: { stamp: 'workers200' }, reward: { sugar: 10 } },
  { id: 'year', when: { stamp: 'year' }, reward: { sugar: 10, protein: 5 } },
  { id: 'flight', when: { stamp: 'firstFlight' }, reward: { sugar: 20, protein: 10 } },
] as const;
