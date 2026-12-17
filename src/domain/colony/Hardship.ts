import type { Hashable, StateHasher } from '../core/StateHasher';

export const LACKS = ['hunger', 'thirst', 'protein'] as const;
/**
 * What the colony can go without for a while (M2-03, ADR-0035): energy (the sugar store),
 * water, and protein. Hunger and thirst kill in the end; the lack of protein only starves the
 * young and the queen's laying.
 */
export type Lack = (typeof LACKS)[number];
export const LACK_HUNGER = 0;
export const LACK_THIRST = 1;
export const LACK_PROTEIN = 2;

/** The colony's hardship as the save holds it (schema 14). */
export interface SavedHardship {
  /** Biological days of each lack behind it; a day without it heals some. */
  readonly hungerDays: number;
  readonly thirstDays: number;
  readonly proteinDays: number;
  /** The fractions of a death, and of a young one eaten, carried over to the next step. */
  readonly hungerDeaths: number;
  readonly thirstDeaths: number;
  readonly broodMeals: number;
  /** The fraction of a young one drowned in a waterlogged chamber (schema 39, MS-07). */
  readonly drowned: number;
  /** The fraction of an egg or pupa dead of the cold (schema 45, M4-02). */
  readonly chilled: number;
}

export const NO_HARDSHIP: SavedHardship = {
  hungerDays: 0,
  thirstDays: 0,
  proteinDays: 0,
  hungerDeaths: 0,
  thirstDeaths: 0,
  broodMeals: 0,
  drowned: 0,
  chilled: 0,
};

/**
 * How long the colony has gone hungry and thirsty (M2-03, ADR-0035). The eating and drinking
 * rules note what they could not take (`short`, the unmet share of the last step's need by
 * lack, 0 … 1); `Privation` turns it into days of hardship, and those into slower ants, eaten
 * young, a weaker queen and deaths, as the difficulty allows.
 */
export class Hardship implements Hashable {
  /** Biological days of each lack, by `LACK_*`. */
  readonly days = new Float64Array(LACKS.length);
  /** The fraction of a death carried over, by `LACK_*` (protein kills nobody). */
  readonly deaths = new Float64Array(LACKS.length);
  /** The fraction of a young one eaten, carried over. */
  broodMeals: number;
  /** The fraction of a young one drowned, carried over (MS-07). */
  drowned: number;
  /** The fraction of an egg or pupa dead of the cold, carried over (M4-02). */
  chilled: number;
  /** The last step's unmet share of each need (not saved: the rules set it anew every run). */
  readonly short = new Float64Array(LACKS.length);

  constructor(saved: SavedHardship = NO_HARDSHIP) {
    for (const [name, value] of Object.entries(saved)) {
      if (!(value >= 0)) throw new RangeError(`Bad hardship ${name}: ${value}`);
    }
    this.days[LACK_HUNGER] = saved.hungerDays;
    this.days[LACK_THIRST] = saved.thirstDays;
    this.days[LACK_PROTEIN] = saved.proteinDays;
    this.deaths[LACK_HUNGER] = saved.hungerDeaths;
    this.deaths[LACK_THIRST] = saved.thirstDeaths;
    this.broodMeals = saved.broodMeals;
    this.drowned = saved.drowned;
    this.chilled = saved.chilled;
  }

  /** How far into its patience of `graceDays` the colony is with lack `kind`, 0 … 1. */
  level(kind: number, graceDays: number): number {
    return graceDays > 0 ? Math.min(1, (this.days[kind] ?? 0) / graceDays) : 0;
  }

  data(): SavedHardship {
    return {
      hungerDays: this.days[LACK_HUNGER] ?? 0,
      thirstDays: this.days[LACK_THIRST] ?? 0,
      proteinDays: this.days[LACK_PROTEIN] ?? 0,
      hungerDeaths: this.deaths[LACK_HUNGER] ?? 0,
      thirstDeaths: this.deaths[LACK_THIRST] ?? 0,
      broodMeals: this.broodMeals,
      drowned: this.drowned,
      chilled: this.chilled,
    };
  }

  hashInto(hasher: StateHasher): void {
    for (const value of this.days) hasher.float64(value);
    for (const value of this.deaths) hasher.float64(value);
    hasher.float64(this.broodMeals);
    // Only once some drowned: an older colony hashes as before (MS-07).
    if (this.drowned > 0) hasher.float64(this.drowned);
    // …and once some died of the cold (M4-02).
    if (this.chilled > 0) hasher.float64(this.chilled);
  }
}
