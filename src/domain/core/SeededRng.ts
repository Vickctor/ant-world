import { hashString, mix32 } from './hash';
import type { Rng, RngState } from './Rng';

const TWO_POW_32 = 0x1_0000_0000;
const GOLDEN_GAMMA = 0x9e3779b9;

function rotl(value: number, bits: number): number {
  return (value << bits) | (value >>> (32 - bits));
}

function isUint32(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) < TWO_POW_32;
}

/**
 * xoshiro128** generator (Blackman & Vigna), seeded through a SplitMix-style expansion.
 * Fast, 32-bit only (no BigInt), with a 128-bit state that serializes as four integers.
 *
 * The algorithm is part of the save format: changing it changes every seeded game.
 */
export class SeededRng implements Rng {
  #seed = 0;
  #s0 = 0;
  #s1 = 0;
  #s2 = 0;
  #s3 = 0;

  constructor(seed: number) {
    if (!Number.isInteger(seed)) {
      throw new RangeError(`Seed must be an integer, got ${seed}`);
    }
    this.#seed = seed >>> 0;
    let x = this.#seed;
    x = (x + GOLDEN_GAMMA) | 0;
    this.#s0 = mix32(x);
    x = (x + GOLDEN_GAMMA) | 0;
    this.#s1 = mix32(x);
    x = (x + GOLDEN_GAMMA) | 0;
    this.#s2 = mix32(x);
    x = (x + GOLDEN_GAMMA) | 0;
    this.#s3 = mix32(x);
    if ((this.#s0 | this.#s1 | this.#s2 | this.#s3) === 0) {
      this.#s0 = 1;
    }
  }

  /** Next raw 32-bit output. */
  nextUint32(): number {
    const s0 = this.#s0;
    const s1 = this.#s1;
    const result = Math.imul(rotl(Math.imul(s1, 5), 7), 9) >>> 0;
    const t = s1 << 9;
    const s2 = this.#s2 ^ s0;
    const s3 = this.#s3 ^ s1;
    this.#s1 = s1 ^ s2;
    this.#s0 = s0 ^ s3;
    this.#s2 = s2 ^ t;
    this.#s3 = rotl(s3, 11);
    return result;
  }

  float(): number {
    return this.nextUint32() / TWO_POW_32;
  }

  int(maxExclusive: number): number {
    if (!Number.isInteger(maxExclusive) || maxExclusive < 1 || maxExclusive > TWO_POW_32) {
      throw new RangeError(`maxExclusive must be an integer in [1, 2^32], got ${maxExclusive}`);
    }
    // Multiply-and-floor: the bias is below maxExclusive / 2^32, negligible for game use.
    return Math.floor(this.float() * maxExclusive);
  }

  chance(p: number): boolean {
    return this.float() < p;
  }

  fork(label: string): Rng {
    return new SeededRng(mix32(mix32(this.#seed) ^ hashString(label)));
  }

  state(): RngState {
    return {
      seed: this.#seed,
      words: [this.#s0 >>> 0, this.#s1 >>> 0, this.#s2 >>> 0, this.#s3 >>> 0],
    };
  }

  restore(state: RngState): void {
    const { seed, words } = state;
    if (!isUint32(seed) || words.length !== 4 || !words.every(isUint32)) {
      throw new RangeError('Invalid RNG state: seed and words must be 32-bit unsigned integers');
    }
    const [s0, s1, s2, s3] = words;
    if ((s0 | s1 | s2 | s3) === 0) {
      throw new RangeError('Invalid RNG state: the generator state must not be all zero');
    }
    this.#seed = seed;
    this.#s0 = s0 | 0;
    this.#s1 = s1 | 0;
    this.#s2 = s2 | 0;
    this.#s3 = s3 | 0;
  }
}
