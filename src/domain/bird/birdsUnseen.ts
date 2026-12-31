import type { SimSystem } from '../sim/SimSystem';
import { NPC_PERIOD_MS } from '../sim/timing';

/**
 * In place of the birds while the colony rests in a long absence: they come and go, but touch
 * nothing, and nobody reckons with those visits afterwards.
 */
export const BIRDS_UNSEEN: SimSystem = {
  id: 'birds',
  periodMs: NPC_PERIOD_MS,
  update({ state: { birds, clock } }) {
    if (birds) birds.seenTo = clock.worldMs;
  },
};
