import { NEEDS_BALANCE } from './needs';

/**
 * The colony card's gauges explained (M2-07e, ADR-0045): four levels by the meter's value
 * (0..100). The two worse ones are the meters' long-standing low and critical marks; a gauge
 * worth watching starts a little above them. A gauge steps back to a better level only this
 * far above the line, so a store at the edge does not flicker between two.
 */
export const GAUGE_BALANCE = {
  watchBelow: 50,
  troubleBelow: NEEDS_BALANCE.lowBelow,
  urgentBelow: NEEDS_BALANCE.criticalBelow,
  recoverMargin: 5,
  /**
   * When the colony card's explanation names a possible cause: a share of the work this low
   * (%), the night this deep (0 by day, 1 at night), more larvae than workers by this factor.
   */
  causes: {
    fewForagersBelow: 25,
    fewTendersBelow: 20,
    fewCleanersBelow: 15,
    nightAbove: 0.5,
    hungryBroodPerWorker: 1,
  },
} as const;
