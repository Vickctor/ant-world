import type { Hashable, StateHasher } from '../core/StateHasher';

export const LIFE_DEEDS = ['loads', 'milkings', 'feedings', 'cleanings', 'pellets', 'led'] as const;
/**
 * What an ant's life story counts (M2-03, ADR-0034): loads of food carried home, trips to the
 * aphids that brought honeydew, young fed, loads carried out of the nest, and pellets of soil
 * dug and carried out to the mound (M3-03, ADR-0076); and the tasks a squad saw through with it
 * at its head (M10-04).
 */
export type LifeDeed = (typeof LIFE_DEEDS)[number];

/** An ant's life story as the save holds it (schema 14). */
export interface SavedLife {
  readonly loads: number;
  readonly milkings: number;
  readonly feedings: number;
  readonly cleanings: number;
  /** Pellets of soil carried out (schema 41, M3-03). */
  readonly pellets: number;
  /** Tasks seen through as a squad's leader (schema 64, M10-04). */
  readonly led: number;
  /** Biological time spent outside the nest (ms). */
  readonly outsideMs: number;
  /** Biological time the cold spared it from ageing (ms, schema 45, M4-02). */
  readonly chillMs: number;
  /** Biological time of its first trip outside, first load and first milking; null: not yet. */
  readonly firstOutAt: number | null;
  readonly firstLoadAt: number | null;
  readonly firstMilkingAt: number | null;
}

export const NEW_LIFE: SavedLife = {
  loads: 0,
  milkings: 0,
  feedings: 0,
  cleanings: 0,
  pellets: 0,
  led: 0,
  outsideMs: 0,
  chillMs: 0,
  firstOutAt: null,
  firstLoadAt: null,
  firstMilkingAt: null,
};

/** "Not yet", as a number the arrays and the hash can hold. */
const NEVER = Number.NEGATIVE_INFINITY;

/**
 * What an ant has done so far (M2-03, ADR-0034): its card shows it, and the time it spent
 * outside wears it (ADR-0035). The work writes it as it happens; plain numbers, nothing
 * allocated.
 */
export class AntLife implements Hashable {
  loads: number;
  milkings: number;
  feedings: number;
  cleanings: number;
  pellets: number;
  led: number;
  /** Biological time spent outside the nest (ms). */
  outsideMs: number;
  /** Biological time the cold spared it from ageing (ms, M4-02): `Aging` adds it. */
  chillMs: number;
  #firstOutAt: number;
  #firstLoadAt: number;
  #firstMilkingAt: number;

  constructor(saved: SavedLife = NEW_LIFE) {
    for (const deed of LIFE_DEEDS) {
      if (!Number.isInteger(saved[deed]) || saved[deed] < 0) {
        throw new RangeError(`Bad ${deed}: ${saved[deed]}`);
      }
    }
    if (!(saved.outsideMs >= 0)) throw new RangeError(`Bad time outside: ${saved.outsideMs}`);
    if (!(saved.chillMs >= 0)) throw new RangeError(`Bad time in the cold: ${saved.chillMs}`);
    this.loads = saved.loads;
    this.milkings = saved.milkings;
    this.feedings = saved.feedings;
    this.cleanings = saved.cleanings;
    this.pellets = saved.pellets;
    this.led = saved.led;
    this.outsideMs = saved.outsideMs;
    this.chillMs = saved.chillMs;
    this.#firstOutAt = saved.firstOutAt ?? NEVER;
    this.#firstLoadAt = saved.firstLoadAt ?? NEVER;
    this.#firstMilkingAt = saved.firstMilkingAt ?? NEVER;
  }

  get firstOutAt(): number | null {
    return this.#firstOutAt === NEVER ? null : this.#firstOutAt;
  }

  get firstLoadAt(): number | null {
    return this.#firstLoadAt === NEVER ? null : this.#firstLoadAt;
  }

  get firstMilkingAt(): number | null {
    return this.#firstMilkingAt === NEVER ? null : this.#firstMilkingAt;
  }

  /** It was outside for `dtBio` (biological ms), now `now`. */
  outside(dtBio: number, now: number): void {
    this.outsideMs += dtBio;
    if (this.#firstOutAt === NEVER) this.#firstOutAt = now;
  }

  /** It did `deed` `times` more (once, live), now `now` (biological ms). */
  did(deed: LifeDeed, now: number, times = 1): void {
    if (!Number.isInteger(times) || times < 1) throw new RangeError(`Bad count ${times}`);
    this[deed] += times;
    if (deed === 'loads' && this.#firstLoadAt === NEVER) this.#firstLoadAt = now;
    if (deed === 'milkings' && this.#firstMilkingAt === NEVER) this.#firstMilkingAt = now;
  }

  data(): SavedLife {
    return {
      loads: this.loads,
      milkings: this.milkings,
      feedings: this.feedings,
      cleanings: this.cleanings,
      pellets: this.pellets,
      led: this.led,
      outsideMs: this.outsideMs,
      chillMs: this.chillMs,
      firstOutAt: this.firstOutAt,
      firstLoadAt: this.firstLoadAt,
      firstMilkingAt: this.firstMilkingAt,
    };
  }

  hashInto(hasher: StateHasher): void {
    hasher
      .uint32(this.loads)
      .uint32(this.milkings)
      .uint32(this.feedings)
      .uint32(this.cleanings)
      .uint32(this.pellets)
      .float64(this.outsideMs)
      .float64(this.chillMs)
      .float64(this.#firstOutAt)
      .float64(this.#firstLoadAt)
      .float64(this.#firstMilkingAt);
    // Only once it has led, so older lives hash as before.
    if (this.led > 0) hasher.uint32(this.led);
  }
}
