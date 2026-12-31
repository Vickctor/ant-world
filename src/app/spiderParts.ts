import { NOTES_BALANCE } from '@content/balance/notes';
import { PREY_BALANCE } from '@content/balance/prey';
import { SPIDER_BALANCE } from '@content/balance/spider';
import { WEATHER_BALANCE } from '@content/balance/weather';
import type { BirdVisits } from '@domain/bird/BirdVisits';
import { Shelter } from '@domain/labor/Shelter';
import { DirectiveLens } from '@domain/notes/DirectiveLens';
import type { PreyMotion } from '@domain/prey/PreyMotion';
import type { PreyVisits } from '@domain/prey/PreyVisits';
import { LoneAnts } from '@domain/spider/LoneAnts';
import { SpiderBite } from '@domain/spider/SpiderBite';
import { type GardenDays, SpiderSystem } from '@domain/spider/SpiderSystem';
import { SpiderVisits } from '@domain/spider/SpiderVisits';
import type { ColonyWork } from './colonyWork';
import type { RestoredWorld } from './restoreWorld';

/** The wandering spider's hunt for the ants (MS-11), by this game's mode. */
export function spiderSystem(
  world: RestoredWorld,
  work: ColonyWork,
  walks: {
    readonly motion: PreyMotion;
    readonly visits: PreyVisits;
    readonly days: GardenDays;
    readonly birds: BirdVisits;
  },
): SpiderSystem {
  const { difficulty, ground } = world;
  const { entrance } = ground.blueprint;
  return new SpiderSystem({
    visits: new SpiderVisits(world.state.config.seed, walks.visits, SPIDER_BALANCE),
    motion: walks.motion,
    lone: new LoneAnts(work.labor, entrance, PREY_BALANCE.ground.entranceClearMm, SPIDER_BALANCE),
    bite: new SpiderBite(difficulty, SPIDER_BALANCE.scaredMs),
    days: walks.days,
    birds: walks.birds,
    shelter: new Shelter(
      WEATHER_BALANCE.shelter,
      new DirectiveLens(NOTES_BALANCE.shift),
      world.weather,
    ),
    difficulty,
    balance: SPIDER_BALANCE,
    entrance,
    leaveAheadMs: PREY_BALANCE.leaveAheadMs,
    awayStepMs: PREY_BALANCE.awayStepMs,
  });
}
