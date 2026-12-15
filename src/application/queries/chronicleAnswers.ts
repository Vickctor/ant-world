import { MS_PER_MINUTE } from '@domain/core/units';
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
  /** The garden day under way so far (M2-07e); null before the chronicle's first run. */
  readonly today: TodaySoFar | null;
}

/** What the day under way has seen so far: the counts its row will hold (M2-07e). */
export interface TodaySoFar {
  readonly day: number;
  readonly hatched: number;
  readonly departed: number;
  readonly foods: number;
  readonly rainMinutes: number;
}

/** The chronicle as the port answers it: the same object while nothing changed. */
export class ChronicleAnswers {
  #info: ChronicleInfo | null = null;
  #version = -1;
  #rows = -1;
  #today = '';

  info(chronicle: Chronicle): ChronicleInfo {
    const { log, series, watch } = chronicle;
    const rainMinutes = Math.floor(watch.rainMs / MS_PER_MINUTE);
    const today = `${watch.day}|${watch.hatched}|${watch.departed}|${watch.foods}|${rainMinutes}`;
    if (
      this.#info &&
      log.version === this.#version &&
      series.rows.length === this.#rows &&
      today === this.#today
    ) {
      return this.#info;
    }
    const sameStory = this.#info && log.version === this.#version;
    const sameRows = this.#info && series.rows.length === this.#rows;
    this.#version = log.version;
    this.#rows = series.rows.length;
    this.#today = today;
    const { hatched, departed, foods, day } = watch;
    this.#info = {
      entries: sameStory && this.#info ? this.#info.entries : [...log.entries],
      hidden: sameStory && this.#info ? this.#info.hidden : [...log.hidden],
      series: sameRows && this.#info ? this.#info.series : [...series.rows],
      today: day === null ? null : { day, hatched, departed, foods, rainMinutes },
    };
    return this.#info;
  }
}
