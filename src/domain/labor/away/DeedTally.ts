import type { Ant } from '../../colony/Ant';
import { LIFE_DEEDS, type LifeDeed } from '../../colony/AntLife';

/** Who in the crew did a kind of deed this step: a run of ranks, from the oldest or the youngest. */
export interface DeedGroup {
  readonly first: number;
  readonly count: number;
  readonly fromYoungest: boolean;
}

/** Hands out the ranks of a group: the crew's ants by rank. */
export interface CrewRanks {
  at(rank: number): Ant | undefined;
  fromYoungest(rank: number): Ant | undefined;
}

/**
 * The life stories while the colony is away (M2-05, ADR-0034): the time-away labour works out
 * how many loads, milkings, feedings and cleanings its workers did, as fractions; the whole
 * ones go to the ants of the work in turn, so each one's story grows as it would have walking.
 * What is left over waits for the next step. Not saved: a catch-up is over before the next save
 * that matters, and a lost fraction is less than one deed.
 */
export class DeedTally {
  readonly #owed = new Float64Array(LIFE_DEEDS.length);
  readonly #next = new Int32Array(LIFE_DEEDS.length);

  /** Starts afresh (a new catch-up). */
  reset(): void {
    this.#owed.fill(0);
    this.#next.fill(0);
  }

  /** `amount` more of `deed` done by `group`; the whole ones go to its ants, one each in turn. */
  add(deed: LifeDeed, amount: number, group: DeedGroup, crew: CrewRanks, bioMs: number): void {
    const k = LIFE_DEEDS.indexOf(deed);
    if (group.count <= 0 || !(amount > 0)) return;
    const owed = (this.#owed[k] ?? 0) + amount;
    const whole = Math.floor(owed);
    const size = group.count;
    const each = Math.floor(whole / size);
    const extra = whole - each * size;
    const next = (this.#next[k] ?? 0) % size;
    for (let r = 0; r < size; r++) {
      // Everyone gets `each`; the `extra` ones next in turn get one more.
      const times = each + ((r - next + size) % size < extra ? 1 : 0);
      if (times === 0) continue;
      const rank = group.first + r;
      const ant = group.fromYoungest ? crew.fromYoungest(rank) : crew.at(rank);
      ant?.life.did(deed, bioMs, times);
    }
    this.#owed[k] = owed - whole;
    this.#next[k] = (next + extra) % size;
  }
}
