import { GameContainer, type GameOptions } from '@app/GameContainer';
import type {
  LoadResult,
  SaveRepository,
  SaveWriteReport,
} from '@application/ports/SaveRepository';
import type { WeatherKind } from '@domain/climate/Weather';
import type { EpochMs } from '@domain/core/units';
import { STEP_DOZE } from '@domain/labor/AntAgents';
import type { SaveGame } from '@domain/sim/SaveGame';
import { REGION_NEST } from '@domain/world/Region';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames, StillCalendar } from '../support/fakePlatform';

/**
 * The time of day, end to end (M1-12, ADR-0030): the whole game, headless, on a calendar
 * whose clock stands still. At night about half as many go out, and those in the nest doze; in
 * a dry or hot midday everyone keeps in; the ants outside at dawn drink the dew. With the
 * setting off the night plays as the day: the setting acts only on the behaviour.
 */
const FPS = 60;
const MINUTE = 60 * FPS;
const STRIDE = 10;
const SLOW_MS = 180_000;
const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
/** 15 June. */
const JUNE = 165;

class MemoryRepository implements SaveRepository {
  readonly saved: { game: SaveGame; savedAt: EpochMs }[] = [];

  load(): Promise<LoadResult> {
    return Promise.resolve({ kind: 'empty' });
  }

  save(game: SaveGame, savedAt: EpochMs): Promise<SaveWriteReport> {
    this.saved.push({ game, savedAt });
    return Promise.resolve({ bytes: 1 });
  }
}

function boot(minute: number, options: Partial<GameOptions> = {}, wall?: number, follow = true) {
  const clock = new FakeClock();
  if (wall !== undefined) clock.wall = wall;
  const frames = new ManualFrames(clock);
  const game = new GameContainer(
    { seed: 3, phase: 'established', debug: true, ...options },
    { wallClock: clock, frames, calendar: new StillCalendar(minute, JUNE) },
  );
  if (!follow) game.port.send({ type: 'SetFollowDay', follow: false });
  game.start();
  frames.frame(0);
  // The garden's weather starts with the climate's first run, a second in.
  frames.frames(2 * FPS);
  return { game, frames };
}

function count(game: GameContainer, test: (i: number) => boolean): number {
  let n = 0;
  for (let i = 0; i < game.work.labor.agents.count; i++) if (test(i)) n++;
  return n;
}

function outside(game: GameContainer): number {
  return count(game, (i) => game.work.labor.moves.region[i] !== REGION_NEST);
}

/** Runs `minutes` with food about and the weather held; the most outside at once. */
function play(game: GameContainer, frames: ManualFrames, minutes: number, weather: WeatherKind) {
  const debug = game.debug?.controller;
  if (!debug) throw new Error('the debug panel');
  debug.setWeather(weather);
  debug.dropFood('biscuit');
  debug.dropFood('insect');
  let most = 0;
  let dozing = 0;
  for (let i = 0; i < (minutes * MINUTE) / STRIDE; i++) {
    frames.frames(STRIDE);
    most = Math.max(most, outside(game));
    dozing = Math.max(
      dozing,
      count(game, (a) => game.work.labor.agents.step[a] === STEP_DOZE),
    );
  }
  return { most, dozing };
}

describe('the time of day', () => {
  it(
    'sends about half as many out at night, the others doze; with the setting off, as by day',
    () => {
      const day = boot(10 * 60 + 30);
      const byDay = play(day.game, day.frames, 15, 'clear');
      const night = boot(23 * 60 + 30);
      const byNight = play(night.game, night.frames, 15, 'clear');
      expect(byDay.dozing).toBe(0);
      expect(byNight.dozing).toBeGreaterThan(0);
      expect(byNight.most).toBeLessThan(byDay.most);
      expect(byNight.most).toBeGreaterThanOrEqual(1);
      expect(night.game.port.query({ type: 'Day' })).toMatchObject({
        phase: 'night',
        follow: true,
      });

      // The setting off: nobody dozes at night, and as many go out as by day. Not move for move
      // any more: the night's air and soil are cooler (M4-02), so the ants are a little slower.
      // Both within the same garden day: at 17:00 UTC neither clock is past a midnight.
      const wall = Math.floor(new FakeClock().wall / DAY_MS) * DAY_MS + 17 * HOUR_MS;
      const free = boot(23 * 60 + 30, {}, wall, false);
      const freeDay = boot(10 * 60 + 30, {}, wall, false);
      const freeNight = play(free.game, free.frames, 15, 'clear');
      const freeByDay = play(freeDay.game, freeDay.frames, 15, 'clear');
      expect(free.game.port.query({ type: 'Day' })?.phase).toBe('night');
      expect(freeNight.dozing).toBe(0);
      expect(freeNight.most).toBeGreaterThanOrEqual(Math.floor(freeByDay.most * 0.8));
    },
    SLOW_MS,
  );

  it(
    'keeps everyone in for the midday rest in heat, not in fair weather',
    () => {
      const heat = boot(13 * 60);
      // Those out in the first second, before the heat was known, go home…
      play(heat.game, heat.frames, 3, 'heat');
      expect(heat.game.port.query({ type: 'Day' })?.middayRest).toBe(true);
      // …and nobody goes out again while it lasts.
      expect(play(heat.game, heat.frames, 10, 'heat').most).toBe(0);
      const fair = boot(13 * 60);
      expect(play(fair.game, fair.frames, 10, 'clear').most).toBeGreaterThan(0);
    },
    SLOW_MS,
  );

  it(
    'lets the ants outside at dawn drink the dew: more water than on a dry morning',
    async () => {
      // A colony short of water: the starting one, saved, its water store all but empty.
      const clock = new FakeClock();
      const saves = new MemoryRepository();
      const first = new GameContainer(
        { seed: 3, phase: 'established', debug: true },
        { wallClock: clock, frames: new ManualFrames(clock), calendar: DAYTIME_CALENDAR, saves },
      );
      first.start();
      await first.saves?.saveNow();
      const saved = saves.saved.at(-1)?.game;
      const colony = saved?.world.colony;
      if (!saved || !colony?.stores) throw new Error('a save with stores expected');
      const thirsty: SaveGame = {
        ...saved,
        world: { ...saved.world, colony: { ...colony, stores: { ...colony.stores, water: 1 } } },
      };
      const resume = (minute: number) =>
        boot(minute, { resume: { game: thirsty, copy: 0, problems: [], loadMs: 0 } }, clock.wall);
      const water = (game: GameContainer) => game.port.query({ type: 'Needs' })?.water.storeMg ?? 0;
      const dewy = resume(5 * 60);
      const dry = resume(10 * 60 + 30);
      play(dewy.game, dewy.frames, 15, 'clear');
      play(dry.game, dry.frames, 15, 'clear');
      expect(dewy.game.port.query({ type: 'Day' })?.dew).toBe(1);
      expect(water(dewy.game)).toBeGreaterThan(water(dry.game) + 0.1);
    },
    SLOW_MS,
  );
});
