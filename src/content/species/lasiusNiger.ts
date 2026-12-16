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
      // Estimate: adult workers need little protein. They die young on a protein-rich diet
      // (Dussutour & Simpson 2012), about 1 part protein to 5 parts carbohydrate keeps them
      // longest (Dussutour et al. 2016), and the colony's protein goes to the queen and the
      // larvae. M2-09 (ADR-0050): 2 µg a day, from 5.
      protein: 0.002,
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
   * The share of a worker's daily food a worker of the resting reserve eats (M2-07g,
   * ADR-0048). Estimate: the figures above are the colony's mix, about twice the resting rate
   * (Mason et al. 2015); the owner set 60% less. Idle workers are a reserve that stands in for
   * lost active ones (Charbonneau, Sasaki and Dornhaus 2017, Temnothorax rugatulus); whether
   * they burn less than active ones the colony-level respirometry leaves open.
   */
  restingAppetite: 0.4,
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
    // Diggers are of the middle age, between the nurses and the foragers (estimate, M3-01): in
    // Lasius and other ants the nest's excavators are intermediate in age.
    dig: { midDays: 20, widthDays: 6 },
    // The young nurse (M2-02, ADR-0032): keen while new, less so towards the foraging age;
    // the falling mirror of foraging (a negative width falls with age).
    nurse: { midDays: 30, widthDays: -8 },
  },
  /**
   * The young (M2-01, ADR-0031). Lasius niger at about 24 °C takes about 6–7 weeks from egg
   * to worker in the lab: egg about 2 weeks, larva about 2½ weeks, pupa (in a cocoon) about
   * 2 weeks (estimate from rearing records, e.g. Kipyatkov & Lopatina; the shares are typical
   * of Lasius). At 72 real minutes a biological day that is 2.2 real days, nearer 2.5–2.9 in a
   * summer's mix of weather.
   */
  brood: {
    stageDays: { egg: 12, larva: 18, pupa: 14 },
    // Estimate: a larva grows to about a worker's mass (~1 mg fresh, ~0.3 mg dry) on
    // protein-rich liquid food from the nurses; about 0.025 mg of protein and 0.02 mg of sugar
    // a day over its 18 days. Its water comes with the food.
    larvaDailyMg: { sugar: 0.02, protein: 0.025, water: 0 },
    // Ant brood develops from about 10–12 °C, fastest near 30 °C, and dies above about
    // 36 °C (Kipyatkov & Lopatina 2015 for Lasius; estimate for the upper end).
    thermal: { minC: 10, referenceC: 24, optimumC: 30, maxC: 36 },
    // The owner's choice (M2-01): a slow constant laying that grows with the colony, not a
    // plain multiple of it. A young colony's queen lays about 2–4 eggs a day (Teggers et al.
    // 2021); a mature queen of a large colony dozens (estimate). A queen comes into full lay in
    // her first year and lays less in old age; Lasius niger queens live up to about 28 years.
    laying: {
      minPerDay: 2,
      maxPerDay: 40,
      halfWorkers: 200,
      primeDays: 365,
      youngShare: 0.3,
      declineFromDays: 3_650,
      declineToDays: 9_125,
      floor: 0.4,
    },
  },
  /**
   * How long an ant lives (M2-03, ADR-0035): a Weibull curve over its worn age, which is its
   * age plus `outsideWear` days for every day it spent outside the nest. Lasius niger workers
   * live one to two years in the laboratory (Hölldobler & Wilson 1990), longest on a diet rich
   * in carbohydrate (Dussutour & Simpson 2012); foragers die sooner than the workers that stay
   * in (the rule for ants: the risky outside work is the old workers'). The owner's choice:
   * about a year and a half on average, with a wide spread. Estimates: the curve's shape, and
   * that a day outside wears like two; a worker that never goes out lives about two years, one
   * that is out most of the time a little over one.
   *
   * The queen: the record is 28¾ years in an artificial nest (Kutter & Stumper 1969); about 18
   * years on average here (estimate).
   */
  lifespan: {
    worker: { scaleDays: 820, shape: 3 },
    queen: { scaleDays: 7_300, shape: 4 },
    outsideWear: 1,
  },
} as const;
