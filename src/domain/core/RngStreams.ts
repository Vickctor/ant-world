import type { Rng, RngState } from './Rng';
import type { Hashable, StateHasher } from './StateHasher';

/**
 * Named random streams, one per system (`npc`, `mortality`, `names`…), all forked from
 * the game seed. A stream depends only on the seed and its name, so systems cannot
 * disturb each other's randomness.
 */
export class RngStreams implements Hashable {
  readonly #root: Rng;
  readonly #streams = new Map<string, Rng>();

  constructor(root: Rng) {
    this.#root = root;
  }

  /** The stream with this name: created on first use, the same object afterwards. */
  stream(name: string): Rng {
    let rng = this.#streams.get(name);
    if (!rng) {
      rng = this.#root.fork(name);
      this.#streams.set(name, rng);
    }
    return rng;
  }

  /** Every stream's state, keyed by name in sorted order. */
  states(): Record<string, RngState> {
    const result: Record<string, RngState> = {};
    for (const name of this.#sortedNames()) {
      result[name] = this.stream(name).state();
    }
    return result;
  }

  restore(states: Readonly<Record<string, RngState>>): void {
    for (const [name, state] of Object.entries(states)) {
      this.stream(name).restore(state);
    }
  }

  hashInto(hasher: StateHasher): void {
    const names = this.#sortedNames();
    hasher.uint32(names.length);
    for (const name of names) {
      const { seed, words } = this.stream(name).state();
      hasher.string(name).uint32(seed);
      for (const word of words) {
        hasher.uint32(word);
      }
    }
  }

  #sortedNames(): string[] {
    return [...this.#streams.keys()].sort();
  }
}
