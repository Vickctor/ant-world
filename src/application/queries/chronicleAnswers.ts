import type { Chronicle } from '@domain/journal/Chronicle';
import type { ChronicleEntry } from '@domain/journal/ChronicleEntry';
import type { HiddenLines } from '@domain/journal/ChronicleLog';
import type { DailyRow } from '@domain/journal/DailySeries';

/** The colony's story and days (M2-07c), as the field journal reads them. */
export interface ChronicleInfo {
  /** Oldest first. */
  readonly entries: readonly ChronicleEntry[];
  readonly hidden: readonly HiddenLines[];
  readonly series: readonly DailyRow[];
}

/** The chronicle as the port answers it: the same object while nothing changed. */
export class ChronicleAnswers {
  #info: ChronicleInfo | null = null;
  #version = -1;
  #rows = -1;

  info(chronicle: Chronicle): ChronicleInfo {
    const { log, series } = chronicle;
    if (this.#info && log.version === this.#version && series.rows.length === this.#rows) {
      return this.#info;
    }
    this.#version = log.version;
    this.#rows = series.rows.length;
    this.#info = { entries: [...log.entries], hidden: [...log.hidden], series: [...series.rows] };
    return this.#info;
  }
}
