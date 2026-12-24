import { FOOD_BALANCE } from '@content/balance/food';
import { MORTALITY_BALANCE } from '@content/balance/mortality';
import { PREY_BALANCE } from '@content/balance/prey';
import { STORY_BALANCE } from '@content/balance/story';
import { MOISTURE_BALANCE, WEATHER_BALANCE } from '@content/balance/weather';
import type { PreyVisits } from '@domain/prey/PreyVisits';
import type { SimSystem } from '@domain/sim/SimSystem';
import { FeastSystem } from '@domain/story/FeastSystem';
import { FloodSystem } from '@domain/story/FloodSystem';
import { StorySystem } from '@domain/story/StorySystem';
import { storyCommandHandlers } from '@domain/story/storyCommandHandlers';
import type { Calendar } from '@domain/time/Calendar';
import { CalendarDays } from '@domain/time/CalendarDays';
import { ALWAYS_SUMMER } from '@domain/time/Season';
import type { FoodSpawner } from '@domain/world/FoodSpawner';
import type { RestoredWorld } from './restoreWorld';
import { rescueDepth } from './sealParts';

/** The great feast (M5-03b): what falls from `spawner`, and the spider among `visits`. */
export function feastSystem(
  { state }: RestoredWorld,
  calendar: Calendar,
  spawner: FoodSpawner,
  visits: PreyVisits,
): FeastSystem {
  return new FeastSystem({
    seed: state.config.seed,
    days: new CalendarDays(calendar),
    seasons: state.season ?? ALWAYS_SUMMER,
    spawner,
    visits,
    balance: STORY_BALANCE.feast,
    foodSlotMs: FOOD_BALANCE.slotMs,
    weakWorkers: STORY_BALANCE.cloudburst.weakWorkers,
    awayStepMs: PREY_BALANCE.awayStepMs,
  });
}

/**
 * The great events (M5-03a): the storyteller, the feast, `climate` with the rain it plans, the
 * flood.
 */
export function weatherSystems(
  world: RestoredWorld,
  calendar: Calendar,
  climate: SimSystem,
  feast: FeastSystem,
): readonly SimSystem[] {
  const { state, difficulty } = world;
  const shared = { seed: state.config.seed, difficulty, hourMs: WEATHER_BALANCE.slotMs };
  const depth = rescueDepth();
  return [
    new StorySystem({
      ...shared,
      days: new CalendarDays(calendar),
      seasons: state.season ?? ALWAYS_SUMMER,
      balance: STORY_BALANCE,
      awayStepMs: PREY_BALANCE.awayStepMs,
      feast,
    }),
    feast,
    climate,
    new FloodSystem({
      ...shared,
      balance: STORY_BALANCE.cloudburst,
      slotMs: MOISTURE_BALANCE.slotMs,
      bodyMg: MORTALITY_BALANCE.corpses.massMg.worker,
      reaches: (zone, burst) => depth.shallow(zone, burst),
    }),
  ];
}

export function storyCommands(feast: FeastSystem): ReturnType<typeof storyCommandHandlers> {
  const { cloudburst, winter } = STORY_BALANCE;
  const hourMs = WEATHER_BALANCE.slotMs;
  return storyCommandHandlers(cloudburst.hours, hourMs, feast, winter.hours * hourMs);
}
