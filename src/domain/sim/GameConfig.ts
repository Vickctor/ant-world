import type { DifficultyId } from '../difficulty/DifficultyPolicy';
import type { NestStart } from '../nest/NestStart';

/**
 * What a game is started with and keeps for its whole life: the new-game dialog sets it
 * (M2-03, ADR-0035). The species joins it with the second species.
 */
export interface GameConfig {
  /** The root of every random stream (ADR-0009). */
  readonly seed: number;
  /** How hard the colony's life is; it cannot be changed later. */
  readonly difficulty: DifficultyId;
  /** The colony's name, as the player gave it; empty when it has none (an older save). */
  readonly colonyName: string;
  /** How its nest began (M3-04): fresh soil, or ready dug (every save before schema 42). */
  readonly nest: NestStart;
}

/** Longest name a colony can carry. */
export const COLONY_NAME_MAX_LENGTH = 32;

/** Whether `name` can be a colony's name: trimmed, not too long; empty means it has none. */
export function isColonyName(name: string): boolean {
  return name.length <= COLONY_NAME_MAX_LENGTH && name === name.trim();
}
