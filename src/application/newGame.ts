import { ANT_NAME_MAX_LENGTH, isAntName } from '@domain/colony/Ant';
import {
  DIFFICULTY_IDS,
  type DifficultyId,
  isDifficultyId,
} from '@domain/difficulty/DifficultyPolicy';
import { COLONY_NAME_MAX_LENGTH, isColonyName } from '@domain/sim/GameConfig';

export type { DifficultyId };
export { ANT_NAME_MAX_LENGTH, COLONY_NAME_MAX_LENGTH, DIFFICULTY_IDS, isAntName, isColonyName };

/** What the new-game dialog decides (M2-03): the names and the colony's mode, for its whole life. */
export interface NewGameChoice {
  readonly colonyName: string;
  readonly queenName: string;
  readonly difficulty: DifficultyId;
}

/** Offers a kind name; each call may give another. */
export interface NameOffers {
  colony(): string;
  queen(): string;
}

/** Whether `raw` is a choice the game can start from (it may come from outside: a stored note). */
export function isNewGameChoice(raw: unknown): raw is NewGameChoice {
  if (typeof raw !== 'object' || raw === null) return false;
  const { colonyName, queenName, difficulty } = raw as Record<string, unknown>;
  return (
    typeof colonyName === 'string' &&
    isColonyName(colonyName) &&
    typeof queenName === 'string' &&
    isAntName(queenName) &&
    isDifficultyId(difficulty)
  );
}
