import { GameContainer, type GameOptions } from '@app/GameContainer';
import type { SaveRepository } from '@application/ports/SaveRepository';
import { FOREST } from '@content/blueprints/forest';
import { ashoreSave } from '@domain/sim/ashoreSave';
import type { SaveGame } from '@domain/sim/SaveGame';
import { GardenGround } from '@domain/world/GardenGround';
import { inWater } from '@domain/world/Pools';
import { REGION_SURFACE } from '@domain/world/Region';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';

const [POOL] = FOREST.pools;
const { x, z } = POOL;

/** The game's save with ants, food, marks, a squad, a post and a trail where the water is now. */
function drowned(save: SaveGame): SaveGame {
  const { world, directives } = save;
  if (!world.labor || !directives || !world.food) throw new Error('no colony');
  const ants = world.labor.ants.map((ant, k) =>
    k % 3 === 0
      ? {
          ...ant,
          region: REGION_SURFACE,
          target: -1,
          pose: [x + (k % 20), 0, z, ...ant.pose.slice(3)],
        }
      : ant,
  );
  const food = {
    ...{
      id: 900_001,
      kind: 'seeds' as const,
      x,
      z: z + 8,
      yaw: 0,
      scale: 1,
      appearedAt: save.time.worldMs,
    },
    ...{ freshUntil: save.time.worldMs + 3_600_000, goneAt: save.time.worldMs + 7_200_000 },
    ...{ sugarMg: 5, proteinMg: 5, waterMg: 0 },
    ...{ materialMg: 0, takenMg: 0 },
  };
  const trail = {
    slot: 1,
    points: [30, 35, 0, 120, x, z],
    strength: 0.5,
    laidMm: 180,
    layers: [],
    roof: null,
  };
  return {
    ...save,
    directives: { ...directives, trails: [trail] },
    world: {
      ...world,
      labor: { ...world.labor, ants },
      food: { ...world.food, items: [...world.food.items, food as never] },
      marks: { nextId: 2, marks: [{ id: 1, kind: 'gather', x, z, radiusMm: 20 }] },
    },
  };
}

/** Boots a game, runs it for `frames` frames, and gives the last save it wrote. */
async function played(options: Partial<GameOptions>, frames: number, wall?: number) {
  const clock = new FakeClock();
  if (wall !== undefined) clock.wall = wall;
  const manual = new ManualFrames(clock);
  let last: SaveGame | null = null;
  const saves: SaveRepository = {
    load: () => Promise.resolve({ kind: 'empty' }),
    save: (game) => {
      last = game;
      return Promise.resolve({ bytes: 1 });
    },
  };
  const game = new GameContainer(
    { seed: 5, phase: 'established', debug: true, nest: 'ready', workers: 30, ...options },
    { wallClock: clock, frames: manual, calendar: DAYTIME_CALENDAR, saves },
  );
  game.start();
  manual.frames(frames);
  await new Promise((resolve) => setTimeout(resolve, 0));
  game.dispose();
  if (!last) throw new Error('an autosave expected');
  return last as SaveGame;
}

describe('an old save where the pool is now (M9-01e)', () => {
  const ground = new GardenGround(FOREST);

  it('comes ashore: nothing is lost, and the ants walk on', async () => {
    const save = drowned(await played({}, 62 * 60));
    const resume = { game: save, copy: 0, problems: [], loadMs: 0 };
    const now = await played({ resume }, 62 * 60, save.time.wallMs + 1_000);
    expect(now.world.colony?.ants).toHaveLength(save.world.colony?.ants.length ?? 0);
    for (const ant of now.world.labor?.ants ?? []) {
      if (ant.region !== REGION_SURFACE) continue;
      expect(inWater(ground.water, ant.pose[0] ?? 0, ant.pose[2] ?? 0)).toBe(false);
    }
    const spots = [...(now.world.food?.items ?? []), ...(now.world.marks?.marks ?? [])];
    expect(spots.length).toBeGreaterThan(0);
    for (const spot of spots) expect(inWater(ground.water, spot.x, spot.z)).toBe(false);
  });

  it('moves a trail and leaves a save without anything in the water as it was', async () => {
    const dry = await played({}, 62 * 60);
    expect(ashoreSave(dry, ground)).toEqual(dry);
    const [trail] = ashoreSave(drowned(dry), ground).directives?.trails ?? [];
    expect(trail?.points.slice(0, 4)).toEqual([30, 35, 0, 120]);
    expect(inWater(ground.water, trail?.points.at(-2) ?? 0, trail?.points.at(-1) ?? 0)).toBe(false);
  });
});
