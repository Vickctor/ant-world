import type { Hashable, StateHasher } from '../core/StateHasher';
import type { AbsenceRecord } from './AbsenceRecord';
import type { ChronicleEntry } from './ChronicleEntry';
import { ChronicleLog, type HiddenLines } from './ChronicleLog';
import { ChronicleWatch, NO_WATCH, type SavedWatch } from './ChronicleWatch';
import { type DailyRow, DailySeries } from './DailySeries';
import { GaugeWatch, type SavedGauge } from './GaugeWatch';

/** The chronicle as plain data, for the save (schema 19). */
export interface SavedChronicle {
  readonly lastAbsence: AbsenceRecord | null;
  /** The colony's story (M2-07c), oldest line first. */
  readonly entries: readonly ChronicleEntry[];
  readonly hidden: readonly HiddenLines[];
  /** The colony's days in numbers, oldest first. */
  readonly series: readonly DailyRow[];
  readonly watch: SavedWatch;
  /** The gauges' levels (M2-07e, schema 21); empty before the first reading. */
  readonly gauges: readonly SavedGauge[];
}

export const NO_CHRONICLE: SavedChronicle = {
  lastAbsence: null,
  entries: [],
  hidden: [],
  series: [],
  watch: NO_WATCH,
  gauges: [],
};

/**
 * The colony's own journal: the summary of the latest absence (M2-06, ADR-0038), kept until
 * the next one worth a summary; and since M2-07c (ADR-0043) its story, a few lines a garden
 * day, and one row of numbers for every garden day.
 */
export class Chronicle implements Hashable {
  #lastAbsence: AbsenceRecord | null;
  readonly log: ChronicleLog;
  readonly series: DailySeries;
  readonly watch: ChronicleWatch;
  readonly gauges: GaugeWatch;

  constructor(saved: SavedChronicle | null = null, perDay = 5) {
    const data = saved ?? NO_CHRONICLE;
    this.#lastAbsence = data.lastAbsence;
    this.log = new ChronicleLog(perDay, data.entries, data.hidden);
    this.series = new DailySeries(data.series);
    this.watch = new ChronicleWatch(data.watch);
    this.gauges = new GaugeWatch(data.gauges);
  }

  get lastAbsence(): AbsenceRecord | null {
    return this.#lastAbsence;
  }

  /** A long absence has been caught up: its summary replaces the last one. */
  recordAbsence(record: AbsenceRecord): void {
    this.#lastAbsence = record;
  }

  /** The player closed the summary's page. Returns whether that changed anything. */
  seeAbsence(): boolean {
    const last = this.#lastAbsence;
    if (!last || last.seen) return false;
    this.#lastAbsence = { ...last, seen: true };
    return true;
  }

  data(): SavedChronicle {
    return {
      lastAbsence: this.#lastAbsence,
      entries: this.log.entries.slice(),
      hidden: this.log.hidden.slice(),
      series: this.series.rows.slice(),
      watch: this.watch.data(),
      gauges: this.gauges.data(),
    };
  }

  hashInto(hasher: StateHasher): void {
    const last = this.#lastAbsence;
    hasher.bool(last !== null);
    if (last) {
      hasher
        .float64(last.fromWall)
        .float64(last.toWall)
        .float64(last.restedMs)
        .uint32(last.hatched)
        .uint32(last.foodUsed)
        .bool(last.ended)
        .bool(last.seen)
        .uint32(last.stamps.length);
    }
    this.log.hashInto(hasher);
    this.series.hashInto(hasher);
    this.watch.hashInto(hasher);
    this.gauges.hashInto(hasher);
  }
}
