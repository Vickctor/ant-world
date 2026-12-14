import type { Rng } from '../core/Rng';
import { type BioMs, bioMs, MS_PER_DAY, mg } from '../core/units';
import type { SpeciesProfile } from '../species/SpeciesProfile';
import { Ant } from './Ant';
import { Colony } from './Colony';
import type { NameGenerator } from './NameGenerator';
import { Population } from './Population';
import { Queen } from './Queen';
import { RESOURCES, type Resource } from './Stores';

/** The colony a new game starts with (src/content/balance/colony.ts). */
export interface StartingColonySettings {
  readonly workers: number;
  /** Ages are drawn evenly from these ranges (days). */
  readonly workerAgeDays: readonly [number, number];
  readonly queenAgeDays: readonly [number, number];
  /** The stores last this many biological days of the colony's use (M1-04). */
  readonly reserveBioDays: number;
}

/**
 * An established colony's start (M1-02): a queen in the brood chamber and her workers, of
 * mixed ages, each with a name, and food stored for `reserveBioDays` of their use (M1-04).
 * The queen gets the first id. Until the founding (M4) every new game starts this way.
 */
export function startingColony(
  settings: StartingColonySettings,
  broodChamber: number,
  now: BioMs,
  names: NameGenerator,
  rng: Rng,
  species: SpeciesProfile,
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
  const colony = new Colony(population);
  stockReserve(colony, species, settings.reserveBioDays);
  return colony;
}

/**
 * Puts `bioDays` of the colony's use of every resource into its stores: the starting
 * reserve of a new colony, and of a colony from a save made before the stores (M1-04).
 */
export function stockReserve(
  colony: Colony,
  species: SpeciesProfile,
  bioDays: number,
  resources: readonly Resource[] = RESOURCES,
): void {
  for (const resource of resources) {
    colony.stores.deposit(resource, mg(species.colonyNeed(colony.population, resource) * bioDays));
  }
}
