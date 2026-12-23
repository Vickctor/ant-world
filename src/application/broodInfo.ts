import type { BroodStage } from '@domain/colony/Brood';
import type { LayingPace, RearingDirection } from '@domain/colony/Rearing';
import type { LayingFactors } from '@domain/rules/QueenLaying';

/** One cohort of the young, as plain data (M2-01). */
export interface BroodCohortInfo {
  readonly stage: BroodStage;
  readonly count: number;
  /** How far through its stage, 0 … 1 (a larva grows with it). */
  readonly progress: number;
  /** The chamber it lies in (Zone.id, M2-02). */
  readonly zone: number;
  /** It grows into soldiers (M8-01b): bigger larvae and pupae. */
  readonly soldier: boolean;
}

/** The raising of soldiers (M8-01b, ADR-0110). */
export interface SoldiersInfo {
  /** What the player asked for, and the level of the upgrade it takes (0: not made). */
  readonly direction: RearingDirection;
  readonly level: number;
  /** Soldiers in the colony, and young ones settled to be. */
  readonly grown: number;
  readonly raising: number;
  /** When the first of those hatches (biological days); null without any. */
  readonly firstBioDays: number | null;
  /** How far the protein and the nurses' care reach for it, 0 … 1 each. */
  readonly protein: number;
  readonly care: number;
}

/** A brood chamber (M2-02): its zone, depth below the ground (mm) and soil moisture now. */
export interface BroodChamberInfo {
  readonly zone: number;
  readonly depthMm: number;
  /** 0 … 1; null without a garden. */
  readonly moisture: number | null;
}

/** The colony's young and the queen's laying (M2-01, ADR-0031). */
export interface BroodInfo {
  /** Grows whenever a cohort comes, goes, grows or moves on (the view rebuilds then). */
  readonly version: number;
  readonly eggs: number;
  readonly larvae: number;
  readonly pupae: number;
  /** Oldest first. */
  readonly cohorts: readonly BroodCohortInfo[];
  /** The laying of the last economy step and what it is made of. */
  readonly laying: Readonly<LayingFactors>;
  /** The pace the player asked of her (M8-01a). */
  readonly pace: LayingPace;
  readonly soldiers: SoldiersInfo;
  /** The brood chamber's warmth (relative to the reference) and the larvae's share of food. */
  readonly warmth: number;
  readonly fed: number;
  /**
   * The colony's adults now, and how many of them its nest has room for (M2-07, M3-02c); the
   * room is 0 where the young have no rules (the measurement scene).
   */
  readonly ants: number;
  readonly room: number;
  /** Nurses at work and those wanted, and how well they keep up, 0 … 1 (M2-02). */
  readonly nurses: number;
  readonly nursesWanted: number;
  readonly care: number;
  /** The chamber each stage belongs in (Zone.id), −1 before the colony chose. */
  readonly sites: Readonly<Record<BroodStage, number>>;
  /** The brood chambers, shallowest first. */
  readonly chambers: readonly BroodChamberInfo[];
}
