import { FNV_START, fnvWord, hashString, mix32 } from '../core/hash';
import { SeededRng } from '../core/SeededRng';
import type { Prey } from '../prey/Prey';
import type { PreyKind } from '../prey/PreyBalance';

const SALT = hashString('hunt-rare');

/**
 * Whether a killed insect leaves a shining piece of chitin (M5-05b, ADR-0107): the rare prey
 * always, a ground beetle and the spider at a chance. Drawn from the insect's own stream, so a
 * saved fight ends as the unbroken one.
 */
export class RareDrop {
  readonly #seed: number;
  readonly #chances: Readonly<Record<PreyKind, number>>;

  constructor(seed: number, chances: Readonly<Record<PreyKind, number>>) {
    this.#seed = seed >>> 0;
    this.#chances = chances;
  }

  leaves(prey: Pick<Prey, 'id' | 'kind'>): boolean {
    const seed = fnvWord(fnvWord(FNV_START ^ SALT, this.#seed), prey.id);
    return new SeededRng(mix32(seed)).float() < this.#chances[prey.kind];
  }
}
