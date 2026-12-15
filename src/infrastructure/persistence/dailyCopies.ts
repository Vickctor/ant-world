/** Which days keep a copy after a save on `day` (M2-04, ADR-0036). */
export interface DailyPlan {
  /** The days kept, the latest first; `day` among them. */
  readonly keep: readonly string[];
  /** The days whose copies go in the same transaction. */
  readonly drop: readonly string[];
}

/**
 * Whether a save on `day` becomes that day's copy: only the day's first save does, and only if
 * it is among the latest `keep` days (a clock set back to an old day keeps nothing). Days are
 * `YYYY-MM-DD`, so they sort as text; `stored` may come in any order. Null: nothing to write.
 */
export function planDailyCopy(
  stored: readonly string[],
  day: string,
  keep: number,
): DailyPlan | null {
  if (keep < 1 || stored.includes(day)) return null;
  const days = [day, ...stored].sort().reverse();
  const kept = days.slice(0, keep);
  if (!kept.includes(day)) return null;
  return { keep: kept, drop: days.slice(keep) };
}

/** The machine's local calendar day of `epochMs`, as `YYYY-MM-DD`. */
export function localDay(epochMs: number): string {
  const date = new Date(epochMs);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
