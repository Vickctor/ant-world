import type { Rng } from '../core/Rng';
import { isAntName } from './Ant';
import type { NameRegistry } from './Population';

/**
 * The words names are made of, in one language (src/content/names). Names are data: they go
 * into the save and the player can change them, so they are not UI text.
 */
export interface NameList {
  /** Workers' names: one word each. */
  readonly words: readonly string[];
  /** Put before a word when every word is taken: "<adjective> <word>". */
  readonly adjectives: readonly string[];
  /** Queens' names. */
  readonly queens: readonly string[];
}

/** Random picks before the generator walks the list in order. */
const RANDOM_TRIES = 8;

/**
 * Names for new ants (docs/adr/0020-kolonia-es-nevek.md): a word no living ant carries; when
 * every word is taken, an adjective and a word; when those are taken too, a word again.
 * Every choice comes from the seeded stream, so the same game gives the same names.
 */
export class NameGenerator {
  readonly #list: NameList;
  readonly #rng: Rng;

  constructor(list: NameList, rng: Rng) {
    for (const name of [...list.words, ...list.adjectives, ...list.queens]) {
      if (!isAntName(name)) throw new RangeError(`Not a usable name: "${name}"`);
    }
    const longest = (names: readonly string[]) => Math.max(0, ...names.map((n) => n.length));
    if (!isAntName(`${'x'.repeat(longest(list.adjectives))} ${'x'.repeat(longest(list.words))}`)) {
      throw new RangeError('An adjective and a word make too long a name');
    }
    if (list.words.length === 0 || list.queens.length === 0) {
      throw new RangeError('A name list needs words and queens');
    }
    this.#list = list;
    this.#rng = rng;
  }

  worker(taken: NameRegistry): string {
    const { words, adjectives } = this.#list;
    const word = this.#free(words.length, (i) => words[i] as string, taken);
    if (word !== null) return word;
    const pairs = adjectives.length * words.length;
    const pair = this.#free(
      pairs,
      (i) => `${adjectives[Math.floor(i / words.length)]} ${words[i % words.length]}`,
      taken,
    );
    return pair ?? (words[this.#rng.int(words.length)] as string);
  }

  queen(taken: NameRegistry): string {
    const { queens } = this.#list;
    return (
      this.#free(queens.length, (i) => queens[i] as string, taken) ??
      (queens[this.#rng.int(queens.length)] as string)
    );
  }

  /**
   * A free name of `count` candidates: a few random tries, then the candidates in order from a
   * random start. Null when all are taken.
   */
  #free(count: number, nameAt: (i: number) => string, taken: NameRegistry): string | null {
    if (count === 0) return null;
    for (let t = 0; t < RANDOM_TRIES; t++) {
      const name = nameAt(this.#rng.int(count));
      if (!taken.hasName(name)) return name;
    }
    const start = this.#rng.int(count);
    for (let k = 0; k < count; k++) {
      const name = nameAt((start + k) % count);
      if (!taken.hasName(name)) return name;
    }
    return null;
  }
}
