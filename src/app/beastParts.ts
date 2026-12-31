import { AMBUSH_SCARED_MS, ANTLION_BALANCE } from '@content/balance/ambush';
import { LADYBIRD_BALANCE } from '@content/balance/ladybird';
import { NOTES_BALANCE } from '@content/balance/notes';
import { PREY_BALANCE } from '@content/balance/prey';
import { WEATHER_BALANCE } from '@content/balance/weather';
import { AmbushSystem } from '@domain/ambush/AmbushSystem';
import { AntlionHabit } from '@domain/ambush/AntlionHabit';
import { ambushCommandHandlers } from '@domain/ambush/ambushCommandHandlers';
import { Shelter } from '@domain/labor/Shelter';
import { LadybirdSystem } from '@domain/ladybird/LadybirdSystem';
import { ladybirdCommandHandlers } from '@domain/ladybird/ladybirdCommandHandlers';
import { DirectiveLens } from '@domain/notes/DirectiveLens';
import type { SimSystem } from '@domain/sim/SimSystem';
import type { GardenDays } from '@domain/spider/SpiderSystem';
import { ALWAYS_SUMMER } from '@domain/time/Season';
import type { ColonyWork } from './colonyWork';
import { looseSoil } from './looseSoil';
import type { RestoredWorld } from './restoreWorld';
import { antWays } from './webParts';

/** The forest's beasts that the colony has to do with (MV-04): their rules and commands. */
export interface BeastParts {
  readonly systems: readonly SimSystem[];
  readonly commands: ReturnType<typeof ambushCommandHandlers> &
    ReturnType<typeof ladybirdCommandHandlers>;
}

export function beastParts(world: RestoredWorld, work: ColonyWork, days: GardenDays): BeastParts {
  const { difficulty, ground, state, weather } = world;
  const { seed } = state.config;
  const seasons = state.season ?? ALWAYS_SUMMER;
  const { awayStepMs } = PREY_BALANCE;
  const antlion = new AntlionHabit({
    ...{ seed, seasons, routes: antWays(work), balance: ANTLION_BALANCE },
    entrance: ground.blueprint.entrance,
    isLoose: looseSoil(ground),
  });
  const ambushes = new AmbushSystem({
    ...{ seed, difficulty, awayStepMs, habits: [antlion], scaredMs: AMBUSH_SCARED_MS },
    shelter: new Shelter(WEATHER_BALANCE.shelter, new DirectiveLens(NOTES_BALANCE.shift), weather),
  });
  const { plants } = ground.blueprint;
  const ladybirds = new LadybirdSystem({
    ...{ seed, days, seasons, plants, balance: LADYBIRD_BALANCE, awayStepMs },
  });
  return {
    systems: [ambushes, ladybirds],
    commands: { ...ambushCommandHandlers(ambushes), ...ladybirdCommandHandlers(ladybirds) },
  };
}
