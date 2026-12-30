/**
 * The queen's own ways (M8-21, ADR-0165; estimates): she walks from chamber to chamber, out of
 * the water's way, and what the player can ask for her.
 */
export const QUEEN_BALANCE = {
  /**
   * How long she stays in a chamber (biological hours): about half an hour of play at the usual
   * tempo. The next one is drawn, a brood chamber this many times likelier than another.
   */
  roam: { stayBioHours: 10, broodWeight: 3 },
  /** She enters only a chamber at least this much drier than a waterlogged one (0 … 1). */
  dryMargin: 0.04,
  /**
   * Fed first in need: she holds out this many times longer past the colony's patience, and the
   * workers this share of their usual patience, as the first bites are hers.
   */
  first: { holds: 2, workersPatience: 0.8 },
  /** Her escort: at most so many nurses more than usual, each healing her this much faster. */
  escort: { most: 6, healsEach: 0.25 },
} as const;
