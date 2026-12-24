import type { Rng } from '../core/Rng';
import { type BioMs, bioMs, MS_PER_DAY, mg } from '../core/units';
import type { SpeciesProfile } from '../species/SpeciesProfile';
import { Ant } from './Ant';
import { STAGE_EGG, STAGE_LARVA, STAGE_PUPA } from './Brood';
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
  /** The young already in the nest (M2-09): a summer colony has every stage at once. */
  readonly brood?: readonly StartingBrood[];
}

/** A cohort of a new colony's young: so many, laid so long ago, so far through its stage. */
export interface StartingBrood {
  readonly stage: 'egg' | 'larva' | 'pupa';
  readonly count: number;
  readonly ageDays: number;
  readonly progress: number;
}

const STAGES = { egg: STAGE_EGG, larva: STAGE_LARVA, pupa: STAGE_PUPA } as const;

/**
 * An established colony's start (M1-02): a queen in the brood chamber and her workers, of
 * mixed ages, each with a name, and food stored for `reserveBioDays` of their use (M1-04).
 * The queen gets the first id, and her young lie in the brood chamber (M2-09). Until the
 * founding (M4) every new game starts this way.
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
  for (const young of settings.brood ?? []) addYoung(colony, young, broodChamber, now);
  // A debug crowd keeps its size without the growth levels it skipped (MJ-02).
  colony.growth.settle(population.size + colony.brood.total);
  stockReserve(colony, species, settings.reserveBioDays);
  return colony;
}

function addYoung(colony: Colony, young: StartingBrood, chamber: number, now: BioMs): void {
  const { brood } = colony;
  const stage = STAGES[young.stage];
  const laidAt = now - young.ageDays * MS_PER_DAY;
  if (!brood.add(stage, young.count, laidAt, chamber)) return;
  for (let k = 0; k < brood.size; k++) {
    if (brood.stageAt(k) === stage && brood.laidAtOf(k) === laidAt)
      brood.setProgress(k, young.progress);
  }
}

/**
 * Puts `bioDays` of the colony's use of every resource into its stores, its young's included
 * (M2-09): the starting reserve of a new colony, and of a colony from a save made before the
 * stores (M1-04). A full meter either way.
 */
export function stockReserve(
  colony: Colony,
  species: SpeciesProfile,
  bioDays: number,
  resources: readonly Resource[] = RESOURCES,
): void {
  for (const resource of resources) {
    const daily = species.dailyUse(colony.population, colony.brood, resource);
    colony.stores.deposit(resource, mg(daily * bioDays));
  }
}
