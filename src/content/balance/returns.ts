import { GAUGE_BALANCE } from './gauges';
import { GROUNDS_LOOK } from './grounds';

/** What waits for the player's decision after an absence (MJ-03, ADR-0145). */
export const RETURN_BALANCE = {
  /** At most so many situations at once, the most pressing first. */
  most: 3,
  /** A store or the nest's cleanliness asks for attention below this (as the gauges' „watch”). */
  watchBelow: GAUGE_BALANCE.watchBelow,
  /** The gatherers' area is exhausted below the first; one worth moving to has the second. */
  poorBelow: GROUNDS_LOOK.poorBelow,
  richFrom: GROUNDS_LOOK.richFrom,
  /** …and is richer than the gatherers' own by this much. */
  richerBy: 0.15,
  /** How many ants an answer moves at most. */
  ants: { forage: 10, dig: 5, guard: 4, clean: 5 },
  /** The share of the gatherers an answer keeps at home. */
  keepIn: 0.5,
} as const;
