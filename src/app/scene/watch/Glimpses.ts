import type { SightingId } from '@domain/progress/Sighting';

const FLOATS = 3;
const MOST = 320;

/** What is there to be seen in the forest now (MV-06), each where it is; filled anew each time. */
export class Glimpses {
  readonly #ids: SightingId[] = [];
  readonly #places = new Float32Array(MOST * FLOATS);

  get count(): number {
    return this.#ids.length;
  }

  clear(): void {
    this.#ids.length = 0;
  }

  add(id: SightingId, x: number, y: number, z: number): void {
    const k = this.#ids.length;
    if (k >= MOST) return;
    this.#ids.push(id);
    this.#places[k * FLOATS] = x;
    this.#places[k * FLOATS + 1] = y;
    this.#places[k * FLOATS + 2] = z;
  }

  idAt(k: number): SightingId | undefined {
    return this.#ids[k];
  }

  /** The place of the one at `k`, into `out`. */
  placeAt<T extends { fromArray(from: ArrayLike<number>, at: number): unknown }>(
    k: number,
    out: T,
  ): T {
    out.fromArray(this.#places, k * FLOATS);
    return out;
  }
}
