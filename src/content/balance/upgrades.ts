/**
 * The colony's upgrades (M2-08, ADR-0049): each one a real behaviour of the ants, with its
 * source in the ADR and its text in src/ui/i18n. `cost` is the material the colony takes from
 * its surplus as the work goes on, `workerDays` the work in worker-days at the reference
 * temperature; a stamp opens each. The numbers are estimates; M2-09 (ADR-0050) made the
 * protein a third of a mg, so a normal colony can make them in its first week.
 *
 * `by` says how it is made: from the `surplus` and the workers' time (`ProjectWork`), or of
 * soil by the ants' own trips (M3-02b, ADR-0057): the aphids' tenders `carrying` it, or the
 * diggers `digging`; those take no food.
 */
export const UPGRADE_BALANCE = {
  /**
   * Biological days of the colony's use it keeps back: only what lies above them, the
   * surplus („Többlet”), can go into an upgrade. A quarter of a full meter (NEEDS_BALANCE;
   * M2-09, ADR-0050: at half of it a normal colony's protein seldom had any to give).
   */
  keepBioDays: 10,
  /** The share of the workers' time that goes into the upgrade being made. */
  workShare: 0.1,
  upgrades: {
    larvaFeast: {
      area: 'workers',
      by: 'surplus',
      gate: 'firstWorker',
      cost: { sugar: 2, protein: 0.3 },
      workerDays: 3,
      /**
       * Extra protein the larvae get on top of their ration (estimate). Better fed larvae
       * grow into bigger workers (Wheeler 1986).
       */
      proteinExtra: 0.5,
      /** How much more a worker reared on the full extra carries (estimate). */
      sizeGain: 0.25,
      /**
       * How fast the larvae's feeding sets in, per larval stage: at 3, a larva fed richly for
       * its whole stage hatches at about 95% of the gain.
       */
      settlePerStage: 3,
    },
    queenCare: {
      area: 'workers',
      by: 'surplus',
      gate: 'workers25',
      cost: { sugar: 2, protein: 0.3 },
      workerDays: 3,
      /** Nurses that stay with the queen besides the usual ones. */
      extraNurses: 2,
      /** How much more she lays while she gets her extra ration (estimate). */
      layBoost: 0.3,
      /** Her extra ration, mg per biological day (estimate). */
      upkeep: { sugar: 0.05, protein: 0.02 },
    },
    aphidColony: {
      area: 'aphids',
      by: 'surplus',
      gate: 'aphids',
      cost: { sugar: 3, protein: 0 },
      workerDays: 4,
      /**
       * Aphids the ants carry over to the empty plant, and how many stay on the first one at
       * least (estimate). Ants that tend aphids carry them to new parts of their plants and to
       * new host plants (Way 1963; Hölldobler & Wilson 1990).
       */
      moveAphids: 6,
      keepAphids: 4,
    },
    aphidBarn: {
      area: 'aphids',
      by: 'carrying',
      gate: 'honeydew',
      cost: { sugar: 0, protein: 0 },
      workerDays: 0,
      /**
       * The loads of soil in the finished shell (estimate): a tender brings one on every trip
       * out: 6–7 an hour from the starting colony, about 40 from fifty workers (40 aphids).
       */
      pellets: 60,
      /** The share of the rain's loss (APHID_BALANCE.rainWashPerHour) it keeps off. */
      shelter: 0.9,
      /** How much more honeydew the sheltered aphids give (estimate). */
      honeydewGain: 0.25,
    },
    sunChamber: {
      area: 'nest',
      by: 'digging',
      gate: 'firstPupa',
      cost: { sugar: 0, protein: 0 },
      workerDays: 0,
      /**
       * How much warmer than the rest of the nest the chamber under the stone is, by the
       * weather (°C, estimate): the rocks over ant nests were about 5 °C above the air at
       * midday. In a heat wave the ants leave an overheated stone, so it gives nothing then.
       */
      warmerC: { clear: 5, overcast: 0, rain: 0, drought: 4, heat: 0, snow: 0 },
      /** The weather in which the pupae do not lie there. */
      leftIn: 'heat',
      /** The way dug to it from the entrance shaft: its length and its soil (voxels). */
      way: { gapVoxels: 17, voxels: 150 },
    },
    autoSeal: {
      area: 'nest',
      by: 'surplus',
      // Opened by sealing the entrance against rain once (MS-07b): no stamp marks that.
      gate: 'rainSealed',
      cost: { sugar: 2, protein: 0 },
      workerDays: 3,
    },
    strongRecruit: {
      area: 'foraging',
      by: 'surplus',
      gate: 'insect',
      cost: { sugar: 4, protein: 0 },
      workerDays: 4,
      /**
       * How many more haulers a food item calls (estimate): Lasius niger lays more trail and
       * recruits more for bigger and better food (Beckers et al. 1993; Mailleux et al. 2000).
       */
      haulBoost: 1.5,
    },
  },
} as const;
