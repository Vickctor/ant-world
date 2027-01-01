import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import { HUNT_BALANCE } from '@content/balance/hunt';
import type { LayingPace, RearingDirection } from '@domain/colony/Rearing';
import type { DifficultyId } from '@domain/difficulty/DifficultyPolicy';
import type { UpgradeId } from '@domain/projects/Upgrade';
import type { Calendar } from '@domain/time/Calendar';
import { FakeClock, ManualFrames } from './fakePlatform';
import { chooseGrounds } from './foragingPlayer';
import { withLevel } from './soldierSaves';

type GameOptions = ConstructorParameters<typeof GameContainer>[0];
type GamePlatform = ConstructorParameters<typeof GameContainer>[1];

const MS_PER_MINUTE = 60_000;
const MINUTES_PER_DAY = 24 * 60;
/** Central European summer time: two hours ahead of UTC. */
const ZONE_MIN = 120;
const MIDSUMMER_DAY = 172;
/** A live visit a day: a quarter of an hour, in 20 ms steps. */
const VISIT_FRAMES = (15 * MS_PER_MINUTE) / 20;
const LOOK_EVERY_HOURS = 4;
/** How often a hunting player looks for prey: so many times in a third of a visit. */
const VISIT_PARTS = 30;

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
  /** The level each upgrade reached (0: none yet). */
  readonly levels: Readonly<Record<string, number>>;
  /** Insects killed by the player's squads (MS-09). */
  readonly kills: number;
  /** Soldiers at the week's end (M8-01b). */
  readonly soldiers: number;
  readonly game: GameContainer;
}

/**
 * A summer week of a new game (M2-09): the player visits every morning for a quarter of an
 * hour, sends the gatherers to the richest ground it knows (MJ-01) and leaves the default split; the rest of the day is caught up as an
 * absence, looked at every four hours. `build` asks for these upgrades every morning; a
 * `hunter` hunts all through the visits, whenever enough ants are free (MS-09). `pace`: the
 * laying asked of the queen all week (M8-01a); `soldiers`: the larvae asked to grow into
 * soldiers, with the upgrade at its last level from the start (M8-01b).
 */
export function summerWeek(
  difficulty: DifficultyId,
  seed: number,
  build: readonly UpgradeId[] = [],
  hunter = false,
  pace: LayingPace = 'usual',
  soldiers: RearingDirection = 'workers',
): SummerWeek {
  const clock = new FakeClock();
  clock.wall = Date.UTC(2027, 5, 21, 5, 0);
  const frames = new ManualFrames(clock);
  const options = { seed, phase: 'established', debug: true, difficulty } as const;
  const platform = { wallClock: clock, frames, calendar: new MidsummerCalendar() };
  const game =
    soldiers === 'workers' ? new GameContainer(options, platform) : taught(options, platform);
  game.start();
  frames.frame(0);
  if (pace !== 'usual') game.port.send({ type: 'SetLayingPace', pace });
  if (soldiers !== 'workers') game.port.send({ type: 'SetSoldierRearing', direction: soldiers });
  const tally = { looks: 0, emptySugar: 0, emptyProtein: 0, emptyWater: 0 };
  const look = () => {
    const needs = game.port.query({ type: 'Needs' });
    tally.looks++;
    if ((needs?.sugar.level ?? 0) < 5) tally.emptySugar++;
    if ((needs?.protein.level ?? 0) < 5) tally.emptyProtein++;
    if ((needs?.water.level ?? 0) < 5) tally.emptyWater++;
  };
  let kills = 0;
  game.port.on('HuntEnded', ({ outcome }) => {
    if (outcome === 'killed') kills++;
  });
  const days: WeekDay[] = [];
  // The week checks the garden's food, not the growth levels (MJ-02).
  game.port.send({ type: 'DebugGrowUp' });
  for (let day = 1; day <= 7; day++) {
    chooseGrounds(game.port);
    for (const upgrade of build) game.port.send({ type: 'StartProject', upgrade });
    for (let quarter = 0; quarter < 3; quarter++) {
      for (let part = 0; part < VISIT_PARTS; part++) {
        if (hunter) hunt(game);
        frames.frames(VISIT_FRAMES / 3 / VISIT_PARTS);
      }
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
  const levels: Record<string, number> = {};
  for (const item of game.port.query({ type: 'Upgrades' })?.items ?? []) {
    levels[item.id] = item.level;
  }
  const grown = game.port.query({ type: 'Brood' })?.soldiers.grown ?? 0;
  return { days, ...tally, levels, kills, soldiers: grown, game };
}

/** A new game whose colony has made the whole soldiers' upgrade (M8-01b), as a loaded save. */
function taught(options: GameOptions, platform: GamePlatform): GameContainer {
  const first = new GameContainer(options, platform);
  const save = withLevel((first.port as LocalSimulationPort).save(), 3);
  first.dispose();
  return new GameContainer(
    { ...options, resume: { game: save, copy: 0, problems: [], loadMs: 0 } },
    platform,
  );
}

/** Sends a squad of a sure size after the nearest insect, if none is out and enough ants are free. */
export function hunt(game: GameContainer): void {
  const squads = game.port.query({ type: 'Squads' });
  if (!squads || squads.squads.length > 0) return;
  const insects = (game.port as LocalSimulationPort).save().world.prey?.items ?? [];
  const farMm = ({ pose }: (typeof insects)[number]) => Math.hypot(pose[0] ?? 0, pose[2] ?? 0);
  for (const { id, kind } of [...insects].sort((a, b) => farMm(a) - farMm(b))) {
    const count = Math.ceil(HUNT_BALANCE.kinds[kind].need * HUNT_BALANCE.odds.good);
    if (count > squads.free) continue;
    game.port.send({ type: 'FormSquad', x: 0, z: 0, foodId: null, preyId: id, count });
    return;
  }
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
