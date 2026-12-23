import { NEEDS_BALANCE } from '@content/balance/needs';
import { NOTES_BALANCE } from '@content/balance/notes';
import { WEATHER_BALANCE } from '@content/balance/weather';
import { Weather, type WeatherKind } from '@domain/climate/Weather';
import { NeedsEvaluator } from '@domain/colony/NeedsEvaluator';
import { mg } from '@domain/core/units';
import { WorkShares } from '@domain/labor/WorkShares';
import { NoteOccasions } from '@domain/notes/NoteOccasions';
import { TemporaryDirectives } from '@domain/notes/TemporaryDirectives';
import type { SimState } from '@domain/sim/SimState';
import { gameChain } from './climateFixtures';
import { testColony } from './colonyFixtures';
import { SPECIES } from './ruleFixtures';
import { outsideSplit } from './shares';
import { createState } from './testSimulation';

export const HOUR = WEATHER_BALANCE.slotMs;
/** The garden hour the note tests play in. */
export const SLOT = 1_000;

/** A garden at half past `SLOT`, its weather `kind` now and `coming` from the next hour on. */
export function noteState(
  options: { kind?: WeatherKind; coming?: WeatherKind | null; workers?: number } = {},
): SimState {
  const state: SimState = {
    ...createState(),
    colony: testColony(1, 1, options.workers ?? 12),
    shares: new WorkShares(outsideSplit(40, 40, 20)),
    temporary: new TemporaryDirectives(null),
    squads: null,
    prey: null,
    weather: new Weather(
      {
        slot: SLOT,
        kind: options.kind ?? 'clear',
        since: 0,
        history: [options.kind ?? 'clear'],
        forced: options.coming ?? null,
        storm: null,
      },
      WEATHER_BALANCE.historySlots,
    ),
  };
  at(state, SLOT * HOUR + HOUR / 2);
  return state;
}

/** Sets the garden time to `worldMs`. */
export function at(state: SimState, worldMs: number): void {
  state.clock.restore({ tick: 0, simMs: 0, bioMs: 0, wallMs: 0, worldMs });
}

export const NEEDS = new NeedsEvaluator(SPECIES, NEEDS_BALANCE);

/** The model's occasions on the game's numbers, seed 1. */
export function noteOccasions(): NoteOccasions {
  return new NoteOccasions(
    {
      rainWithinHours: NOTES_BALANCE.rain.withinHours,
      proteinRecoverAt: NOTES_BALANCE.protein.recoverAt,
      wasteRecoverAt: NOTES_BALANCE.waste.recoverAt,
      shelter: WEATHER_BALANCE.shelter,
      weatherSlotMs: WEATHER_BALANCE.slotMs,
    },
    gameChain(1),
    NEEDS,
  );
}

/** Sets the colony's protein store so its meter reads `level`. */
export function proteinTo(state: SimState, level: number): void {
  const colony = state.colony;
  if (!colony) throw new Error('a colony');
  const dailyMg = SPECIES.dailyUse(colony.population, colony.brood, 'protein');
  colony.stores.withdraw('protein', colony.stores.amount('protein'));
  colony.stores.deposit('protein', mg((level / 100) * NEEDS_BALANCE.fullBioDays * dailyMg));
}

/** Litters the nest so its cleanliness meter reads about `level`. */
export function cleanlinessTo(state: SimState, level: number): void {
  const colony = state.colony;
  if (!colony) throw new Error('a colony');
  const dirtyMg = NEEDS_BALANCE.cleanliness.dirtyMgPerAnt * colony.population.agents.length;
  colony.waste.take(colony.waste.nestMg);
  colony.waste.add(dirtyMg * (1 - level / 100) - colony.corpses.nestMg);
}
