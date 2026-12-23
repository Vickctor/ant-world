import type { Hashable, StateHasher } from '../core/StateHasher';
import { type SavedStorm, Storm } from './Storm';

export const WEATHER_KINDS = ['clear', 'overcast', 'rain', 'drought', 'heat', 'snow'] as const;
/**
 * The garden's weather (docs/PLAN.md "Időjárás"). Frost and snow join with the seasons (M4).
 * A dry spell (`drought`) is sunny with dry air; `heat` is a hot day.
 */
export type WeatherKind = (typeof WEATHER_KINDS)[number];

export function isWeatherKind(value: unknown): value is WeatherKind {
  return typeof value === 'string' && (WEATHER_KINDS as readonly string[]).includes(value);
}

/** The weather as plain data, for the save (schema 8). */
export interface SavedWeather {
  /** The garden hour it is in (slot index), null before the first step. */
  readonly slot: number | null;
  readonly kind: WeatherKind;
  /** Garden time (ms) the weather turned to `kind`. */
  readonly since: number;
  /** The weather of the latest hours, oldest first, ending with `slot`'s. */
  readonly history: readonly WeatherKind[];
  /** The weather the debug panel holds, if any. */
  readonly forced: WeatherKind | null;
  /** The latest cloudburst, coming, here or past (schema 57, M5-03a); null: none yet. */
  readonly storm: SavedStorm | null;
}

const NO_KIND = 255;

/**
 * The weather now and in the latest hours (M1-09, ADR-0027). Each hour of the garden's time
 * is a slot with one kind of weather; the chain draws it when the hour begins. The history
 * lets the food and the moisture look up the weather of a time they work through later.
 */
export class Weather implements Hashable {
  readonly #history: Uint8Array;
  /**
   * The hours of each kind entered since the model was made (M2-06): a catch-up's summary
   * takes the difference. Not saved, nor part of the state's hash.
   */
  readonly #hoursSeen = new Float64Array(WEATHER_KINDS.length);
  #slot: number | null;
  #kind: WeatherKind;
  #since: number;
  #forced: WeatherKind | null;
  /** The latest cloudburst (M5-03a): its hours are rain, whatever the chain would draw. */
  storm: Storm | null;

  constructor(saved: SavedWeather | null, historySlots: number) {
    if (!Number.isInteger(historySlots) || historySlots < 1) {
      throw new RangeError(`Bad weather history length: ${historySlots}`);
    }
    this.#history = new Uint8Array(historySlots).fill(NO_KIND);
    this.#slot = saved?.slot ?? null;
    this.#kind = saved?.kind ?? 'clear';
    this.#since = saved?.since ?? 0;
    this.#forced = saved?.forced ?? null;
    this.storm = saved?.storm ? new Storm(saved.storm) : null;
    const slot = this.#slot;
    if (saved && slot !== null) {
      const kept = saved.history.slice(-historySlots);
      for (let k = 0; k < kept.length; k++) {
        const kind = kept[k];
        if (kind) this.#history[this.#ring(slot - (kept.length - 1 - k))] = kindIndex(kind);
      }
    }
  }

  get slot(): number | null {
    return this.#slot;
  }

  get kind(): WeatherKind {
    return this.#kind;
  }

  get since(): number {
    return this.#since;
  }

  get forced(): WeatherKind | null {
    return this.#forced;
  }

  /** A cloudburst with deep water is on its way, or pours now (M5-03a). */
  get burstAhead(): boolean {
    return this.storm !== null && !this.storm.over && !this.storm.mild;
  }

  /** Hours of `kind` entered since the model was made (not saved). */
  hoursSeen(kind: WeatherKind): number {
    return this.#hoursSeen[kindIndex(kind)] ?? 0;
  }

  get historySlots(): number {
    return this.#history.length;
  }

  /** The weather of hour slot `slot`, or null when it is not remembered. */
  kindIn(slot: number): WeatherKind | null {
    const current = this.#slot;
    if (current === null || slot > current || slot <= current - this.#history.length) return null;
    const index = this.#history[this.#ring(slot)] ?? NO_KIND;
    return WEATHER_KINDS[index] ?? null;
  }

  /**
   * The first slot from `from` to `to` (both included) with weather `kind`, or -1. Slots not
   * remembered do not count.
   */
  firstSlotOf(kind: WeatherKind, from: number, to: number): number {
    const current = this.#slot;
    if (current === null) return -1;
    const last = Math.min(to, current);
    const index = kindIndex(kind);
    for (let slot = Math.max(from, current - this.#history.length + 1); slot <= last; slot++) {
      if (this.#history[this.#ring(slot)] === index) return slot;
    }
    return -1;
  }

  /** The latest slot from `to` back to `from` with weather `kind`, or -1. */
  lastSlotOf(kind: WeatherKind, from: number, to: number): number {
    const current = this.#slot;
    if (current === null) return -1;
    const first = Math.max(from, current - this.#history.length + 1);
    const index = kindIndex(kind);
    for (let slot = Math.min(to, current); slot >= first; slot--) {
      if (this.#history[this.#ring(slot)] === index) return slot;
    }
    return -1;
  }

  /**
   * Hour `slot` begins (at garden time `at`) with weather `kind`, or with the forced one.
   * Returns whether the weather changed.
   */
  enter(slot: number, kind: WeatherKind, at: number): boolean {
    const current = this.#slot;
    if (current !== null && slot <= current) {
      throw new RangeError(`Weather slot ${slot} is not after ${current}`);
    }
    // Hours skipped after a long absence break the history: it starts afresh.
    if (current !== null && slot > current + 1) this.#history.fill(NO_KIND);
    const next = this.#forced ?? kind;
    this.#slot = slot;
    this.#history[this.#ring(slot)] = kindIndex(next);
    this.#hoursSeen[kindIndex(next)] = (this.#hoursSeen[kindIndex(next)] ?? 0) + 1;
    if (current !== null && next === this.#kind) return false;
    this.#kind = next;
    this.#since = at;
    return true;
  }

  /**
   * The debug panel holds the weather at `kind` from garden time `at` on, the whole current
   * hour included; null lets the chain go on from what the weather is then. Returns whether
   * the weather changed.
   */
  force(kind: WeatherKind | null, at: number): boolean {
    this.#forced = kind;
    if (kind === null || kind === this.#kind) return false;
    this.#kind = kind;
    this.#since = at;
    if (this.#slot !== null) this.#history[this.#ring(this.#slot)] = kindIndex(kind);
    return true;
  }

  save(): SavedWeather {
    const storm = this.storm?.data() ?? null;
    const history: WeatherKind[] = [];
    const slot = this.#slot;
    if (slot !== null) {
      for (let s = slot - this.#history.length + 1; s <= slot; s++) {
        const kind = s >= 0 ? this.kindIn(s) : null;
        if (kind) history.push(kind);
        else history.length = 0;
      }
    }
    return { slot, kind: this.#kind, since: this.#since, history, forced: this.#forced, storm };
  }

  hashInto(hasher: StateHasher): void {
    hasher
      .float64(this.#slot ?? -1)
      .string(this.#kind)
      .float64(this.#since)
      .string(this.#forced ?? '');
    // A garden that has seen no cloudburst hashes as before them (M5-03a).
    if (this.storm) hasher.add(this.storm);
    const slot = this.#slot;
    if (slot === null) return;
    for (let s = slot - this.#history.length + 1; s <= slot; s++) {
      hasher.uint32(s >= 0 ? (this.#history[this.#ring(s)] ?? NO_KIND) : NO_KIND);
    }
  }

  #ring(slot: number): number {
    const n = this.#history.length;
    return ((slot % n) + n) % n;
  }
}

function kindIndex(kind: WeatherKind): number {
  return WEATHER_KINDS.indexOf(kind);
}
