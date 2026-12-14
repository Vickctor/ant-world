import { MORTALITY_BALANCE } from '@content/balance/mortality';
import { TIME_BALANCE } from '@content/balance/time';
import { Ant } from '@domain/colony/Ant';
import { Colony } from '@domain/colony/Colony';
import { LACK_HUNGER, LACK_PROTEIN, LACK_THIRST } from '@domain/colony/Hardship';
import { Population } from '@domain/colony/Population';
import { Queen } from '@domain/colony/Queen';
import { RESOURCES } from '@domain/colony/Stores';
import type { DomainEvent, DomainEventOf, EventSink } from '@domain/core/DomainEvent';
import { type BioMs, bioMs, MS_PER_DAY } from '@domain/core/units';
import { parseSaveGame } from '@domain/sim/parseSaveGame';
import type { SaveGame } from '@domain/sim/SaveGame';
import type { Simulation } from '@domain/sim/Simulation';
import { SaveFormatError } from '@domain/sim/saveFields';
import { REGION_NEST } from '@domain/world/Region';
import { runSteps, saveTestSimulation } from './saveFixtures';
import { MATERIALS } from './soilFixtures';

/** Biological days in a real day at the normal tempo: the mortality balance counts in them. */
export const REAL_DAY = TIME_BALANCE.phases.established.bioScale;

/** `n` biological days as biological time. */
export function bioDays(n: number): BioMs {
  return bioMs(n * MS_PER_DAY);
}

/** An event sink that keeps what it is told, for a test without a rule context. */
export function listener(): EventSink & { readonly told: DomainEvent[] } {
  const told: DomainEvent[] = [];
  return { told, emit: (event) => told.push(event) };
}

/** The ants that died or left, in the order the colony told of them. */
export function departures(told: readonly DomainEvent[]): DomainEventOf<'AntDeparted'>[] {
  return told.filter((event) => event.type === 'AntDeparted');
}

/** Takes everything out of the colony's stores. */
export function emptied(colony: Colony): Colony {
  for (const resource of RESOURCES) {
    colony.stores.withdraw(resource, colony.stores.amount(resource));
  }
  return colony;
}

/**
 * What the eating and drinking rules note before `Privation` runs: the unmet share of the
 * step's need (0 … 1) of each lack; one not given is met.
 */
export function lacking(
  colony: Colony,
  short: { readonly hunger?: number; readonly thirst?: number; readonly protein?: number },
): void {
  colony.hardship.short[LACK_HUNGER] = short.hunger ?? 0;
  colony.hardship.short[LACK_THIRST] = short.thirst ?? 0;
  colony.hardship.short[LACK_PROTEIN] = short.protein ?? 0;
}

/**
 * A colony with empty stores: a queen (id 1) and a worker for each age in `workerAgeDays`
 * (ids from 2, in that order), the ages in days at biological time 0.
 */
export function colonyOfAges(workerAgeDays: readonly number[], queenAgeDays = 400): Colony {
  const population = new Population();
  population.add(new Queen(population.takeId(), bioDays(-queenAgeDays), 'Napfény', 1));
  workerAgeDays.forEach((age, k) => {
    population.add(new Ant(population.takeId(), 'worker', bioDays(-age), `Morzsa ${k + 1}`));
  });
  return new Colony(population);
}

/** The colony's workers, the oldest first: the order hunger and thirst take them in. */
export function oldestFirst(colony: Colony): Ant[] {
  return colony.population.agents
    .filter((ant) => ant.caste === 'worker')
    .sort((a, b) => a.bornAt - b.bornAt || a.id - b.id);
}

/** What the game with losses holds, for the assertions. */
export interface GameWithLosses {
  readonly simulation: Simulation;
  /** The worker the player knew that died of hunger: its body lies in the nest. */
  readonly knownDeadId: number;
  /** A worker nobody knew that died of thirst: its body is not laid down yet. */
  readonly unknownDeadId: number;
  /** A worker with a life story, and one on its way out of the garden. */
  readonly busyId: number;
  readonly leavingId: number;
}

/**
 * A running game (`saveTestSimulation`) whose colony has everything schema 14 saves: a body
 * laid in the nest and one not laid down yet, a remembered ant, hardship clocks and credits, an
 * ant with a life story, one that is leaving, and a weakened queen.
 */
export function gameWithLosses(seed = 11): GameWithLosses {
  const simulation = saveTestSimulation({ seed });
  runSteps(simulation, 60);
  const colony = simulation.colony;
  if (!colony) throw new Error('a colony expected');
  const now = simulation.clock.bioMs;
  const [known, unknown, busy, leaving] = oldestFirst(colony);
  if (!known || !unknown || !busy || !leaving) throw new Error('four workers expected');
  const mass = MORTALITY_BALANCE.corpses.massMg.worker;
  const nobody = listener();

  known.meet();
  known.life.did('feedings', now / 2);
  colony.lose(known, 'hunger', now, mass, nobody);
  colony.corpses.place(known.id, REGION_NEST, 12, [4, -30, 6, 0, 0.6, 0, 0.8]);
  colony.lose(unknown, 'thirst', now, mass, nobody);

  busy.life.outside(90_000, now / 4);
  busy.life.did('loads', now / 3);
  busy.life.did('loads', now / 2);
  busy.life.did('milkings', now / 2);
  busy.life.did('cleanings', now);
  leaving.takeLeave();
  colony.queen?.strain(-0.375);

  const { hardship } = colony;
  hardship.days[LACK_HUNGER] = 3.5;
  hardship.days[LACK_THIRST] = 1.25;
  hardship.days[LACK_PROTEIN] = 0.5;
  hardship.deaths[LACK_HUNGER] = 0.25;
  hardship.deaths[LACK_THIRST] = 0.75;
  hardship.broodMeals = 0.625;
  return {
    simulation,
    knownDeadId: known.id,
    unknownDeadId: unknown.id,
    busyId: busy.id,
    leavingId: leaving.id,
  };
}

/** Replaces the value at a dotted path (array indices included) inside plain data. */
export function changeAt(data: unknown, path: string, change: (old: unknown) => unknown): void {
  const keys = path.split('.');
  const last = keys.pop() ?? '';
  let node = data as Record<string, unknown>;
  for (const key of keys) {
    node = node[key] as Record<string, unknown>;
  }
  node[last] = change(node[last]);
}

/**
 * The field the schema check names when it refuses `save` with the value at `field` changed;
 * null when it accepts it. Any other error is thrown on.
 */
export function refusedField(
  save: SaveGame,
  field: string,
  change: (old: unknown) => unknown,
): string | null {
  const changed: unknown = structuredClone(save);
  changeAt(changed, field, change);
  try {
    parseSaveGame(changed, MATERIALS);
  } catch (error) {
    if (error instanceof SaveFormatError) return error.path;
    throw error;
  }
  return null;
}
