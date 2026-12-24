import type { Caste } from '@domain/colony/Ant';
import type { Colony } from '@domain/colony/Colony';
import type { DepartureCause } from '@domain/colony/Departed';
import { MS_PER_DAY } from '@domain/core/units';
import type { MilestoneTracker } from '@domain/progress/MilestoneTracker';
import type { EarnedStamp } from '@domain/progress/Stamp';

/** An ant the colony remembers (the queen, and the ones the player knew), for its closing page. */
export interface RememberedAnt {
  readonly id: number;
  readonly name: string;
  readonly caste: Caste;
  readonly cause: DepartureCause;
}

/** The colony's life in brief (M2-06): the closing page's when it dies out. */
export interface ColonyLifeInfo {
  /** Its name (empty without one), and the day of its life it is on (from 1). */
  readonly name: string;
  readonly day: number;
  readonly peakWorkers: number;
  readonly hatched: number;
  /** No ant is left. */
  readonly ended: boolean;
  /** The queen is gone and no successor can follow her, though ants still live (M10-08). */
  readonly queenless: boolean;
  /** Oldest memory first. */
  readonly remembered: readonly RememberedAnt[];
}

/** The colony's life, as its closing page tells it. */
export function colonyLife(
  colony: Colony,
  name: string,
  bioMs: number,
  queenFinal = false,
): ColonyLifeInfo {
  return {
    name,
    day: Math.floor(bioMs / MS_PER_DAY) + 1,
    peakWorkers: colony.record.peakWorkers,
    hatched: colony.record.hatched,
    ended: colony.population.size === 0,
    queenless:
      queenFinal && !colony.queen && colony.departed.items.some(({ caste }) => caste === 'queen'),
    remembered: colony.departed.items.map(({ id, name: antName, caste, cause }) => ({
      id,
      name: antName,
      caste,
      cause,
    })),
  };
}

/** The colony's stamps (M2-07), as the field journal reads them. */
export interface StampsInfo {
  /** The garden's time the journal began at; null before the colony's first step. */
  readonly sinceWorldMs: number | null;
  /** In the order they were earned. */
  readonly earned: readonly EarnedStamp[];
  /** How many of them the player has not looked at yet. */
  readonly unseen: number;
}

/** The stamps as the port answers them: the same object while nothing changed. */
export class StampAnswers {
  #info: StampsInfo | null = null;

  info(tracker: MilestoneTracker): StampsInfo {
    const last = this.#info;
    if (
      last &&
      last.earned.length === tracker.earned.length &&
      last.unseen === tracker.unseen &&
      last.sinceWorldMs === tracker.sinceWorldMs
    ) {
      return last;
    }
    this.#info = {
      sinceWorldMs: tracker.sinceWorldMs,
      earned: [...tracker.earned],
      unseen: tracker.unseen,
    };
    return this.#info;
  }
}
