import type { Colony } from '@domain/colony/Colony';
import type { GrowthBalance, GrowthNeed } from '@domain/growth/GrowthLevels';
import { haveOf } from '@domain/growth/growthNeeds';
import type { Simulation } from '@domain/sim/Simulation';

/** One thing the colony needs for its next level, and how much of it there is (MJ-02). */
export interface GrowthNeedInfo {
  readonly need: GrowthNeed;
  readonly have: number;
}

/** The colony's next growth level (MJ-02). */
export interface GrowthInfo {
  /** The levels reached, of how many. */
  readonly level: number;
  readonly levels: number;
  /** Whether the colony is big enough for the player to see to the next one. */
  readonly told: boolean;
  /** The size it stops growing at without the next level. */
  readonly ants: number;
  readonly points: number;
  /** The upgrade points there are. */
  readonly havePoints: number;
  readonly needs: readonly GrowthNeedInfo[];
  /** The part of the laying the missing level holds back, 0 … 1. */
  readonly held: number;
}

/** The `Growth` answer; null after the last level. */
export function growthInfo(
  colony: Colony,
  sim: Simulation,
  balance: GrowthBalance,
): GrowthInfo | null {
  const next = colony.growth.next(balance);
  if (!next) return null;
  const { growth, population, brood } = colony;
  const size = population.size + brood.total;
  return {
    level: growth.level,
    levels: balance.levels.length,
    told: growth.told(size, balance),
    ants: next.ants,
    points: next.points,
    havePoints: sim.missions?.points ?? 0,
    needs: next.needs.map((need) => ({ need, have: haveOf(sim, need) })),
    held: 1 - growth.layingFactor(size, balance),
  };
}
