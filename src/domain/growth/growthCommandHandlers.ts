import type { CommandHandlers } from '../sim/CommandHandler';
import type { SimState } from '../sim/SimState';
import type { GrowthBalance, GrowthLevel } from './GrowthLevels';
import { needsMet } from './growthNeeds';

/** The level the colony is told of now, or null: none left, or too small yet. */
export function toldLevel(state: SimState, balance: GrowthBalance): GrowthLevel | null {
  const { colony } = state;
  if (!colony) return null;
  const { growth, population, brood } = colony;
  return growth.told(population.size + brood.total, balance) ? growth.next(balance) : null;
}

/**
 * The colony grows up a level (MJ-02, ADR-0144): once it has what a colony of its size needs, for
 * upgrade points. `balance` null: a mode without levels.
 */
export function growthCommandHandlers(
  balance: GrowthBalance | null,
): Pick<CommandHandlers, 'GrowUp' | 'DebugGrowUp'> {
  if (!balance) return NO_LEVELS;
  return {
    GrowUp: {
      validate(state) {
        const level = toldLevel(state, balance);
        if (!level) return 'no-change';
        if (!needsMet(state, level)) return 'locked';
        return (state.missions?.points ?? 0) < level.points ? 'too-few-points' : null;
      },
      apply(state) {
        const level = toldLevel(state, balance);
        if (!level || !state.colony) return;
        state.missions?.spend(level.points);
        state.colony.growth.rise();
        state.grounds?.grow(state.colony.growth.level);
      },
    },
    DebugGrowUp: {
      validate({ colony }) {
        if (!colony) return 'not-found';
        return colony.growth.next(balance) ? null : 'no-change';
      },
      apply({ colony, grounds }) {
        while (colony?.growth.next(balance)) colony.growth.rise();
        if (colony) grounds?.grow(colony.growth.level);
      },
    },
  };
}

/** In a mode without levels, and where there is no colony: refused. */
export const NO_LEVELS: Pick<CommandHandlers, 'GrowUp' | 'DebugGrowUp'> = {
  GrowUp: { validate: () => 'no-change', apply: () => {} },
  DebugGrowUp: { validate: () => 'no-change', apply: () => {} },
};
