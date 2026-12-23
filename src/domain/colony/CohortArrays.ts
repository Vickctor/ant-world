import type { BroodCohortData } from './broodData';

/** A cohort to add; its stage goes beside it, as STAGE_*. */
export type NewCohort = Omit<BroodCohortData, 'stage'>;

/**
 * The brood's cohorts as a structure of arrays with a fixed capacity (split out of `Brood`,
 * M8-01b), oldest first: adding and removing moves the ones behind along. It checks nothing.
 */
export class CohortArrays {
  readonly capacity: number;
  readonly stage: Uint8Array;
  readonly count: Float64Array;
  readonly progress: Float64Array;
  readonly laidAt: Float64Array;
  readonly zone: Uint8Array;
  /** 1 for a cohort growing into soldiers. */
  readonly soldier: Uint8Array;
  size = 0;

  constructor(capacity: number) {
    this.capacity = capacity;
    this.stage = new Uint8Array(capacity);
    this.count = new Float64Array(capacity);
    this.progress = new Float64Array(capacity);
    this.laidAt = new Float64Array(capacity);
    this.zone = new Uint8Array(capacity);
    this.soldier = new Uint8Array(capacity);
  }

  /** The cohort of `stage` and kind laid at `laidAt` in chamber `zone`, or −1. */
  find(stage: number, laidAt: number, zone: number, soldier: boolean): number {
    const kind = soldier ? 1 : 0;
    for (let k = 0; k < this.size; k++) {
      if (this.stage[k] !== stage || this.zone[k] !== zone) continue;
      if (this.laidAt[k] === laidAt && this.soldier[k] === kind) return k;
    }
    return -1;
  }

  /** Puts a cohort in laying order (after those laid at the same time); returns its index. */
  insert(stage: number, cohort: NewCohort): number {
    let k = this.size;
    while (k > 0 && (this.laidAt[k - 1] ?? 0) > cohort.laidAt) k--;
    this.insertAt(k, stage, cohort);
    return k;
  }

  /** Puts a cohort at index `k`; there must be room for it. */
  insertAt(k: number, stage: number, cohort: NewCohort): void {
    this.#shift(k + 1, k);
    this.stage[k] = stage;
    this.count[k] = cohort.count;
    this.progress[k] = cohort.progress;
    this.laidAt[k] = cohort.laidAt;
    this.zone[k] = cohort.zone;
    this.soldier[k] = cohort.soldier ? 1 : 0;
    this.size++;
  }

  remove(k: number): void {
    this.#shift(k, k + 1);
    this.size--;
  }

  /** Moves the cohorts from index `from` on to index `to` on. */
  #shift(to: number, from: number): void {
    const end = this.size;
    this.stage.copyWithin(to, from, end);
    this.count.copyWithin(to, from, end);
    this.progress.copyWithin(to, from, end);
    this.laidAt.copyWithin(to, from, end);
    this.zone.copyWithin(to, from, end);
    this.soldier.copyWithin(to, from, end);
  }
}
