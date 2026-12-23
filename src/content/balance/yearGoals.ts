/**
 * The season goals (M10-10, ADR-0140), beside the short and great missions: one or two a
 * season, by the game's mode. All numbers are estimates.
 */
export const YEAR_GOALS = {
  /** Workers to reach by the season's end. */
  springWorkers: { season: 'spring', kind: 'workers', kid: 20, normal: 30, realistic: 40 },
  summerWorkers: { season: 'summer', kind: 'workers', kid: 80, normal: 150, realistic: 200 },
  /** Sugar and protein in the store, as shares of a full meter. */
  winterStore: { season: 'autumn', kind: 'store', kid: 0.5, normal: 0.7, realistic: 0.85 },
  /** A living queen when the winter ends. */
  winterSurvive: { season: 'winter', kind: 'queen', kid: 1, normal: 1, realistic: 1 },
} as const;

export const YEAR_BALANCE = {
  /** Lines of the chronicle a season's record keeps, and how many records. */
  lines: 5,
  records: 40,
} as const;
