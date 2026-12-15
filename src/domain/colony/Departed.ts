import type { Hashable, StateHasher } from '../core/StateHasher';
import { CASTES, type Caste } from './Ant';
import { AntLife, type SavedLife } from './AntLife';
import { DEATH_CAUSES, type DeathCause } from './Corpses';

export const DEPARTURE_CAUSES = [...DEATH_CAUSES, 'farewell'] as const;
/** How an ant left the colony: it died, or walked away (kid mode). */
export type DepartureCause = DeathCause | 'farewell';

/** An ant the player knew, as the colony remembers it (schema 14). */
export interface DepartedAnt {
  readonly id: number;
  readonly caste: Caste;
  readonly name: string;
  readonly bornAt: number;
  /** Biological time it died or left (ms). */
  readonly leftAt: number;
  readonly cause: DepartureCause;
  readonly life: SavedLife;
  /** It was a favourite (M2-07d, schema 20): its memory is kept for good. */
  readonly favourite: boolean;
}

/**
 * The ants the player knew and that are gone (M2-03, ADR-0034): their card stays readable as a
 * memorial, and the journal (M2-06) tells of them. The oldest are forgotten beyond `capacity`,
 * but never a favourite (M2-07d, ADR-0044): those are kept on top of it.
 */
export class Departed implements Hashable {
  readonly #items: DepartedAnt[];
  readonly #capacity: number;

  constructor(capacity: number, saved: readonly DepartedAnt[] = []) {
    if (!Number.isInteger(capacity) || capacity < 1) {
      throw new RangeError(`Bad capacity ${capacity}`);
    }
    this.#capacity = capacity;
    this.#items = saved.map((ant) => ({ ...ant, life: { ...ant.life } }));
    this.#forget();
  }

  get items(): readonly DepartedAnt[] {
    return this.#items;
  }

  byId(id: number): DepartedAnt | null {
    for (const ant of this.#items) {
      if (ant.id === id) return ant;
    }
    return null;
  }

  remember(ant: DepartedAnt): void {
    this.#items.push(ant);
    this.#forget();
  }

  /** Forgets the oldest of the others until they fit the capacity again. */
  #forget(): void {
    let others = 0;
    for (const ant of this.#items) if (!ant.favourite) others++;
    for (let k = 0; others > this.#capacity && k < this.#items.length; ) {
      if (this.#items[k]?.favourite) k++;
      else {
        this.#items.splice(k, 1);
        others--;
      }
    }
  }

  data(): DepartedAnt[] {
    return this.#items.map((ant) => ({ ...ant, life: { ...ant.life } }));
  }

  hashInto(hasher: StateHasher): void {
    hasher.uint32(this.#items.length);
    for (const ant of this.#items) {
      hasher
        .uint32(ant.id)
        .uint32(CASTES.indexOf(ant.caste))
        .string(ant.name)
        .float64(ant.bornAt)
        .float64(ant.leftAt)
        .uint32(DEPARTURE_CAUSES.indexOf(ant.cause))
        .bool(ant.favourite);
      new AntLife(ant.life).hashInto(hasher);
    }
  }
}
