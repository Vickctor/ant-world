import { FNV_START, fnvWord, mix32 } from './hash';

/** A model part that contributes its state to the simulation's state hash. */
export interface Hashable {
  hashInto(hasher: StateHasher): void;
}

/**
 * Builds a 32-bit fingerprint of the simulation state. Two runs with the same seed and
 * commands must produce the same sequence of hashes; the determinism tests rely on it.
 *
 * Numbers are hashed by their exact IEEE-754 bits (little-endian), so even a last-bit
 * floating point difference changes the hash.
 */
export class StateHasher {
  #hash = FNV_START;
  readonly #view = new DataView(new ArrayBuffer(8));

  /** Hashes a 32-bit unsigned integer (other numbers are truncated to 32 bits). */
  uint32(value: number): this {
    this.#hash = fnvWord(this.#hash, value >>> 0);
    return this;
  }

  /** Hashes any number by its 64-bit floating point representation. */
  float64(value: number): this {
    this.#view.setFloat64(0, value, true);
    this.#hash = fnvWord(this.#hash, this.#view.getUint32(0, true));
    this.#hash = fnvWord(this.#hash, this.#view.getUint32(4, true));
    return this;
  }

  bool(value: boolean): this {
    return this.uint32(value ? 1 : 0);
  }

  /** Hashes a string, length-prefixed so that concatenations cannot collide. */
  string(value: string): this {
    this.uint32(value.length);
    for (let i = 0; i < value.length; i++) {
      this.#hash = fnvWord(this.#hash, value.charCodeAt(i));
    }
    return this;
  }

  add(part: Hashable): this {
    part.hashInto(this);
    return this;
  }

  digest(): number {
    return mix32(this.#hash);
  }
}
