import { SOLDIER_BALANCE } from '@content/balance/soldiers';
import type { Brood } from './Brood';

/*
 * How a soldier's larva differs from a worker's once it is settled (M8-01b, ADR-0110), worked out
 * of its whole stage and its whole food.
 */
const { decideAt, larvaStage, larvaFood } = SOLDIER_BALANCE;

/** How many times longer it takes for the way left. */
export const SOLDIER_SLOWNESS = (larvaStage - decideAt) / (1 - decideAt);
/** How many times a worker larva's daily food it eats on that way. */
export const SOLDIER_LARVA_APPETITE = (larvaFood - decideAt) / (larvaStage - decideAt);

/** The larvae and pupae growing into soldiers. */
export function youngSoldiers(brood: Brood): number {
  let n = 0;
  for (let k = 0; k < brood.size; k++) if (brood.soldierAt(k)) n += brood.countAt(k);
  return n;
}
