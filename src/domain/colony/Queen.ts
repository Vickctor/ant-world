import type { StateHasher } from '../core/StateHasher';
import type { BioMs } from '../core/units';
import { Ant, type AntId, type AntStory } from './Ant';

/** A queen's own story: her ant's, and her condition (schema 14). */
export interface QueenStory extends AntStory {
  readonly condition?: number;
}

/**
 * The colony's queen: an ant that stays in her chamber, where the brood is kept. Her
 * condition (M2-03, ADR-0035) is 1 while she is well; a long famine or drought wears it down,
 * and she lays as much as it lets her.
 */
export class Queen extends Ant {
  /** The nest zone she lives in (Zone.id): the brood chamber. */
  readonly chamber: number;
  #condition: number;

  constructor(id: AntId, bornAt: BioMs, name: string, chamber: number, story: QueenStory = {}) {
    super(id, 'queen', bornAt, name, story);
    if (!Number.isInteger(chamber) || chamber < 0) throw new RangeError(`Bad chamber ${chamber}`);
    const condition = story.condition ?? 1;
    if (!(condition >= 0 && condition <= 1)) throw new RangeError(`Bad condition ${condition}`);
    this.chamber = chamber;
    this.#condition = condition;
  }

  /** 0 … 1: how well she is. */
  get condition(): number {
    return this.#condition;
  }

  /** Moves her condition by `delta`, kept within 0 … 1. */
  strain(delta: number): void {
    this.#condition = Math.min(1, Math.max(0, this.#condition + delta));
  }

  override hashInto(hasher: StateHasher): void {
    super.hashInto(hasher);
    hasher.uint32(this.chamber).float64(this.#condition);
  }
}
