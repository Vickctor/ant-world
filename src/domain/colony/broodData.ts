/*
 * The young as plain data (M2-01, M2-02), apart from `Brood` (ADR-0033): their stages, and what
 * the save holds of them.
 */

export const BROOD_STAGES = ['egg', 'larva', 'pupa'] as const;
/** A young ant's stage on its way to a worker (docs/PLAN.md "Életciklus"). */
export type BroodStage = (typeof BROOD_STAGES)[number];

export const STAGE_EGG = 0;
export const STAGE_LARVA = 1;
export const STAGE_PUPA = 2;

/** One cohort as plain data: what the save holds (schema 11; `zone` from schema 12). */
export interface BroodCohortData {
  readonly stage: BroodStage;
  /** Young ants in it; a whole number. */
  readonly count: number;
  /** How far through its stage, 0 … 1. */
  readonly progress: number;
  /** Biological time its first egg was laid (ms). */
  readonly laidAt: number;
  /** The chamber it lies in (Zone.id, M2-02). */
  readonly zone: number;
  /** Its larvae and pupae grow into soldiers (schema 56, M8-01b). */
  readonly soldier: boolean;
}

/** The chamber each stage belongs in (Zone.id), or −1 while the colony has not chosen. */
export type BroodSites = Readonly<Record<BroodStage, number>>;

/** The brood as plain data (schema 11; `sites` from schema 12). */
export interface SavedBrood {
  readonly cohorts: readonly BroodCohortData[];
  /** Eggs owed: the fraction of an egg the queen is part way through (0 … 1). */
  readonly layCredit: number;
  readonly sites: BroodSites;
}

/** No chamber chosen for a stage yet. */
export const NO_SITE = -1;

/** The most chambers the young can lie in (zone ids below it). */
export const MAX_BROOD_ZONES = 256;

/** Throws on a chamber the young cannot lie in. */
export function checkZone(zone: number): void {
  if (!Number.isInteger(zone) || zone < 0 || zone >= MAX_BROOD_ZONES) {
    throw new RangeError(`Bad brood chamber ${zone}`);
  }
}
