import type { Hashable, StateHasher } from '../core/StateHasher';

export const LAYING_PACES = ['restrained', 'usual', 'plentiful'] as const;
/** How much the player wants the queen to lay (M8-01a, ADR-0110). */
export type LayingPace = (typeof LAYING_PACES)[number];

/** What the player asked of the brood, as the save holds it (schema 55). */
export interface SavedRearing {
  readonly pace: LayingPace;
}

/** Whether `value` names a pace of laying. */
export function isLayingPace(value: unknown): value is LayingPace {
  return typeof value === 'string' && (LAYING_PACES as readonly string[]).includes(value);
}

/**
 * The player's direction for the colony's young (M8-01a, ADR-0110): the pace of laying. A
 * direction, not a number: what comes of it is up to the stores, the nurses and the nest.
 */
export class Rearing implements Hashable {
  #pace: LayingPace;

  constructor(saved: SavedRearing = { pace: 'usual' }) {
    if (!isLayingPace(saved.pace)) throw new RangeError(`Bad laying pace ${saved.pace}`);
    this.#pace = saved.pace;
  }

  get pace(): LayingPace {
    return this.#pace;
  }

  setPace(pace: LayingPace): void {
    this.#pace = pace;
  }

  data(): SavedRearing {
    return { pace: this.#pace };
  }

  hashInto(hasher: StateHasher): void {
    hasher.uint32(LAYING_PACES.indexOf(this.#pace));
  }
}
