import { RATION_BALANCE } from '@content/balance/ration';
import type { Hashable, StateHasher } from '../core/StateHasher';

export const RATION_LEVELS = ['full', 'thrifty', 'lean'] as const;
/** How sparingly the player has the colony eat (M10-02). */
export type RationLevel = (typeof RATION_LEVELS)[number];

export function isRationLevel(value: unknown): value is RationLevel {
  return typeof value === 'string' && (RATION_LEVELS as readonly string[]).includes(value);
}

/** The player's ration (M10-02): it scales the food eaten, the laying and the ants' pace. */
export class Rationing implements Hashable {
  level: RationLevel;

  constructor(level: RationLevel = 'full') {
    if (!isRationLevel(level)) throw new RangeError(`Bad ration level ${level}`);
    this.level = level;
  }

  /** The share of its food the colony eats. */
  get food(): number {
    return RATION_BALANCE[this.level].food;
  }

  get laying(): number {
    return RATION_BALANCE[this.level].laying;
  }

  get pace(): number {
    return RATION_BALANCE[this.level].pace;
  }

  hashInto(hasher: StateHasher): void {
    hasher.uint32(RATION_LEVELS.indexOf(this.level));
  }
}
