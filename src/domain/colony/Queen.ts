import type { StateHasher } from '../core/StateHasher';
import type { BioMs } from '../core/units';
import { Ant, type AntId, type AntStory } from './Ant';

/** What wears the queen down (M8-21): water in her chamber, or what the colony lacks. */
export type QueenTrouble = 'flood' | 'hunger' | 'thirst';

/** A queen's own story: her ant's, and her condition (schema 14). */
export interface QueenStory extends AntStory {
  readonly condition?: number;
}

/**
 * The colony's queen: an ant that never leaves the nest, and walks from chamber to chamber
 * (`QueenRoaming`, M8-21). Her condition (M2-03, ADR-0035) is 1 while she is well; a long famine or drought wears it down,
 * and she lays as much as it lets her.
 */
export class Queen extends Ant {
  #chamber: number;
  #condition: number;
  /** What wears her down now; null: nothing. Told by the rules, not saved. */
  trouble: QueenTrouble | null = null;

  constructor(id: AntId, bornAt: BioMs, name: string, chamber: number, story: QueenStory = {}) {
    super(id, 'queen', bornAt, name, story);
    if (!Number.isInteger(chamber) || chamber < 0) throw new RangeError(`Bad chamber ${chamber}`);
    const condition = story.condition ?? 1;
    if (!(condition >= 0 && condition <= 1)) throw new RangeError(`Bad condition ${condition}`);
    this.#chamber = chamber;
    this.#condition = condition;
  }

  /** The nest zone she is in (Zone.id). */
  get chamber(): number {
    return this.#chamber;
  }

  moveTo(chamber: number): void {
    this.#chamber = chamber;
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
