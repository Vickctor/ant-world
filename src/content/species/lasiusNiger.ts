/**
 * The black garden ant, Lasius niger (docs/PLAN.md "Fajok"). The sources and the working
 * behind every number are in ADR-0022 "Források"; values not measured for this species are
 * estimates, marked here.
 */
export const LASIUS_NIGER = {
  id: 'lasius-niger',
  /** mg per biological day, at about 22 °C, the colony's mix of resting and active ants. */
  dailyFoodMg: {
    worker: {
      // Estimate: a resting 1 mg worker burns about 10–13 µg of sugar a day at 20–25 °C
      // (metabolic rate scaled from Mason et al. 2015); foragers burn several times more.
      // About twice the resting rate for the colony's mix.
      sugar: 0.025,
      // Estimate: adult workers need little protein; a diet of about 1 part protein to 5 parts
      // carbohydrate keeps them longest (Dussutour et al. 2016).
      protein: 0.005,
      // Estimate (M1-09, ADR-0027): a 1 mg worker holds about 0.6 mg of water and loses a few
      // per cent of it a day in a moist nest; about 0.05 mg a day for the colony's mix.
      water: 0.05,
    },
    queen: {
      // Estimate: a queen of about 30 mg fresh, her metabolism scaled by mass^0.75 from a
      // worker's, plus the energy of laying.
      sugar: 0.15,
      // Estimate: a young colony's queen lays about 2–4 eggs a day (Teggers et al. 2021), each
      // a few µg of protein, plus her own upkeep.
      protein: 0.03,
      // Estimate: her mass^0.75 times a worker's loss.
      water: 0.2,
    },
  },
  /**
   * How keen a worker is on each kind of work by its age (M1-06): a logistic curve, half
   * keen at `midDays`. Lasius niger workers nurse while young and forage from about a month
   * of age (estimate, ADR-0024); aphid tenders are foragers of the same age (ADR-0025).
   */
  workAffinity: {
    forage: { midDays: 30, widthDays: 8 },
    tend: { midDays: 30, widthDays: 8 },
    // Midden workers are older workers too (estimate, ADR-0028); the outside workers clean.
    clean: { midDays: 30, widthDays: 8 },
  },
} as const;
