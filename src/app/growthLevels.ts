import { GROWTH_BALANCE } from '@content/balance/growth';
import type { DifficultyPolicy } from '@domain/difficulty/DifficultyPolicy';
import type { GrowthBalance } from '@domain/growth/GrowthLevels';

/** The levels the colony grows up by (MJ-02), or null in a mode without. */
export function growthLevels(world: {
  readonly difficulty: Pick<DifficultyPolicy, 'growthLevels'>;
}): GrowthBalance | null {
  return world.difficulty.growthLevels ? GROWTH_BALANCE : null;
}
