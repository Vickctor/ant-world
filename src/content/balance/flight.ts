/**
 * The nuptial flight (M6, ADR-0188). The black garden ant's winged queens and males fly on warm,
 * humid, still afternoons from June to September, mostly after rain (Boomsma & Leusink 1981;
 * Hart et al. 2018); about eight weeks pass from egg to winged ant. All other numbers are the
 * game's own estimates.
 */
export const FLIGHT_BALANCE = {
  /** What the colony needs before it raises winged ants. */
  needs: {
    workers: { kid: 60, normal: 80, realistic: 80 },
    /**
     * The winters the colony has lived through (ADR-0189): a young colony does not fly in its
     * first summer, however well it does; in kid mode it may.
     */
    winters: { kid: 0, normal: 1, realistic: 1 },
    /** The queen's strength, and how old she is at least (biological days). */
    queen: { strength: 0.8, ageDays: 365 },
    /** Both store meters stay over this for so many garden hours on end. */
    plenty: { level: 35, hours: 4 },
    /** Chambers for the young, and what the colony has learnt. */
    broodChambers: 2,
    upgrades: ['larvaFeast', 'queenCare'],
  },
  /** The days of the year (from 0) on which raising may begin, and those of the flight. */
  rearing: { fromDay: 59, toDay: 235 },
  flying: { fromDay: 151, toDay: 272 },
  /** How many are raised: a share of the workers, and how many of them are queens. */
  brood: { share: 0.15, least: 8, most: 60, queens: 0.4 },
  /** From egg to wings, well fed in the warmth (biological days), and a cold nest's pace. */
  growDays: 40,
  /** What one eats a day (mg): while it grows, and once it has wings. */
  food: {
    young: { sugar: 0.02, protein: 0.012 },
    grown: { sugar: 0.03, protein: 0 },
  },
  /** A day is good for the flight when the air is this warm, and it rained in the last hours. */
  day: { warmC: 20, rainHours: 24, fromMin: 10 * 60, toMin: 20 * 60 },
  /** The flight's course (garden minutes): they gather on the mound, then leave in turn. */
  course: { gatherMin: 3, leaveMin: 7 },
  /** On the ground: the share lost a minute with nobody by, what a full guard keeps off of it. */
  ground: { lossPerMin: 0.1, guardKeeps: 0.9, spiderTimes: 2.5, nearMm: 130 },
  /** How many ants make a full guard, by the mode. */
  guard: { kid: 5, normal: 10, realistic: 14 },
  /** In the air: the share lost to birds and weather with 0, 1, 2, 3 good signs of the day. */
  airLoss: [0.75, 0.55, 0.35, 0.1],
  /** The spider comes so many minutes after they come out; never in kid mode. */
  spiderMin: 2,
  /** The stars by the share of the raised queens that got away. */
  stars: { two: 0.4, three: 0.7 },
} as const;

/** The card that offers the flight: from so many good signs; put away, for so long (garden ms). */
export const FLIGHT_CARD = { offerSigns: 2, awayMs: 4 * 3_600_000 } as const;
