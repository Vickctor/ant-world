/**
 * Mould in the nest (M10-03, ADR-0134; estimates). It starts where a chamber is waterlogged or
 * the waste has piled up, grows on the protein stored, and lies with the waste until the
 * cleaners carry it out.
 */
export const MOULD_BALANCE = {
  /** A chamber this wet (0 … 1) breeds mould… */
  wetFrom: 0.8,
  /** …and so does this much waste per grown ant (mg). */
  staleMgPerAnt: 0.8,
  /** A small colony's few crumbs do not count: never less than this much in all (mg). */
  leastStaleMg: 25,
  /** A new patch (mg). */
  seedMg: 0.2,
  /** While it breeds it grows logistically at this rate (per biological day)… */
  ratePerBioDay: 0.7,
  /** …up to this much per grown ant (mg), but never less than `leastCapMg`. */
  capMgPerAnt: 0.2,
  leastCapMg: 2,
  /**
   * The quarantine (ADR-0074, after Stroeymeyt et al., 2018): those at the mouldy waste keep to
   * themselves, so it spreads at `spread` of its rate, and the colony works at `pace`.
   */
  quarantine: { spread: 0.5, pace: 0.9 },
} as const;
