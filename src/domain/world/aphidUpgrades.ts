import { UPGRADE_BALANCE } from '@content/balance/upgrades';
import type { ColonyProjects } from '../projects/ColonyProjects';
import { atLevel } from '../projects/Upgrade';

const { frequentMilking, aphidGuard, aphidEggs } = UPGRADE_BALANCE.upgrades;

/**
 * How many times as much honeydew the colony's aphids give, milked more often (M5-04,
 * ADR-0094: tended aphids feed and excrete more; Banks & Nixon 1958).
 */
export function milkingFactor(projects: ColonyProjects | null): number {
  return 1 + atLevel(frequentMilking.honeydewGain, projects?.level('frequentMilking') ?? 0, 0);
}

/**
 * The share of a ladybird larva's eating that still reaches the aphids, their tenders keeping
 * it off (M5-04; Banks 1962).
 */
export function unguardedShare(projects: ColonyProjects | null): number {
  return 1 - atLevel(aphidGuard.guarded, projects?.level('aphidGuard') ?? 0, 0);
}

/**
 * How many times as many aphids hatch in spring, their eggs kept in the nest over the winter
 * (M5-04; Pontin 1960, a related ant).
 */
export function springHatchFactor(projects: ColonyProjects | null): number {
  return 1 + atLevel(aphidEggs.springGain, projects?.level('aphidEggs') ?? 0, 0);
}
