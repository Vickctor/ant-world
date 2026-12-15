import type { Caste } from '@domain/colony/Ant';
import type { Colony } from '@domain/colony/Colony';
import type { DepartureCause } from '@domain/colony/Departed';

const MS_PER_DAY = 86_400_000;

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
  /** Oldest memory first. */
  readonly remembered: readonly RememberedAnt[];
}

/** The colony's life, as its closing page tells it. */
export function colonyLife(colony: Colony, name: string, bioMs: number): ColonyLifeInfo {
  return {
    name,
    day: Math.floor(bioMs / MS_PER_DAY) + 1,
    peakWorkers: colony.record.peakWorkers,
    hatched: colony.record.hatched,
    ended: colony.population.size === 0,
    remembered: colony.departed.items.map(({ id, name: antName, caste, cause }) => ({
      id,
      name: antName,
      caste,
      cause,
    })),
  };
}
