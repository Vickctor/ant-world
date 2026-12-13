import type { Rng } from '../core/Rng';
import { type BioMs, bioMs, MS_PER_DAY } from '../core/units';
import { Ant } from './Ant';
import { Colony } from './Colony';
import type { NameGenerator } from './NameGenerator';
import { Population } from './Population';
import { Queen } from './Queen';

/** The colony a new game starts with (src/content/balance/colony.ts). */
export interface StartingColonySettings {
  readonly workers: number;
  /** Ages are drawn evenly from these ranges (days). */
  readonly workerAgeDays: readonly [number, number];
  readonly queenAgeDays: readonly [number, number];
}

/**
 * An established colony's start (M1-02): a queen in the brood chamber and her workers, of
 * mixed ages, each with a name. The queen gets the first id. Until the founding (M4) every new
 * game starts this way.
 */
export function startingColony(
  settings: StartingColonySettings,
  broodChamber: number,
  now: BioMs,
  names: NameGenerator,
  rng: Rng,
): Colony {
  const population = new Population();
  const bornAt = (range: readonly [number, number]) =>
    bioMs(now - (range[0] + (range[1] - range[0]) * rng.float()) * MS_PER_DAY);
  population.add(
    new Queen(
      population.takeId(),
      bornAt(settings.queenAgeDays),
      names.queen(population),
      broodChamber,
    ),
  );
  for (let i = 0; i < settings.workers; i++) {
    population.add(
      new Ant(
        population.takeId(),
        'worker',
        bornAt(settings.workerAgeDays),
        names.worker(population),
      ),
    );
  }
  return new Colony(population);
}
