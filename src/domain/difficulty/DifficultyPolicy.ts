export const DIFFICULTY_IDS = ['kid', 'normal', 'realistic'] as const;
/** The three modes a game is played in (docs/PLAN.md "Nehézségi módok"), chosen at its start. */
export type DifficultyId = (typeof DIFFICULTY_IDS)[number];

export function isDifficultyId(value: unknown): value is DifficultyId {
  return DIFFICULTY_IDS.includes(value as DifficultyId);
}

/** What a very old ant does: it dies in the nest, or walks away from the garden (kid mode). */
export type OldAgeEnd = 'death' | 'farewell';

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
  /** The time the colony bears an empty store before the first death, against the balance's. */
  readonly graceScale: number;
  /** How fast the workers then die, against the balance's rate. */
  readonly deathRateScale: number;
  /** Workers that hold on whatever happens, so the colony can always recover; 0: it can die out. */
  readonly lastWorkers: number;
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
  readonly graceScale: number;
  readonly deathRateScale: number;
  readonly lastWorkers: number;

  constructor(data: DifficultyData) {
    if (!(data.consumptionScale > 0)) throw new RangeError(`${data.id}: bad consumption scale`);
    if (!(data.graceScale > 0)) throw new RangeError(`${data.id}: bad grace scale`);
    if (!(data.deathRateScale >= 0)) throw new RangeError(`${data.id}: bad death rate scale`);
    if (!Number.isInteger(data.lastWorkers) || data.lastWorkers < 0) {
      throw new RangeError(`${data.id}: bad last workers`);
    }
    if (data.queenDies && !data.queenWeakens) {
      throw new RangeError(`${data.id}: a queen that can die weakens first`);
    }
    this.id = data.id;
    this.consumptionScale = data.consumptionScale;
    this.oldAge = data.oldAge;
    this.privationKills = data.privationKills;
    this.queenWeakens = data.queenWeakens;
    this.queenDies = data.queenDies;
    this.graceScale = data.graceScale;
    this.deathRateScale = data.deathRateScale;
    this.lastWorkers = data.lastWorkers;
  }

  /** Whether the last workers are spared: with only `workers` left, none of them dies or leaves. */
  spares(workers: number): boolean {
    return workers <= this.lastWorkers;
  }
}
