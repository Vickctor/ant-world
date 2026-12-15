import type { StateHasher } from '../core/StateHasher';

/** What the chronicle keeps an eye on between its runs, as plain data (schema 19). */
export interface SavedWatch {
  /** The garden day being counted; null before the first run. */
  readonly day: number | null;
  /** The garden's time of the last run (for the rain's minutes); null before it. */
  readonly worldMs: number | null;
  /** The lacks whose start was told and whose end was not yet. */
  readonly hunger: boolean;
  readonly thirst: boolean;
  /** The highest mark of workers told so far (0: none). */
  readonly peak: number;
  /** The day's counts so far. */
  readonly hatched: number;
  readonly departed: number;
  readonly foods: number;
  readonly rainMs: number;
  /**
   * The queen (M2-07d, schema 20): the lowest laying mark of her age told (percent, 100: none)
   * and whether her weakening was told; null before the first run that saw her.
   */
  readonly queenMark: number | null;
  readonly queenWeak: boolean;
}

export const NO_WATCH: SavedWatch = {
  day: null,
  worldMs: null,
  hunger: false,
  thirst: false,
  peak: 0,
  hatched: 0,
  departed: 0,
  foods: 0,
  rainMs: 0,
  queenMark: null,
  queenWeak: false,
};

/** The chronicle's running counts (M2-07c, ADR-0043); its rules change them. */
export class ChronicleWatch {
  day: number | null;
  worldMs: number | null;
  hunger: boolean;
  thirst: boolean;
  peak: number;
  hatched: number;
  departed: number;
  foods: number;
  rainMs: number;
  queenMark: number | null;
  queenWeak: boolean;

  constructor(saved: SavedWatch = NO_WATCH) {
    this.day = saved.day;
    this.worldMs = saved.worldMs;
    this.hunger = saved.hunger;
    this.thirst = saved.thirst;
    this.peak = saved.peak;
    this.hatched = saved.hatched;
    this.departed = saved.departed;
    this.foods = saved.foods;
    this.rainMs = saved.rainMs;
    this.queenMark = saved.queenMark;
    this.queenWeak = saved.queenWeak;
  }

  /** A new day: its counts start from nothing. */
  resetDay(day: number): void {
    this.day = day;
    this.hatched = 0;
    this.departed = 0;
    this.foods = 0;
    this.rainMs = 0;
  }

  data(): SavedWatch {
    return {
      day: this.day,
      worldMs: this.worldMs,
      hunger: this.hunger,
      thirst: this.thirst,
      peak: this.peak,
      hatched: this.hatched,
      departed: this.departed,
      foods: this.foods,
      rainMs: this.rainMs,
      queenMark: this.queenMark,
      queenWeak: this.queenWeak,
    };
  }

  /**
   * The garden day, the garden's time of the last run and the rain's minutes are left out: they
   * follow the player's calendar and the wall clock at the moment the system ran, which a
   * resumed game may meet a frame apart, and the night's game a day apart from the morning's.
   */
  hashInto(hasher: StateHasher): void {
    hasher
      .bool(this.hunger)
      .bool(this.thirst)
      .uint32(this.peak)
      .uint32(this.hatched)
      .uint32(this.departed)
      .uint32(this.foods)
      .float64(this.queenMark ?? -1)
      .bool(this.queenWeak);
  }
}
