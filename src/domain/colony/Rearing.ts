import { QUEEN_BALANCE } from '@content/balance/queen';
import type { Hashable, StateHasher } from '../core/StateHasher';

export const LAYING_PACES = ['restrained', 'usual', 'plentiful'] as const;
/** How much the player wants the queen to lay (M8-01a, ADR-0110). */
export type LayingPace = (typeof LAYING_PACES)[number];

export const REARING_DIRECTIONS = ['workers', 'few', 'many'] as const;
/** What the larvae should grow into (M8-01b): only workers, a few soldiers or many. */
export type RearingDirection = (typeof REARING_DIRECTIONS)[number];

/**
 * What the player asked of the brood, as the save holds it (schema 55; soldiers schema 56, the
 * queen's food and escort schema 76).
 */
export interface SavedRearing {
  readonly pace: LayingPace;
  readonly soldiers: RearingDirection;
  /** The part of a soldier owed from the larvae settled so far (0 … 1). */
  readonly soldierCredit: number;
  /** In need the queen eats first (M8-21). */
  readonly queenFirst: boolean;
  /** Nurses kept with her besides the usual ones. */
  readonly escort: number;
}

const AS_BEFORE: SavedRearing = {
  pace: 'usual',
  soldiers: 'workers',
  soldierCredit: 0,
  queenFirst: false,
  escort: 0,
};

/** Whether `value` names a pace of laying. */
export function isLayingPace(value: unknown): value is LayingPace {
  return typeof value === 'string' && (LAYING_PACES as readonly string[]).includes(value);
}

/** Whether `value` names a direction of rearing. */
export function isRearingDirection(value: unknown): value is RearingDirection {
  return typeof value === 'string' && (REARING_DIRECTIONS as readonly string[]).includes(value);
}

/** Whether `value` is a size the queen's escort can have. */
export function isEscort(value: unknown): value is number {
  return (
    Number.isInteger(value) && Number(value) >= 0 && Number(value) <= QUEEN_BALANCE.escort.most
  );
}

/**
 * The player's direction for the colony's young and their mother (M8-01, ADR-0110): the pace of
 * laying, whether soldiers are raised, whether she eats first in need and how many nurses more
 * keep with her (M8-21). A direction, not a number: what comes of it is up to the stores,
 * the nurses and the nest.
 */
export class Rearing implements Hashable {
  #pace: LayingPace;
  #soldiers: RearingDirection;
  #credit: number;
  #queenFirst: boolean;
  #escort: number;

  constructor(saved: SavedRearing = AS_BEFORE) {
    const { pace, soldiers, soldierCredit } = saved;
    if (!isLayingPace(pace)) throw new RangeError(`Bad laying pace ${pace}`);
    if (!isRearingDirection(soldiers)) throw new RangeError(`Bad rearing direction ${soldiers}`);
    if (!(soldierCredit >= 0 && soldierCredit < 1)) {
      throw new RangeError(`Bad soldier credit ${soldierCredit}`);
    }
    if (!isEscort(saved.escort)) throw new RangeError(`Bad escort ${saved.escort}`);
    this.#queenFirst = saved.queenFirst;
    this.#escort = saved.escort;
    this.#pace = pace;
    this.#soldiers = soldiers;
    this.#credit = soldierCredit;
  }

  get pace(): LayingPace {
    return this.#pace;
  }

  setPace(pace: LayingPace): void {
    this.#pace = pace;
  }

  get soldiers(): RearingDirection {
    return this.#soldiers;
  }

  setSoldiers(direction: RearingDirection): void {
    this.#soldiers = direction;
  }

  get queenFirst(): boolean {
    return this.#queenFirst;
  }

  setQueenFirst(on: boolean): void {
    this.#queenFirst = on;
  }

  get escort(): number {
    return this.#escort;
  }

  setEscort(nurses: number): void {
    this.#escort = nurses;
  }

  /** It is as every colony was before the player had a say. */
  get asBefore(): boolean {
    const young = this.#pace === 'usual' && this.#soldiers === 'workers' && this.#credit === 0;
    return young && !this.#queenFirst && this.#escort === 0;
  }

  /**
   * How many of `larvae` grow into soldiers when `share` (0 … 1) of them may: whole ones, the
   * rest carried over to the next larvae, so small cohorts have their share too.
   */
  settle(larvae: number, share: number): number {
    const due = this.#credit + larvae * share;
    const soldiers = Math.min(larvae, Math.floor(due));
    this.#credit = Math.min(due - soldiers, MOST_CREDIT);
    return soldiers;
  }

  data(): SavedRearing {
    return {
      pace: this.#pace,
      soldiers: this.#soldiers,
      soldierCredit: this.#credit,
      queenFirst: this.#queenFirst,
      escort: this.#escort,
    };
  }

  hashInto(hasher: StateHasher): void {
    hasher
      .uint32(LAYING_PACES.indexOf(this.#pace))
      .uint32(REARING_DIRECTIONS.indexOf(this.#soldiers))
      .float64(this.#credit);
    // Only once asked for: an older colony hashes as before (M8-21).
    if (this.#queenFirst || this.#escort > 0) {
      hasher.uint32(this.#queenFirst ? 1 : 0).uint32(this.#escort);
    }
  }
}

/** Below 1, as the save asks for. */
const MOST_CREDIT = 1 - 2 ** -32;
