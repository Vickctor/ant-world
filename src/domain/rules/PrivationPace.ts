import { MOULD_BALANCE } from '@content/balance/mould';
import type { Colony } from '../colony/Colony';
import { LACK_HUNGER, LACK_THIRST } from '../colony/Hardship';
import type { DifficultyPolicy } from '../difficulty/DifficultyPolicy';
import type { PrivationBalance } from './Privation';
import { hungerPatience } from './queenCare';

/**
 * How fast a game's ants walk (M2-03, ADR-0035), 0 … 1: slower the further the colony is into
 * its patience with hunger or thirst. Worked out from the saved clocks alone, so a loaded game
 * walks as one that never stopped.
 */
export class PrivationPace {
  readonly #balance: Pick<PrivationBalance, 'hunger' | 'thirst' | 'slowdown'>;
  readonly #difficulty: DifficultyPolicy;

  constructor(
    balance: Pick<PrivationBalance, 'hunger' | 'thirst' | 'slowdown'>,
    difficulty: DifficultyPolicy,
  ) {
    if (!(balance.slowdown >= 0 && balance.slowdown < 1)) {
      throw new RangeError(`Bad slowdown ${balance.slowdown}`);
    }
    this.#balance = balance;
    this.#difficulty = difficulty;
  }

  paceOf(colony: Colony): number {
    const { hunger, thirst, slowdown } = this.#balance;
    const scale = this.#difficulty.graceScale;
    const h = colony.hardship;
    const level = Math.max(
      h.level(LACK_HUNGER, hunger.graceBioDays * scale * hungerPatience(colony)),
      h.level(LACK_THIRST, thirst.graceBioDays * scale),
    );
    // The quarantine slows the work too (M10-03).
    const quarantine = colony.quarantine ? MOULD_BALANCE.quarantine.pace : 1;
    return (1 - slowdown * level) * colony.rationing.pace * quarantine;
  }
}
