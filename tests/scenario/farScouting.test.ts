import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import { BIG_FOREST } from '@content/blueprints/bigForest';
import type { SaveGame } from '@domain/sim/SaveGame';
import type { FoodItemData } from '@domain/world/FoodItem';
import { ForestRegions } from '@domain/world/ForestRegions';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt } from '../support/resumeGame';

/** Scouts out in the 20 m forest (M7-02c2, ADR-0096): the whole game, headless. */
const FPS = 60;
const MINUTE = 60 * FPS;

function boot(workers: number, scouts: number) {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const game = new GameContainer(
    { seed: 11, phase: 'established', debug: true, workers, difficulty: 'normal' },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR },
  );
  game.start();
  frames.frame(0);
  game.port.send({ type: 'DebugSetWeather', kind: 'clear' });
  frames.frames(2 * FPS);
  game.port.send({ type: 'AssignWorkers', kind: 'scout', count: scouts });
  frames.frames(2);
  return { game, frames, clock };
}

const saveOf = (game: GameContainer): SaveGame => (game.port as LocalSimulationPort).save();
const explored = (save: SaveGame) => new ForestRegions(BIG_FOREST, save.world.sight?.far ?? '');

describe('scouting the 20 m forest (M7-02c2)', () => {
  it('a big colony’s scouts walk out of the 2 m forest and come home; the save keeps where', () => {
    const run = boot(300, 40);
    run.frames.frames(40 * MINUTE);
    const save = saveOf(run.game);
    const regions = explored(save);
    expect(regions.count).toBeGreaterThan(3);
    // Back from a load, the colony knows the same regions.
    const back = resumeAt(save, run.clock);
    expect(explored(saveOf(back.game)).pack()).toBe(regions.pack());
  }, 600_000);

  it('a young colony’s scouts keep near: not farther than their reach', () => {
    const run = boot(12, 4);
    run.frames.frames(40 * MINUTE);
    const regions = explored(saveOf(run.game));
    const middle = new Float64Array(2);
    for (let k = 0; k < regions.side * regions.side; k++) {
      if (regions.isInner(k) || !regions.explored(k)) continue;
      regions.middle(k, middle);
      // 1.5 m reach, plus half a region's diagonal and a step past a waypoint.
      expect(Math.hypot(middle[0] ?? 0, middle[1] ?? 0)).toBeLessThan(1_500 + 360 + 200);
    }
  }, 600_000);

  // What falls by itself is rare and far apart: whether a scout meets it within a test's time is
  // luck (over 12 seeds, 2–5 colonies in 90 minutes). So the test lays its own for the scouts.
  it('food falls on the chosen ground, and the scouts find what lies there and the colony fetches it (M7-02c2b)', () => {
    const run = boot(300, 40);
    // A colony that knows the forest a metre round its own: food falls there at full strength.
    const known = new ForestRegions(BIG_FOREST);
    for (let x = -1_750; x <= 1_750; x += 500) {
      for (let z = -1_750; z <= 1_750; z += 500) known.walk(x, z, 0);
    }
    const save = saveOf(run.game);
    const { sight, food } = save.world;
    if (!sight || !food) throw new Error('no sight or food');
    const now = run.clock.wall;
    const laid = ringOfSeeds(now);
    const back = resumeAt(
      {
        ...save,
        world: {
          ...save.world,
          sight: { ...sight, far: known.pack() },
          food: { ...food, items: [...laid, ...food.items] },
        },
      },
      run.clock,
    );
    // The player sends the gatherers two metres to the east (MJ-01): food comes there.
    const home = back.game.port.query({ type: 'Grounds' })?.home ?? 0;
    back.game.port.send({ type: 'ChooseGrounds', area: home + 2 });
    let fell = false;
    let fetched = false;
    for (let m = 0; m < 90 && !(fell && fetched); m++) {
      back.frames.frames(MINUTE);
      const far = (saveOf(back.game).world.food?.items ?? []).filter(isFar);
      fell ||= far.some((item) => item.id >= laid.length);
      fetched ||= far.some((item) => item.id < laid.length && item.takenMg > 0);
    }
    expect(fell).toBe(true);
    expect(fetched).toBe(true);
  }, 600_000);

  it('while away the scouts come to know more of the forest (M7-02c2b)', () => {
    const run = boot(300, 40);
    run.frames.frames(2 * MINUTE);
    const before = explored(saveOf(run.game)).count;
    run.game.debug?.away.controller.jump(8 * 60);
    run.frames.frame();
    expect(run.game.catchUp.gaps.last?.plan.mode).toBe('away');
    expect(explored(saveOf(run.game)).count).toBeGreaterThan(before + 10);
  }, 600_000);
});

/** Whether a piece lies beyond the fine 2 m forest. */
function isFar(item: { readonly x: number; readonly z: number }): boolean {
  return Math.max(Math.abs(item.x), Math.abs(item.z)) >= BIG_FOREST.innerMm / 2;
}

/** Seeds lying in the 20 m forest all round the fine one, there for the whole test. */
function ringOfSeeds(now: number): FoodItemData[] {
  const pieces = 12;
  const day = 24 * 3_600_000;
  return Array.from({ length: pieces }, (_, id) => {
    const angle = (id / pieces) * 2 * Math.PI;
    return {
      ...{ id, kind: 'seeds', scale: 1, yaw: 0, spoiled: false },
      ...{ x: Math.cos(angle) * 1_500, z: Math.sin(angle) * 1_500 },
      ...{ appearedAt: now, freshUntil: now + day, goneAt: now + day },
      ...{ sugarMg: 2, proteinMg: 2, waterMg: 0, takenMg: 0 },
    } satisfies FoodItemData;
  });
}
