import type { Hashable, StateHasher } from '../core/StateHasher';

export const BROOD_STAGES = ['egg', 'larva', 'pupa'] as const;
/** A young ant's stage on its way to a worker (docs/PLAN.md "Életciklus"). */
export type BroodStage = (typeof BROOD_STAGES)[number];

export const STAGE_EGG = 0;
export const STAGE_LARVA = 1;
export const STAGE_PUPA = 2;

/** One cohort as plain data: what the save holds (schema 11). */
export interface BroodCohortData {
  readonly stage: BroodStage;
  /** Young ants in it; a whole number. */
  readonly count: number;
  /** How far through its stage, 0 … 1. */
  readonly progress: number;
  /** Biological time its first egg was laid (ms). */
  readonly laidAt: number;
}

/** The brood as plain data (schema 11). */
export interface SavedBrood {
  readonly cohorts: readonly BroodCohortData[];
  /** Eggs owed: the fraction of an egg the queen is part way through (0 … 1). */
  readonly layCredit: number;
}

/**
 * The colony's young (M2-01, ADR-0031) in cohorts, not one by one (docs/ARCHITECTURE.md
 * "Kolónia"): the eggs the queen lays within one batch window share a cohort, and the cohort
 * goes through the stages together. Structure of arrays with a fixed capacity, oldest first,
 * so the tick allocates nothing.
 */
export class Brood implements Hashable {
  readonly capacity: number;
  readonly #stage: Uint8Array;
  readonly #count: Float64Array;
  readonly #progress: Float64Array;
  readonly #laidAt: Float64Array;
  #size = 0;
  #layCredit = 0;
  #version = 0;
  #layings = 0;

  constructor(saved: SavedBrood | null = null, capacity = DEFAULT_COHORTS) {
    const cohorts = saved?.cohorts ?? [];
    this.capacity = Math.max(capacity, cohorts.length);
    this.#stage = new Uint8Array(this.capacity);
    this.#count = new Float64Array(this.capacity);
    this.#progress = new Float64Array(this.capacity);
    this.#laidAt = new Float64Array(this.capacity);
    for (const cohort of cohorts) {
      const stage = BROOD_STAGES.indexOf(cohort.stage);
      if (stage < 0) throw new RangeError(`Bad brood stage ${cohort.stage}`);
      if (!Number.isInteger(cohort.count) || cohort.count < 1) {
        throw new RangeError(`Bad brood count ${cohort.count}`);
      }
      if (!(cohort.progress >= 0 && cohort.progress <= 1)) {
        throw new RangeError(`Bad brood progress ${cohort.progress}`);
      }
      if (!Number.isFinite(cohort.laidAt)) throw new RangeError(`Bad laying time ${cohort.laidAt}`);
      this.#push(stage, cohort.count, cohort.progress, cohort.laidAt);
    }
    const credit = saved?.layCredit ?? 0;
    if (!(credit >= 0 && credit < 1)) throw new RangeError(`Bad laying credit ${credit}`);
    this.#layCredit = credit;
  }

  /** Cohorts now, oldest first. */
  get size(): number {
    return this.#size;
  }

  /** Grows whenever a cohort is added, changes stage, grows or goes (the view rebuilds). */
  get version(): number {
    return this.#version;
  }

  get layCredit(): number {
    return this.#layCredit;
  }

  /**
   * How often eggs were laid since the brood was made (not saved): the view shows the queen
   * laying when it grows.
   */
  get layings(): number {
    return this.#layings;
  }

  set layCredit(credit: number) {
    if (!(credit >= 0 && credit < 1)) throw new RangeError(`Bad laying credit ${credit}`);
    this.#layCredit = credit;
  }

  /** STAGE_EGG, STAGE_LARVA or STAGE_PUPA of cohort `k`. */
  stageAt(k: number): number {
    return this.#stage[k] ?? STAGE_EGG;
  }

  countAt(k: number): number {
    return this.#count[k] ?? 0;
  }

  progressAt(k: number): number {
    return this.#progress[k] ?? 0;
  }

  laidAtOf(k: number): number {
    return this.#laidAt[k] ?? 0;
  }

  /** Young ants at a stage (STAGE_*). */
  count(stage: number): number {
    let n = 0;
    for (let k = 0; k < this.#size; k++) {
      if (this.#stage[k] === stage) n += this.#count[k] ?? 0;
    }
    return n;
  }

  /** Every young ant, eggs to pupae. */
  get total(): number {
    let n = 0;
    for (let k = 0; k < this.#size; k++) n += this.#count[k] ?? 0;
    return n;
  }

  /**
   * Lays `eggs` at biological time `now`: into the newest egg cohort if it was begun less than
   * `batchMs` ago, else into a new one. False when there is no room for another cohort.
   */
  lay(eggs: number, now: number, batchMs: number): boolean {
    if (!Number.isInteger(eggs) || eggs < 0) throw new RangeError(`Bad egg count ${eggs}`);
    if (eggs === 0) return true;
    this.#layings++;
    const last = this.#size - 1;
    if (last >= 0 && this.#stage[last] === STAGE_EGG && now - (this.#laidAt[last] ?? 0) < batchMs) {
      this.#count[last] = (this.#count[last] ?? 0) + eggs;
      this.#version++;
      return true;
    }
    if (this.#size >= this.capacity) return false;
    this.#push(STAGE_EGG, eggs, 0, now);
    return true;
  }

  /**
   * Adds a cohort of `count` young at the start of `stage` (the debug panel's brood, M2-01).
   * False when there is no room for another cohort.
   */
  add(stage: number, count: number, now: number): boolean {
    if (!(stage >= STAGE_EGG && stage <= STAGE_PUPA) || !Number.isInteger(stage)) {
      throw new RangeError(`Bad brood stage ${stage}`);
    }
    if (!Number.isInteger(count) || count < 1) throw new RangeError(`Bad brood count ${count}`);
    if (this.#size >= this.capacity) return false;
    this.#push(stage, count, 0, now);
    return true;
  }

  /** Sets cohort `k`'s progress through its stage (0 … 1). */
  setProgress(k: number, progress: number): void {
    this.#progress[k] = Math.max(0, Math.min(1, progress));
  }

  /** Moves cohort `k` into the next stage, `progress` of the way through it. */
  promote(k: number, progress: number): void {
    const stage = this.#stage[k] ?? STAGE_EGG;
    if (stage >= STAGE_PUPA) throw new RangeError('A pupa ecloses; it has no next stage');
    this.#stage[k] = stage + 1;
    this.setProgress(k, progress);
    this.#version++;
  }

  /** Takes `n` young ants out of cohort `k` (they hatched); the cohort goes when empty. */
  take(k: number, n: number): void {
    const left = (this.#count[k] ?? 0) - n;
    if (!Number.isInteger(n) || n < 0 || left < 0) throw new RangeError(`Bad take ${n}`);
    this.#version++;
    if (left > 0) {
      this.#count[k] = left;
      return;
    }
    this.#stage.copyWithin(k, k + 1, this.#size);
    this.#count.copyWithin(k, k + 1, this.#size);
    this.#progress.copyWithin(k, k + 1, this.#size);
    this.#laidAt.copyWithin(k, k + 1, this.#size);
    this.#size--;
  }

  /** Plain data for the save. */
  data(): SavedBrood {
    const cohorts: BroodCohortData[] = [];
    for (let k = 0; k < this.#size; k++) {
      cohorts.push({
        stage: BROOD_STAGES[this.#stage[k] ?? 0] ?? 'egg',
        count: this.#count[k] ?? 0,
        progress: this.#progress[k] ?? 0,
        laidAt: this.#laidAt[k] ?? 0,
      });
    }
    return { cohorts, layCredit: this.#layCredit };
  }

  hashInto(hasher: StateHasher): void {
    hasher.uint32(this.#size).float64(this.#layCredit);
    for (let k = 0; k < this.#size; k++) {
      hasher
        .uint32(this.#stage[k] ?? 0)
        .float64(this.#count[k] ?? 0)
        .float64(this.#progress[k] ?? 0)
        .float64(this.#laidAt[k] ?? 0);
    }
  }

  #push(stage: number, count: number, progress: number, laidAt: number): void {
    const k = this.#size;
    this.#stage[k] = stage;
    this.#count[k] = count;
    this.#progress[k] = progress;
    this.#laidAt[k] = laidAt;
    this.#size++;
    this.#version++;
  }
}

/**
 * Cohorts the brood has room for: with one egg cohort a biological day and about 50 days from
 * egg to worker, about 50 live at once; twice that is room enough.
 */
const DEFAULT_COHORTS = 128;
