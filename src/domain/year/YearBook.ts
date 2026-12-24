import type { Hashable, StateHasher } from '../core/StateHasher';
import type { ChronicleEntry } from '../journal/ChronicleEntry';
import type { Season } from '../time/Season';

export const YEAR_GOAL_IDS = [
  'springWorkers',
  'summerWorkers',
  'winterStore',
  'winterSurvive',
] as const;
export type YearGoalId = (typeof YEAR_GOAL_IDS)[number];

/** A season that is over (M10-10): its goals and what the chronicle found most important. */
export interface SeasonRecord {
  /** The colony's year, from 1; a new one begins each spring. */
  readonly year: number;
  readonly season: Season;
  readonly goals: readonly { readonly id: YearGoalId; readonly met: boolean }[];
  /** Workers when the season ended. */
  readonly workers: number;
  readonly lines: readonly ChronicleEntry[];
}

/** The colony's years as plain data, for the save (schema 68). */
export interface SavedYear {
  readonly year: number;
  /** The season under way, and when it began in the garden's time. */
  readonly season: Season;
  readonly sinceWorldMs: number;
  /** Its goals already met. */
  readonly met: readonly YearGoalId[];
  /** Oldest first. */
  readonly records: readonly SeasonRecord[];
  /** How many of the records the player has seen. */
  readonly seen: number;
}

/**
 * The colony's years (M10-10, ADR-0140): the season under way with its goals, and a record of
 * every season over. Empty (`data` null) until the first step tells it the season.
 */
export class YearBook implements Hashable {
  #data: SavedYear | null;
  readonly #keep: number;

  constructor(saved: SavedYear | null, keep: number) {
    this.#data = saved;
    this.#keep = keep;
  }

  get data(): SavedYear | null {
    return this.#data;
  }

  get records(): readonly SeasonRecord[] {
    return this.#data?.records ?? [];
  }

  get unseen(): number {
    return this.records.length - (this.#data?.seen ?? 0);
  }

  begin(season: Season, worldMs: number): void {
    this.#data = { year: 1, season, sinceWorldMs: worldMs, met: [], records: [], seen: 0 };
  }

  /** A goal of the season under way has been met. */
  meet(id: YearGoalId): void {
    const data = this.#data;
    if (data && !data.met.includes(id)) this.#data = { ...data, met: [...data.met, id] };
  }

  /** The season under way ends as `record` tells, and `next` begins. */
  turn(record: Omit<SeasonRecord, 'year' | 'season'>, next: Season, worldMs: number): void {
    const data = this.#data;
    if (!data) return;
    const full = { year: data.year, season: data.season, ...record };
    const all = [...data.records, full];
    const records = all.slice(-this.#keep);
    this.#data = {
      year: next === 'spring' ? data.year + 1 : data.year,
      season: next,
      sinceWorldMs: worldMs,
      met: [],
      records,
      seen: Math.max(0, data.seen - (all.length - records.length)),
    };
  }

  /** The player has read the latest season's card. Returns whether that changed anything. */
  see(): boolean {
    const data = this.#data;
    if (!data || this.unseen === 0) return false;
    this.#data = { ...data, seen: data.records.length };
    return true;
  }

  hashInto(hasher: StateHasher): void {
    const data = this.#data;
    if (!data) return;
    hasher.uint32(data.year).string(data.season).float64(data.sinceWorldMs).uint32(data.seen);
    for (const id of data.met) hasher.string(id);
    for (const record of data.records) hasher.string(record.season).uint32(record.workers);
  }
}
