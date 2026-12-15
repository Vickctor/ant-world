import { LASIUS_NIGER } from '../species/lasiusNiger';

const { egg, larva, pupa } = LASIUS_NIGER.brood.stageDays;

/**
 * The field journal's statistics (M2-07e, ADR-0040, ADR-0045): the charts' time spans, and
 * how their sentences are drawn from the data.
 */
export const STATS_BALANCE = {
  /** The spans in garden days; the third is the whole story. */
  weekDays: 7,
  monthDays: 30,
  /** A line counts as steady while it moved less than this share of its start (or 1). */
  steadyShare: 0.05,
  /** A store "fell" when it lost at least this share in the span. */
  storeFellShare: 0.2,
  /** The population's estimate: this many garden days ahead, from up to this many days back… */
  forecastDays: 30,
  slopeDays: 7,
  /** …at least this many days of data for a slope, and this much either way. */
  slopeMinDays: 3,
  forecastSpread: 0.15,
  /** Biological days from egg to worker at their best (the species' stages). */
  broodBioDays: egg + larva + pupa,
} as const;
