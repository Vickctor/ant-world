import type { DifficultyId } from '@domain/difficulty/DifficultyPolicy';
import type { SaveGame } from '@domain/sim/SaveGame';

/** What the saves page tells about a copy, so the player knows which colony it is. */
export interface SaveSummary {
  /** Empty: the colony has no name (a save from before M2-03). */
  readonly colonyName: string;
  readonly difficulty: DifficultyId;
  readonly workers: number;
  /** Eggs, larvae and pupae together. */
  readonly brood: number;
  /** False once the queen is gone. */
  readonly queen: boolean;
}

export function summarizeSave(game: SaveGame): SaveSummary {
  const ants = game.world.colony?.ants ?? [];
  let workers = 0;
  let queen = false;
  for (const ant of ants) {
    if (ant.caste === 'queen') queen = true;
    else workers += 1;
  }
  let brood = 0;
  for (const cohort of game.world.colony?.brood?.cohorts ?? []) brood += cohort.count;
  return {
    colonyName: game.config.colonyName,
    difficulty: game.config.difficulty,
    workers,
    brood,
    queen,
  };
}
