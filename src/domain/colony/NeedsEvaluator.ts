import type { SpeciesProfile } from '../species/SpeciesProfile';
import type { Colony } from './Colony';
import type { Resource } from './Stores';

export const NEED_KINDS = ['sugar', 'protein'] as const;
/**
 * The colony's meters (docs/PLAN.md "A kolónia állapota"). Sugar and protein now (M1-04);
 * water and humidity join with the weather (M1-09), cleanliness with the waste (M1-10).
 */
export type NeedKind = (typeof NEED_KINDS)[number] & Resource;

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
}

/** One meter, worked out from the stores. */
export interface NeedLevel {
  /** 0..100: how much of `fullBioDays` the store covers. */
  readonly level: number;
  readonly status: NeedStatus;
  readonly storeMg: number;
  /** What the colony uses per biological day now. */
  readonly dailyMg: number;
  /** Biological days the store lasts at today's use; Infinity when nothing uses it. */
  readonly bioDaysLeft: number;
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

  constructor(species: SpeciesProfile, scale: NeedsScale) {
    this.#species = species;
    this.#scale = scale;
  }

  evaluate(colony: Colony): NeedsReport {
    return { sugar: this.#level(colony, 'sugar'), protein: this.#level(colony, 'protein') };
  }

  /** One meter's level (0..100), without building the report (the ants' work asks often). */
  levelOf(colony: Colony, kind: NeedKind): number {
    const dailyMg = this.#species.colonyNeed(colony.population, kind);
    if (dailyMg <= 0) return 100;
    const bioDaysLeft = colony.stores.amount(kind) / dailyMg;
    return Math.max(0, Math.min(100, (bioDaysLeft / this.#scale.fullBioDays) * 100));
  }

  #level(colony: Colony, kind: NeedKind): NeedLevel {
    const dailyMg = this.#species.colonyNeed(colony.population, kind);
    const storeMg = colony.stores.amount(kind);
    const bioDaysLeft = dailyMg > 0 ? storeMg / dailyMg : Number.POSITIVE_INFINITY;
    const { fullBioDays, lowBelow, criticalBelow } = this.#scale;
    const level = Math.max(0, Math.min(100, (bioDaysLeft / fullBioDays) * 100));
    const status: NeedStatus = level < criticalBelow ? 'critical' : level < lowBelow ? 'low' : 'ok';
    return { level, status, storeMg, dailyMg, bioDaysLeft };
  }
}
