import type { StateHasher } from '../core/StateHasher';

/** The 20 m forest's regions as the sight keeps them (content/blueprints/bigForest.ts). */
export interface ForestRegionsShape {
  readonly sizeMm: number;
  readonly innerMm: number;
  readonly regionMm: number;
}

/** How much the player sees of a region (ADR-0090): never walked, a while ago, or now. */
export const DETAIL_UNSEEN = 0;
export const DETAIL_PAST = 1;
export const DETAIL_NOW = 2;
export type DetailLevel = typeof DETAIL_UNSEEN | typeof DETAIL_PAST | typeof DETAIL_NOW;

const HEX = 16;
const BYTE_BITS = 8;

/**
 * Which of the 20 m forest's regions beyond the fine 2 m one an ant has been to (M7-02c2,
 * ADR-0096): one bit each, saved packed as hex. The fine forest's regions always count as
 * known: the colony lives there.
 */
export class ForestRegions {
  readonly side: number;
  readonly regionMm: number;
  readonly #half: number;
  readonly #innerHalf: number;
  readonly #bits: Uint8Array;
  /**
   * When an ant was in each region last (garden ms). No rule reads it, only the view, so it is
   * neither saved nor hashed: after a load the regions with ants in them come clear at once.
   */
  readonly #walkedAt: Float64Array;
  #count = 0;
  #version = 0;

  constructor(shape: ForestRegionsShape, packed = '') {
    this.regionMm = shape.regionMm;
    this.side = Math.round(shape.sizeMm / shape.regionMm);
    this.#half = shape.sizeMm / 2;
    this.#innerHalf = shape.innerMm / 2;
    this.#bits = new Uint8Array(Math.ceil((this.side * this.side) / BYTE_BITS));
    this.#walkedAt = new Float64Array(this.side * this.side).fill(Number.NEGATIVE_INFINITY);
    this.#unpack(packed);
  }

  /** Explored regions beyond the fine forest. */
  get count(): number {
    return this.#count;
  }

  /** Grows whenever a region is explored; not game state. */
  get version(): number {
    return this.#version;
  }

  /** The region under (x, z), or −1 off the forest. */
  regionAt(x: number, z: number): number {
    const col = Math.floor((x + this.#half) / this.regionMm);
    const row = Math.floor((z + this.#half) / this.regionMm);
    if (col < 0 || row < 0 || col >= this.side || row >= this.side) return -1;
    return col + row * this.side;
  }

  /** The middle of region `k` (mm), x then z, into `out`. */
  middle(k: number, out: Float64Array): void {
    out[0] = ((k % this.side) + 0.5) * this.regionMm - this.#half;
    out[1] = (Math.floor(k / this.side) + 0.5) * this.regionMm - this.#half;
  }

  /** Whether region `k` lies in the fine forest. */
  isInner(k: number): boolean {
    const x = ((k % this.side) + 0.5) * this.regionMm - this.#half;
    const z = (Math.floor(k / this.side) + 0.5) * this.regionMm - this.#half;
    return Math.abs(x) < this.#innerHalf && Math.abs(z) < this.#innerHalf;
  }

  /** Whether an ant has been to region `k` (the fine forest's always). */
  explored(k: number): boolean {
    if (k < 0) return false;
    return this.isInner(k) || ((this.#bits[k >> 3] ?? 0) & (1 << (k & 7))) !== 0;
  }

  /** An ant is at (x, z) at garden time `now`. */
  walk(x: number, z: number, now: number): void {
    const k = this.regionAt(x, z);
    if (k < 0) return;
    this.explore(k);
    this.#walkedAt[k] = now;
  }

  /** How much of region `k` the player sees (M7-02c3): now, for `clearMs` after the last ant. */
  detail(k: number, now: number, clearMs: number): DetailLevel {
    if (!this.explored(k)) return DETAIL_UNSEEN;
    const lately = now - (this.#walkedAt[k] ?? Number.NEGATIVE_INFINITY) <= clearMs;
    return lately || this.isInner(k) ? DETAIL_NOW : DETAIL_PAST;
  }

  explore(k: number): void {
    if (k < 0 || this.explored(k)) return;
    const byte = k >> 3;
    this.#bits[byte] = (this.#bits[byte] ?? 0) | (1 << (k & 7));
    this.#count++;
    this.#version++;
  }

  /** The bits as hex, two digits a byte; "" while none is explored. */
  pack(): string {
    if (this.#count === 0) return '';
    let out = '';
    for (const byte of this.#bits) out += byte.toString(HEX).padStart(2, '0');
    return out;
  }

  hashInto(hasher: StateHasher): void {
    hasher.uint32(this.#count);
    for (let k = 0; k < this.#bits.length; k += 4) {
      const word =
        (this.#bits[k] ?? 0) |
        ((this.#bits[k + 1] ?? 0) << 8) |
        ((this.#bits[k + 2] ?? 0) << 16) |
        ((this.#bits[k + 3] ?? 0) << 24);
      hasher.uint32(word >>> 0);
    }
  }

  /** A save of another forest size is explored anew. */
  #unpack(packed: string): void {
    if (packed.length !== this.#bits.length * 2) return;
    for (let k = 0; k < this.#bits.length; k++) {
      const byte = Number.parseInt(packed.slice(k * 2, k * 2 + 2), HEX);
      this.#bits[k] = Number.isFinite(byte) ? byte : 0;
    }
    for (let k = 0; k < this.side * this.side; k++) {
      if (!this.isInner(k) && ((this.#bits[k >> 3] ?? 0) & (1 << (k & 7))) !== 0) this.#count++;
    }
  }
}
