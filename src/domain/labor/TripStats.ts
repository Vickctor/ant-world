import type { Hashable, StateHasher } from '../core/StateHasher';
import { JOB_KINDS, type JobKind } from './WorkKind';

/** One job kind's trip times as plain data: the moving average and how many trips it saw. */
export interface TripRecord {
  readonly meanMs: number;
  readonly count: number;
}

export type SavedTrips = Readonly<Record<JobKind, TripRecord>>;

/**
 * How long the colony's trips take (docs/ARCHITECTURE.md "Munka: élőben és távollétben"): a
 * moving average per job kind, measured from the ants' own trips in live play. The time-away
 * labour (M2-05) works from it instead of a tuned constant.
 */
export class TripStats implements Hashable {
  readonly #weight: number;
  readonly #mean = new Float64Array(JOB_KINDS.length);
  readonly #count = new Float64Array(JOB_KINDS.length);

  /** `weight`: how much the newest trip counts in the average (0..1]. */
  constructor(weight: number, saved: SavedTrips | null = null) {
    if (!(weight > 0 && weight <= 1)) throw new RangeError(`Bad trip weight ${weight}`);
    this.#weight = weight;
    if (saved) {
      JOB_KINDS.forEach((kind, k) => {
        this.#mean[k] = saved[kind].meanMs;
        this.#count[k] = saved[kind].count;
      });
    }
  }

  record(kind: JobKind, ms: number): void {
    if (!Number.isFinite(ms) || ms < 0) throw new RangeError(`Bad trip time ${ms}`);
    const k = JOB_KINDS.indexOf(kind);
    const count = this.#count[k] ?? 0;
    const mean = this.#mean[k] ?? 0;
    // The first trips weigh more, so the average settles quickly.
    const weight = Math.max(this.#weight, 1 / (count + 1));
    this.#mean[k] = mean + (ms - mean) * weight;
    this.#count[k] = count + 1;
  }

  /** The average trip of `kind`, or null before the first one. */
  meanTripMs(kind: JobKind): number | null {
    const k = JOB_KINDS.indexOf(kind);
    return (this.#count[k] ?? 0) > 0 ? (this.#mean[k] ?? 0) : null;
  }

  trips(kind: JobKind): number {
    return this.#count[JOB_KINDS.indexOf(kind)] ?? 0;
  }

  save(): SavedTrips {
    const saved = {} as Record<JobKind, TripRecord>;
    JOB_KINDS.forEach((kind, k) => {
      saved[kind] = { meanMs: this.#mean[k] ?? 0, count: this.#count[k] ?? 0 };
    });
    return saved;
  }

  hashInto(hasher: StateHasher): void {
    for (let k = 0; k < JOB_KINDS.length; k++) {
      // A colony that never built hashes as before M8-02.
      if (JOB_KINDS[k] === 'build' && !this.#count[k]) continue;
      hasher.float64(this.#mean[k] ?? 0).float64(this.#count[k] ?? 0);
    }
  }
}
