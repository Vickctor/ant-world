import type { StateHasher } from '../core/StateHasher';

/**
 * One garden day of the colony in numbers (M2-07c, ADR-0040, ADR-0043), written when the day
 * ends: the counts and stores as they stood at its end, and what happened in it. The charts of
 * M2-07e read them.
 */
export interface DailyRow {
  /** The garden day (local midnight), as the chronicle counts them. */
  readonly day: number;
  readonly workers: number;
  readonly eggs: number;
  readonly larvae: number;
  readonly pupae: number;
  /** The stores (mg). */
  readonly sugarMg: number;
  readonly proteinMg: number;
  readonly waterMg: number;
  /** Workers hatched, and ants that died or left, in the day. */
  readonly hatched: number;
  readonly departed: number;
  /** Food items carried home whole in the day (rain drops not counted). */
  readonly foods: number;
  /** Garden minutes of rain in the day. */
  readonly rainMinutes: number;
}

export const DAILY_FIELDS = [
  'day',
  'workers',
  'eggs',
  'larvae',
  'pupae',
  'sugarMg',
  'proteinMg',
  'waterMg',
  'hatched',
  'departed',
  'foods',
  'rainMinutes',
] as const satisfies readonly (keyof DailyRow)[];

/** The colony's days, oldest first; all of them are kept (the owner's choice). */
export class DailySeries {
  readonly #rows: DailyRow[];

  constructor(rows: readonly DailyRow[] = []) {
    this.#rows = rows.slice();
  }

  get rows(): readonly DailyRow[] {
    return this.#rows;
  }

  add(row: DailyRow): void {
    this.#rows.push(row);
  }

  hashInto(hasher: StateHasher): void {
    hasher.uint32(this.#rows.length);
    for (const row of this.#rows) {
      // The day and the rain's minutes follow the calendar and the wall clock (ChronicleWatch).
      for (const field of DAILY_FIELDS) {
        if (field !== 'day' && field !== 'rainMinutes') hasher.float64(row[field]);
      }
    }
  }
}
