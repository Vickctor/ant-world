import { resinFouling, wasteFouling } from '../projects/upgradeEffects';
import type { SpeciesProfile } from '../species/SpeciesProfile';
import type { Colony } from './Colony';
import type { Resource } from './Stores';

export const NEED_KINDS = ['sugar', 'protein', 'water', 'humidity', 'cleanliness'] as const;
/**
 * The colony's meters (docs/PLAN.md "A kolónia állapota"). Sugar and protein (M1-04), water
 * and humidity (M1-09), cleanliness (M1-10). Sugar, protein and water stand for a store,
 * humidity for the brood chamber's soil, cleanliness for the waste in the nest.
 */
export type NeedKind = (typeof NEED_KINDS)[number];

export const NEED_STATUSES = ['ok', 'low', 'critical'] as const;
export type NeedStatus = (typeof NEED_STATUSES)[number];

/** Where the meters' scale and warnings sit (content/balance). */
export interface NeedsScale {
  /** Biological days of the colony's use that fill a meter. */
  readonly fullBioDays: number;
  /** Below this level (0..100) a meter is low… */
  readonly lowBelow: number;
  /** …and below this, critical. */
  readonly criticalBelow: number;
  /** The brood chamber's soil: humidity is empty at `dry`, full from `moist` on (M1-09). */
  readonly humidity: { readonly dry: number; readonly moist: number };
  /** The nest is dirty (cleanliness 0) with this much waste in it per ant (mg; M1-10). */
  readonly cleanliness: { readonly dirtyMgPerAnt: number };
}

/** One meter, worked out from the stores or the soil. */
export interface NeedLevel {
  /** 0..100: how much of `fullBioDays` the store covers, or how moist the soil is. */
  readonly level: number;
  readonly status: NeedStatus;
  /**
   * A store meter's store (mg); for cleanliness the waste and the bodies in the nest (M2-03); 0
   * for humidity.
   */
  readonly storeMg: number;
  /**
   * A store meter's store at 100% (mg; M5-02g): what a working colony of this size eats in
   * `fullBioDays`. Food elsewhere is told against it. 0 for humidity and cleanliness.
   */
  readonly fullMg: number;
  /** What the colony uses per biological day now; 0 for humidity and cleanliness. */
  readonly dailyMg: number;
  /** Biological days the store lasts at today's use; Infinity when nothing uses it. */
  readonly bioDaysLeft: number;
  /** Humidity's soil moisture behind the meter, 0 … 1; null for a store, or without a garden. */
  readonly moisture: number | null;
}

export type NeedsReport = Readonly<Record<NeedKind, NeedLevel>>;

/**
 * Works out the meters from the world (docs/ARCHITECTURE.md "Kolónia"): they are not stored,
 * so they always show what the stores really hold against what the colony uses. The player
 * moves them only through the colony's work, never directly (ADR-0012).
 */
export class NeedsEvaluator {
  readonly #species: SpeciesProfile;
  readonly #scale: NeedsScale;
  readonly #useScale: number;

  /**
   * `useScale`: what the colony really uses of the species' need (the difficulty's share,
   * M2-03). The meters stay on the species' scale, so a full one lasts longer where the
   * colony eats less; the daily use and the days left tell the real use.
   */
  constructor(species: SpeciesProfile, scale: NeedsScale, useScale = 1) {
    if (!(useScale > 0)) throw new RangeError(`Bad use scale ${useScale}`);
    this.#species = species;
    this.#scale = scale;
    this.#useScale = useScale;
  }

  /** The meters; `broodMoisture` is the brood chamber's soil (M1-09), null without a garden. */
  evaluate(colony: Colony, broodMoisture: number | null = null): NeedsReport {
    return {
      sugar: this.#level(colony, 'sugar'),
      protein: this.#level(colony, 'protein'),
      water: this.#level(colony, 'water'),
      humidity: this.#humidity(broodMoisture),
      cleanliness: this.#cleanliness(colony),
    };
  }

  /** The cleanliness meter (0..100), without building the report (the work asks often). */
  cleanlinessOf(colony: Colony): number {
    const dirtyMg = this.#scale.cleanliness.dirtyMgPerAnt * colony.population.agents.length;
    if (!(dirtyMg > 0)) return 100;
    // Kept in a chamber of its own, the waste fouls the nest less (M5-04, the waste chamber).
    // Resin in the treasury keeps the nest cleaner too (M5-05a).
    const fouling =
      wasteFouling(colony.projects) *
      resinFouling(colony.projects, colony.treasury.amount('resin'));
    // The dead laid aside foul it less, and grooming each other all of it (M5-04b).
    const { fouling: ungroomed, corpses } = colony.projects.skills;
    const foulMg = (colony.waste.nestMg * fouling + colony.corpses.nestMg * corpses) * ungroomed;
    return Math.max(0, Math.min(100, (1 - foulMg / dirtyMg) * 100));
  }

  #cleanliness(colony: Colony): NeedLevel {
    const level = this.cleanlinessOf(colony);
    return {
      level,
      status: this.#status(level),
      storeMg: colony.litterMg,
      fullMg: 0,
      dailyMg: 0,
      bioDaysLeft: Number.POSITIVE_INFINITY,
      moisture: null,
    };
  }

  /** One store meter's level (0..100), without building the report (the work asks often). */
  levelOf(colony: Colony, kind: Resource): number {
    const dailyMg = this.#species.dailyUse(colony.population, colony.brood, kind);
    if (dailyMg <= 0) return 100;
    const bioDaysLeft = colony.stores.amount(kind) / dailyMg;
    return Math.max(0, Math.min(100, (bioDaysLeft / this.#scale.fullBioDays) * 100));
  }

  /** One store meter's status, as the colony card shows it (M5-02h). */
  statusOf(colony: Colony, kind: Resource): NeedStatus {
    return this.#status(this.levelOf(colony, kind));
  }

  /** The humidity meter (0..100) of the brood chamber's moisture; 100 without a garden. */
  humidityOf(moisture: number | null): number {
    const { dry, moist } = this.#scale.humidity;
    return moisture === null
      ? 100
      : Math.max(0, Math.min(100, ((moisture - dry) / (moist - dry)) * 100));
  }

  #humidity(moisture: number | null): NeedLevel {
    const level = this.humidityOf(moisture);
    return {
      level,
      status: this.#status(level),
      storeMg: 0,
      fullMg: 0,
      dailyMg: 0,
      bioDaysLeft: Number.POSITIVE_INFINITY,
      moisture,
    };
  }

  #status(level: number): NeedStatus {
    const { lowBelow, criticalBelow } = this.#scale;
    return level < criticalBelow ? 'critical' : level < lowBelow ? 'low' : 'ok';
  }

  #level(colony: Colony, kind: Resource): NeedLevel {
    const level = this.levelOf(colony, kind);
    // What the colony really eats, the resting reserve less (M2-07g); the level stays
    // measured against a working colony's use, so moving the sliders does not move it.
    const use = this.#species.dailyUse(
      colony.population,
      colony.brood,
      kind,
      colony.restingWorkers,
    );
    // What it burns in the cold now (M4-02): the stores last longer.
    const ration = kind === 'water' ? 1 : colony.rationing.food;
    const dailyMg = use * this.#useScale * colony.appetite * ration;
    const storeMg = colony.stores.amount(kind);
    const bioDaysLeft = dailyMg > 0 ? storeMg / dailyMg : Number.POSITIVE_INFINITY;
    const fullMg =
      this.#species.dailyUse(colony.population, colony.brood, kind) * this.#scale.fullBioDays;
    const status = this.#status(level);
    return { level, status, storeMg, fullMg, dailyMg, bioDaysLeft, moisture: null };
  }
}
