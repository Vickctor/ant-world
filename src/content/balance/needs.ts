import { TIME_BALANCE } from './time';

/** Real days the starting stores last at the normal tempo, with no food coming in (M1-04). */
const RESERVE_REAL_DAYS = 2;

/**
 * The colony's meters (M1-04, ADR-0022). A meter shows how many biological days of the
 * colony's use its store covers: full at `fullBioDays`, which is what a new colony starts
 * with, about two real days at the normal tempo.
 */
export const NEEDS_BALANCE = {
  fullBioDays: RESERVE_REAL_DAYS * TIME_BALANCE.phases.established.bioScale,
  // Low with about 17 real hours left at the normal tempo, critical with about 7.
  lowBelow: 35,
  criticalBelow: 15,
} as const;
