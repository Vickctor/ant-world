import { MS_PER_HOUR } from '../core/units';
import type { ForagingRules } from '../world/ForageGrounds';

export const DIFFICULTY_IDS = ['kid', 'normal', 'realistic'] as const;
/** The three modes a game is played in (docs/PLAN.md "Nehézségi módok"), chosen at its start. */
export type DifficultyId = (typeof DIFFICULTY_IDS)[number];

export function isDifficultyId(value: unknown): value is DifficultyId {
  return DIFFICULTY_IDS.includes(value as DifficultyId);
}

/** What a very old ant does: it dies in the nest, or walks away from the garden (kid mode). */
export type OldAgeEnd = 'death' | 'farewell';

/**
 * How a queen's laying falls with age (M2-07d, ADR-0044), in biological days: 1 until
 * `declineFromDays`, then evenly down to `floor` at `declineToDays`, and there it stays.
 */
export interface QueenAgeing {
  readonly declineFromDays: number;
  readonly declineToDays: number;
  readonly floor: number;
}

/** A mode as numbers (content/balance/difficulty.ts); the policy checks and serves them. */
export interface DifficultyData {
  readonly id: DifficultyId;
  /** What the colony eats and drinks, against the species' real use. */
  readonly consumptionScale: number;
  readonly oldAge: OldAgeEnd;
  /** Whether hunger and thirst kill, and the hungry workers eat the young. */
  readonly privationKills: boolean;
  /** Whether a starving queen weakens (lays less), and whether she can die of it. */
  readonly queenWeakens: boolean;
  readonly queenDies: boolean;
  /** Whether the colony raises a new queen after one lost to hunger, water or a spider (M10-08). */
  readonly queenSucceeds: boolean;
  /** The time the colony bears an empty store before the first death, against the balance's. */
  readonly graceScale: number;
  /** How fast the workers then die, against the balance's rate. */
  readonly deathRateScale: number;
  /** Whether a hunt kills (MS-09); where not, a hurt ant goes home to rest. */
  readonly huntKills: boolean;
  /** Whether the cold kills eggs and pupae (M4-02); where not, every stage waits for warmth. */
  readonly coldKillsBrood: boolean;
  /** How dear the fights are, against the balance's. */
  readonly huntToll: number;
  /** Workers that hold on whatever happens, so the colony can always recover; 0: it can die out. */
  readonly lastWorkers: number;
  /**
   * How much of an absence the colony lives through (M2-05, ADR-0037), in hours; beyond it the
   * colony rests. Null: all of it.
   */
  readonly maxAwayHours: number | null;
  /**
   * The queen's ageing (M2-07d, ADR-0044): a visible decline the owner chose for the gentler
   * modes; null keeps the species' sourced curve (realistic mode).
   */
  readonly queenAgeing: QueenAgeing | null;
  /** How gathering exhausts the forest, and how much comes by itself (MJ-01). */
  readonly foraging: ForagingRules;
  /** The share of its workers an absence may cost the colony at most (MJ-01); null: all. */
  readonly maxAwayLoss: number | null;
  /** Whether the colony has to grow up level by level (MJ-02). */
  readonly growthLevels: boolean;
}

/**
 * A difficulty mode (docs/ARCHITECTURE.md "Stratégiák"): how gently the rules treat the
 * colony. The rules ask the policy; a new mode is a new data entry, not a branch in a rule.
 * Fixed for a game's whole life (M2-03).
 */
export class DifficultyPolicy implements DifficultyData {
  readonly id: DifficultyId;
  readonly consumptionScale: number;
  readonly oldAge: OldAgeEnd;
  readonly privationKills: boolean;
  readonly queenWeakens: boolean;
  readonly queenDies: boolean;
  /** Whether the colony raises a new queen after one lost to hunger, water or a spider (M10-08). */
  readonly queenSucceeds: boolean;
  readonly graceScale: number;
  readonly deathRateScale: number;
  readonly huntKills: boolean;
  readonly coldKillsBrood: boolean;
  readonly huntToll: number;
  readonly lastWorkers: number;
  readonly maxAwayHours: number | null;
  readonly queenAgeing: QueenAgeing | null;
  readonly foraging: ForagingRules;
  readonly maxAwayLoss: number | null;
  readonly growthLevels: boolean;

  constructor(data: DifficultyData) {
    if (!(data.consumptionScale > 0)) throw new RangeError(`${data.id}: bad consumption scale`);
    if (!(data.graceScale > 0)) throw new RangeError(`${data.id}: bad grace scale`);
    if (!(data.deathRateScale >= 0)) throw new RangeError(`${data.id}: bad death rate scale`);
    if (!(data.huntToll >= 0)) throw new RangeError(`${data.id}: bad hunt toll`);
    if (!Number.isInteger(data.lastWorkers) || data.lastWorkers < 0) {
      throw new RangeError(`${data.id}: bad last workers`);
    }
    if (data.maxAwayHours !== null && !(data.maxAwayHours > 0)) {
      throw new RangeError(`${data.id}: bad absence cap`);
    }
    if (data.queenDies && !data.queenWeakens) {
      throw new RangeError(`${data.id}: a queen that can die weakens first`);
    }
    if (!(data.foraging.wear >= 0 && data.foraging.scattered >= 0)) {
      throw new RangeError(`${data.id}: bad foraging`);
    }
    this.foraging = data.foraging;
    this.maxAwayLoss = data.maxAwayLoss;
    this.growthLevels = data.growthLevels;
    this.id = data.id;
    this.consumptionScale = data.consumptionScale;
    this.oldAge = data.oldAge;
    this.privationKills = data.privationKills;
    this.queenWeakens = data.queenWeakens;
    this.queenDies = data.queenDies;
    this.queenSucceeds = data.queenSucceeds;
    this.graceScale = data.graceScale;
    this.deathRateScale = data.deathRateScale;
    this.huntKills = data.huntKills;
    this.coldKillsBrood = data.coldKillsBrood;
    this.huntToll = data.huntToll;
    this.lastWorkers = data.lastWorkers;
    this.maxAwayHours = data.maxAwayHours;
    this.queenAgeing = checkedAgeing(data);
  }

  /** The longest absence the colony lives through (ms; M2-05), or null: all of it. */
  get maxAwayMs(): number | null {
    return this.maxAwayHours === null ? null : this.maxAwayHours * MS_PER_HOUR;
  }

  /**
   * Whether the last workers are spared: with only `workers` left, none of them dies or leaves.
   * `held`: how many hold on through this absence (`Colony.heldWorkers`).
   */
  spares(workers: number, held = 0): boolean {
    return workers <= Math.max(this.lastWorkers, held);
  }

  /** How many of `workers` hold on through an absence that begins now (MJ-01). */
  heldThroughAbsence(workers: number): number {
    return this.maxAwayLoss === null ? 0 : Math.ceil(workers * (1 - this.maxAwayLoss));
  }
}

/** The mode's queen ageing, or an error naming what is wrong with it. */
function checkedAgeing(data: DifficultyData): QueenAgeing | null {
  const ageing = data.queenAgeing;
  if (ageing === null) return null;
  const { declineFromDays: from, declineToDays: to, floor } = ageing;
  if (!(from >= 0 && to > from && floor > 0 && floor <= 1)) {
    throw new RangeError(`${data.id}: bad queen ageing`);
  }
  return ageing;
}
