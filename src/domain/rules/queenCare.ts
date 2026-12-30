import { QUEEN_BALANCE } from '@content/balance/queen';
import type { Colony } from '../colony/Colony';

/**
 * What the player asked for the queen (M8-21, ADR-0165), as the rules feel it. Fed first, she
 * holds out longer and the workers shorter; her escort heals her faster, as far as the colony's
 * nurses reach.
 */

/** How many times the usual the workers bear hunger: their upgrade, and whether she eats first. */
export function hungerPatience({ projects, rearing }: Colony): number {
  return projects.skills.patience * (rearing.queenFirst ? QUEEN_BALANCE.first.workersPatience : 1);
}

/** How many times longer than usual she holds out past the colony's patience. */
export function queenHolds({ projects, rearing }: Colony): number {
  return projects.skills.queenHolds * (rearing.queenFirst ? QUEEN_BALANCE.first.holds : 1);
}

/** How many times faster than usual she recovers. */
export function queenHealing({ rearing, brood }: Colony): number {
  return 1 + QUEEN_BALANCE.escort.healsEach * rearing.escort * brood.care;
}
