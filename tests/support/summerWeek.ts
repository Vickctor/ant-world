import { GameContainer } from '@app/GameContainer';
import type { DifficultyId } from '@domain/difficulty/DifficultyPolicy';
import type { UpgradeId } from '@domain/projects/Upgrade';
import type { Calendar } from '@domain/time/Calendar';
import { FakeClock, ManualFrames } from './fakePlatform';

const MS_PER_MINUTE = 60_000;
const MINUTES_PER_DAY = 24 * 60;
/** Central European summer time: two hours ahead of UTC. */
const ZONE_MIN = 120;
const MIDSUMMER_DAY = 172;
/** A live visit a day: a quarter of an hour, in 20 ms steps. */
const VISIT_FRAMES = (15 * MS_PER_MINUTE) / 20;
const LOOK_EVERY_HOURS = 4;

/** A midsummer calendar whose day and night follow the wall clock, as the browser's does. */
export class MidsummerCalendar implements Calendar {
  minuteOfDay(at: number): number {
    return Math.floor(at / MS_PER_MINUTE + ZONE_MIN) % MINUTES_PER_DAY;
  }

  daylightSavingMin(): number {
    return 60;
  }

  dayOfYear(): number {
    return MIDSUMMER_DAY;
  }
}

/** The colony at the end of a day of the week. */
export interface WeekDay {
  readonly ants: number;
  readonly brood: number;
  readonly sugar: number;
  readonly protein: number;
  readonly surplusSugarMg: number;
}

export interface SummerWeek {
  readonly days: readonly WeekDay[];
  /** Looks every four hours (and in the visits): how often a store's meter stood below 5. */
  readonly looks: number;
  readonly emptySugar: number;
  readonly emptyProtein: number;
  readonly emptyWater: number;
  readonly upgrades: Readonly<Record<string, string>>;
  readonly game: GameContainer;
}

/**
 * A summer week of a new game (M2-09): the player visits every morning for a quarter of an
 * hour and leaves the colony with its default split; the rest of the day is caught up as an
 * absence, looked at every four hours. `build` asks for these upgrades every morning.
 */
export function summerWeek(
  difficulty: DifficultyId,
  seed: number,
  build: readonly UpgradeId[] = [],
): SummerWeek {
  const clock = new FakeClock();
  clock.wall = Date.UTC(2027, 5, 21, 5, 0);
  const frames = new ManualFrames(clock);
  const game = new GameContainer(
    { seed, phase: 'established', debug: true, difficulty },
    { wallClock: clock, frames, calendar: new MidsummerCalendar() },
  );
  game.start();
  frames.frame(0);
  const tally = { looks: 0, emptySugar: 0, emptyProtein: 0, emptyWater: 0 };
  const look = () => {
    const needs = game.port.query({ type: 'Needs' });
    tally.looks++;
    if ((needs?.sugar.level ?? 0) < 5) tally.emptySugar++;
    if ((needs?.protein.level ?? 0) < 5) tally.emptyProtein++;
    if ((needs?.water.level ?? 0) < 5) tally.emptyWater++;
  };
  const days: WeekDay[] = [];
  for (let day = 1; day <= 7; day++) {
    for (const upgrade of build) game.port.send({ type: 'StartProject', upgrade });
    for (let quarter = 0; quarter < 3; quarter++) {
      frames.frames(VISIT_FRAMES / 3);
      look();
    }
    let left = MINUTES_PER_DAY - 15;
    while (left > 0) {
      const minutes = Math.min(left, LOOK_EVERY_HOURS * 60);
      game.debug?.away.controller.jump(minutes);
      frames.frame();
      look();
      left -= minutes;
    }
    days.push(dayOf(game));
  }
  const upgrades: Record<string, string> = {};
  for (const item of game.port.query({ type: 'Upgrades' })?.items ?? []) {
    upgrades[item.id] = item.state;
  }
  return { days, ...tally, upgrades, game };
}

function dayOf(game: GameContainer): WeekDay {
  const brood = game.port.query({ type: 'Brood' });
  const needs = game.port.query({ type: 'Needs' });
  return {
    ants: brood?.ants ?? 0,
    brood: (brood?.eggs ?? 0) + (brood?.larvae ?? 0) + (brood?.pupae ?? 0),
    sugar: Math.round(needs?.sugar.level ?? 0),
    protein: Math.round(needs?.protein.level ?? 0),
    surplusSugarMg: game.port.query({ type: 'Upgrades' })?.surplusSugarMg ?? 0,
  };
}
