/**
 * The colony's young (M2-01, ADR-0031): what the species does not say. Biological time,
 * meter levels 0 … 100.
 */
export const BROOD_BALANCE = {
  /** The eggs a queen lays within this many biological hours share a cohort. */
  batchHours: 24,
  /**
   * The brood chamber's temperature (°C) by the weather, until the soil's own temperature
   * arrives with the seasons (M4): a summer nest about 10 cm down, a day's mean. Without a
   * garden the species' reference temperature.
   */
  nestTempC: { clear: 23, overcast: 21, rain: 19, drought: 25, heat: 28 },
  /**
   * What holds the queen's laying back (the owner's choice: protein and everything else, as in
   * life). A factor is 1 from `fullAt` up and falls evenly to `floor` at an empty meter.
   */
  laying: {
    protein: { floor: 0, fullAt: 50 },
    sugar: { floor: 0.4, fullAt: 30 },
    water: { floor: 0.4, fullAt: 30 },
    humidity: { floor: 0.3, fullAt: 50 },
    /**
     * The nurses' load: eggs and larvae per worker. Laying is halved at this many, and falls
     * with its square beyond (1 / (1 + (load / half)²)).
     */
    broodPerWorkerHalf: 4,
  },
  /** The queen shows laying this long after an egg (simulated ms): two of her clip's pushes. */
  layShowMs: 4_800,
  /** The debug panel adds this many young at once, to watch them hatch (M2-01). */
  debugAdd: 5,
} as const;
