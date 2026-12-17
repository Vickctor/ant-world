import { ANT_NAME_MAX_LENGTH, isAntName } from '@domain/colony/Ant';
import {
  DIFFICULTY_IDS,
  type DifficultyId,
  isDifficultyId,
} from '@domain/difficulty/DifficultyPolicy';
import { COLONY_NAME_MAX_LENGTH, isColonyName } from '@domain/sim/GameConfig';
import { CALENDAR_MODES, type CalendarMode } from '@domain/time/SeasonClock';

export type { CalendarMode, DifficultyId };
export {
  ANT_NAME_MAX_LENGTH,
  CALENDAR_MODES,
  COLONY_NAME_MAX_LENGTH,
  DIFFICULTY_IDS,
  isAntName,
  isColonyName,
};

/** What the new-game dialog decides (M2-03): the names and the colony's mode, for its whole life. */
export interface NewGameChoice {
  readonly colonyName: string;
  readonly queenName: string;
  readonly difficulty: DifficultyId;
  /** How the colony's year passes (M4-01); a request kept from before it, the garden year. */
  readonly year?: CalendarMode;
}

/** Offers a kind name; each call may give another. */
export interface NameOffers {
  colony(): string;
  queen(): string;
}

/** Whether `raw` is a choice the game can start from (it may come from outside: a stored note). */
export function isNewGameChoice(raw: unknown): raw is NewGameChoice {
  if (typeof raw !== 'object' || raw === null) return false;
  const { colonyName, queenName, difficulty, year } = raw as Record<string, unknown>;
  return (
    (year === undefined || CALENDAR_MODES.some((mode) => mode === year)) &&
    typeof colonyName === 'string' &&
    isColonyName(colonyName) &&
    typeof queenName === 'string' &&
    isAntName(queenName) &&
    isDifficultyId(difficulty)
  );
}
