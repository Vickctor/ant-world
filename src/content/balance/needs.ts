import { TIME_BALANCE } from './time';
import { WASTE_BALANCE } from './waste';
import { MOISTURE_BALANCE } from './weather';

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
  /** Humidity (M1-09): the brood chamber's soil, empty when dry, full when moist. */
  humidity: { dry: MOISTURE_BALANCE.chambers.dry, moist: MOISTURE_BALANCE.chambers.moist },
  /** Cleanliness (M1-10): empty with this much waste in the nest per ant. */
  cleanliness: { dirtyMgPerAnt: WASTE_BALANCE.dirtyMgPerAnt },
} as const;

/**
 * The store chambers' room (M3-02c, ADR-0056; estimate): the starting one holds about 119 mg
 * of sugar and 48 mg of protein, about what a colony of 150 stores; a dug one adds two thirds.
 * A new colony's reserve never takes more than `startShare` of it (a debug crowd's would).
 */
export const STORE_ROOM = {
  mgPerMm3: { sugar: 0.045, protein: 0.018 },
  closedFrom: 0.95,
  startShare: 0.9,
  /** The founding chamber (M3-04) is half the stores', half the young's. */
  foundingShare: 0.5,
  /**
   * The treasury (M5-05a, estimate): the rare materials a mm³ holds (mg); one dug chamber keeps
   * about 110 mg, a dozen beads of resin.
   */
  materialMgPerMm3: 0.1,
} as const;

/**
 * Carrying food from one chamber to another (M8-25b, estimate): a worker moves a few cropfuls an
 * hour besides her work. Forty of them empty a full chamber in about one and a half biological
 * hours, some five minutes of the game; ten in a quarter of an hour.
 */
export const STORE_CLEARING = { mgPerWorkerBioHour: 2, mostWorkers: 40 } as const;
