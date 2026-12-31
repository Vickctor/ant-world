import { NOTES_BALANCE } from '@content/balance/notes';
import { PREY_BALANCE } from '@content/balance/prey';
import { SPIDER_BALANCE } from '@content/balance/spider';
import { WEATHER_BALANCE } from '@content/balance/weather';
import { WEB_BALANCE } from '@content/balance/web';
import { Shelter } from '@domain/labor/Shelter';
import { DirectiveLens } from '@domain/notes/DirectiveLens';
import { SpiderBite } from '@domain/spider/SpiderBite';
import type { GardenDays } from '@domain/spider/SpiderSystem';
import { ALWAYS_SUMMER } from '@domain/time/Season';
import { WebRoutes } from '@domain/web/WebRoutes';
import { WebSystem } from '@domain/web/WebSystem';
import { REGION_NEST, REGION_PLANT, REGION_SURFACE } from '@domain/world/Region';
import type { ColonyWork } from './colonyWork';
import type { RestoredWorld } from './restoreWorld';

/** The ways the ants walk most: the web spider (M7-06) and the antlion (MV-04) go by them. */
export function antWays(work: ColonyWork): WebRoutes {
  const cellTo = (region: number): number =>
    work.paths.portalBetween(REGION_SURFACE, region)?.here.cell ?? -1;
  return new WebRoutes({
    paths: work.paths,
    surface: work.surface,
    entranceCell: cellTo(REGION_NEST),
    plantCells: work.plants.map((_, k) => cellTo(REGION_PLANT + k)),
  });
}

/** The web spider across the ants' ways (M7-06), by this game's mode. */
export function webSystem(world: RestoredWorld, work: ColonyWork, days: GardenDays): WebSystem {
  const { difficulty, ground, state } = world;
  return new WebSystem({
    seed: state.config.seed,
    days,
    seasons: state.season ?? ALWAYS_SUMMER,
    routes: antWays(work),
    bite: new SpiderBite(difficulty, SPIDER_BALANCE.scaredMs),
    shelter: new Shelter(
      WEATHER_BALANCE.shelter,
      new DirectiveLens(NOTES_BALANCE.shift),
      world.weather,
    ),
    difficulty,
    balance: WEB_BALANCE,
    entrance: ground.blueprint.entrance,
    awayStepMs: PREY_BALANCE.awayStepMs,
  });
}
