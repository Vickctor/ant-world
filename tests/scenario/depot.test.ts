import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import { WORKS_BALANCE } from '@content/balance/works';
import { TASK_HAUL } from '@domain/labor/AntAgents';
import type { SaveGame } from '@domain/sim/SaveGame';
import { depotFoodId } from '@domain/works/DepotStore';
import type { FoodItemData } from '@domain/world/FoodItem';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt } from '../support/resumeGame';

/**
 * The depot and the rampart, end to end (M8-03, ADR-0147): the whole game, headless. A depot
 * beside a far piece of food empties it sooner than carrying it all home, live and away.
 */
const FPS = 60;
const MINUTE = 60 * FPS;
const SLOW_MS = 300_000;
const FOOD = 101;
const WORM_MG = 60;
const FAR = { x: -420, z: 60 };

function start() {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const game = new GameContainer(
    { seed: 7, phase: 'established', debug: true, workers: 60, difficulty: 'normal' },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR },
  );
  game.start();
  frames.frame(0);
  game.port.send({ type: 'DebugSetWeather', kind: 'clear' });
  frames.frames(2);
  return { save: (game.port as LocalSimulationPort).save(), clock };
}

/** The game with a big earthworm far off, known to the colony, and a depot by it or none. */
function boot(depot: boolean, stored = 0) {
  const { save, clock } = start();
  const now = save.time.worldMs;
  const times = { appearedAt: now, freshUntil: now + 1e9, goneAt: now + 2e9, spoiled: false };
  const lying = { ...times, scale: 1, yaw: 0, waterMg: 0, takenMg: 0 };
  const worm: FoodItemData = {
    ...{ ...lying, id: FOOD, kind: 'earthworm', ...FAR, sugarMg: 0, proteinMg: WORM_MG },
  };
  const at = { x: FAR.x + 40, z: FAR.z };
  const stock: FoodItemData = {
    ...{ ...lying, id: depotFoodId(1), kind: 'depot', ...at, sugarMg: 0, proteinMg: stored },
  };
  const { world } = save;
  if (!world.labor || !world.food) throw new Error('a colony in its garden');
  const wall = { slot: 1, ...at, pellets: WORKS_BALANCE.depots.pellets };
  const job = { id: 900, kind: 'haul', target: stored > 0 ? 1 : FOOD, slots: 6, taken: 0 };
  const patched = {
    ...save,
    world: {
      ...world,
      food: { ...world.food, items: [stored > 0 ? stock : worm] },
      labor: { ...world.labor, jobs: [job], nextJobId: 901 },
      works: { rampart: null, depots: depot ? [wall] : [], robbedDay: null },
    },
  } as unknown as SaveGame;
  return resumeAt(patched, clock);
}

const left = (game: GameContainer, id: number) => {
  const food = (game.port as LocalSimulationPort).save().world.food;
  const item = food?.items.find((one) => one.id === id);
  return item ? item.sugarMg + item.proteinMg : 0;
};

/** How much of the worm the haulers have cut off in `minutes`. */
function cutIn(minutes: number, depot: boolean) {
  const { game, frames } = boot(depot);
  let most = 0;
  for (let m = 0; m < minutes; m++) {
    frames.frames(MINUTE);
    most = Math.max(most, left(game, depotFoodId(1)));
  }
  return { cut: WORM_MG - left(game, FOOD), most, game };
}

describe('the depot', () => {
  it(
    'empties a far piece of food sooner than carrying it home',
    () => {
      const home = cutIn(20, false);
      const near = cutIn(20, true);
      expect(home.cut).toBeGreaterThan(0);
      expect(near.most).toBeGreaterThan(0);
      expect(near.cut).toBeGreaterThan(home.cut * 1.3);
    },
    SLOW_MS,
  );

  it(
    'is emptied into the nest by haulers of its own',
    () => {
      const { game, frames } = boot(true, 4);
      const { labor } = game.work;
      let haulers = 0;
      for (let m = 0; m < 60 && left(game, depotFoodId(1)) > 0; m++) {
        frames.frames(MINUTE);
        haulers = Math.max(haulers, labor.agents.countTask(TASK_HAUL));
      }
      expect(haulers).toBeGreaterThan(0);
      expect(left(game, depotFoodId(1))).toBe(0);
    },
    SLOW_MS,
  );

  it(
    'works while the player is away too',
    () => {
      const cut = (depot: boolean) => {
        const { game, frames } = boot(depot);
        frames.frames(2);
        game.debug?.away.controller.jump(30);
        frames.frames(2 * FPS);
        return { worm: WORM_MG - left(game, FOOD), stock: left(game, depotFoodId(1)) };
      };
      const [near, home] = [cut(true), cut(false)];
      expect(near.worm).toBeGreaterThan(home.worm);
      expect(home.stock).toBe(0);
    },
    SLOW_MS,
  );
});

describe('the rampart', () => {
  it(
    'is built of the mound’s soil by the diggers',
    () => {
      const { save, clock } = start();
      const { game, frames } = resumeAt(save, clock);
      game.port.send({ type: 'DebugAddSoil', pellets: 2_000 });
      game.port.send({ type: 'BuildRampart' });
      let built = 0;
      for (let m = 0; m < 30 && built === 0; m++) {
        frames.frames(MINUTE);
        built = game.port.query({ type: 'Works' })?.rampart ?? 0;
      }
      expect(built).toBeGreaterThan(0);
      game.debug?.away.controller.jump(240);
      frames.frames(2 * FPS);
      expect(game.port.query({ type: 'Works' })?.rampart).toBeGreaterThan(built + 0.1);
    },
    SLOW_MS,
  );
});
