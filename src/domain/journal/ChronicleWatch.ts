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
      .uint32(this.foods);
  }
}
