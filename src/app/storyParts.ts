import { MORTALITY_BALANCE } from '@content/balance/mortality';
import { PREY_BALANCE } from '@content/balance/prey';
import { STORY_BALANCE } from '@content/balance/story';
import { MOISTURE_BALANCE, WEATHER_BALANCE } from '@content/balance/weather';
import type { SimSystem } from '@domain/sim/SimSystem';
import { FloodSystem } from '@domain/story/FloodSystem';
import { StorySystem } from '@domain/story/StorySystem';
import { storyCommandHandlers } from '@domain/story/storyCommandHandlers';
import type { Calendar } from '@domain/time/Calendar';
import { CalendarDays } from '@domain/time/CalendarDays';
import { ALWAYS_SUMMER } from '@domain/time/Season';
import type { RestoredWorld } from './restoreWorld';
import { rescueDepth } from './sealParts';

/** The great events (M5-03a): the storyteller, `climate` with the rain it plans, the flood. */
export function weatherSystems(
  world: RestoredWorld,
  calendar: Calendar,
  climate: SimSystem,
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
    }),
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

export const STORY_COMMANDS = storyCommandHandlers(
  STORY_BALANCE.cloudburst.hours,
  WEATHER_BALANCE.slotMs,
);
