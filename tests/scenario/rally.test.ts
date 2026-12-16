import { GameContainer } from '@app/GameContainer';
import type { SaveRepository } from '@application/ports/SaveRepository';
import { SOIL_MATERIALS } from '@content/soil/soilMaterials';
import type { DomainEvent } from '@domain/core/DomainEvent';
import { TASK_RALLY, TASKS } from '@domain/labor/AntAgents';
import type { SaveGame } from '@domain/sim/SaveGame';
import { SoilMaterialTable } from '@domain/soil/SoilMaterial';
import { REGION_NEST, REGION_SURFACE } from '@domain/world/Region';
import { SaveCodec } from '@infrastructure/persistence/SaveCodec';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt, stateHash } from '../support/resumeGame';

/**
 * The player's rally, end to end (MS-05, ADR-0063): the whole game, headless. Free ants go to
 * the food or the place, nobody leaves another work for it, and it ends by itself.
 */
const FPS = 60;
const MINUTE = 60 * FPS;
const SLOW_MS = 120_000;
type Ended = Extract<DomainEvent, { type: 'RallyEnded' }>;

function boot(workers = 60) {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const saves: SaveGame[] = [];
  const repository: SaveRepository = {
    load: () => Promise.resolve({ kind: 'empty' }),
    save: (game) => {
      saves.push(game);
      return Promise.resolve({ bytes: 1 });
    },
  };
  const game = new GameContainer(
    { seed: 7, phase: 'established', debug: true, workers, difficulty: 'normal' },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR, saves: repository },
  );
  game.start();
  frames.frame(0);
  game.port.send({ type: 'DebugSetWeather', kind: 'clear' });
  frames.frames(2 * FPS);
  const ended: Ended[] = [];
  const rejected: string[] = [];
  game.port.on('RallyEnded', (event) => ended.push(event));
  game.port.on('CommandRejected', (event) => rejected.push(event.reason));
  return { game, frames, clock, saves, ended, rejected };
}

function drop(game: GameContainer, frames: ManualFrames) {
  const before = new Set(game.port.query({ type: 'Food' })?.items.map((item) => item.id));
  game.port.send({ type: 'DebugDropFood', kind: 'apple' });
  frames.frames(2);
  const item = game.port.query({ type: 'Food' })?.items.find((it) => !before.has(it.id));
  if (!item) throw new Error('the food was dropped');
  return item;
}

const rallyOf = (game: GameContainer) => game.port.query({ type: 'Rally' });

/** How much of an apple is left a few minutes after it fell, with or without a rally to it. */
function left(count: number, minutes: number): number {
  const { game, frames } = boot();
  const { id, x, z } = drop(game, frames);
  if (count > 0) game.port.send({ type: 'CallRally', x, z, foodId: id, count });
  frames.frames(minutes * MINUTE);
  return game.port.query({ type: 'Food' })?.items.find((item) => item.id === id)?.left ?? 0;
}

describe('the player’s rally', () => {
  it(
    'brings food home faster than the colony alone, and a bigger team faster still',
    () => {
      const alone = left(0, 8);
      const few = left(4, 8);
      const many = left(15, 8);
      expect(few).toBeLessThan(alone);
      expect(many).toBeLessThan(few);
    },
    SLOW_MS,
  );

  it(
    'takes only free ants: every other work keeps its number',
    () => {
      const { game, frames, rejected } = boot();
      const free = rallyOf(game)?.free ?? 0;
      const shares = game.port.query({ type: 'Directives' })?.shares;
      const { agents } = game.work.labor;
      const { id, x, z } = drop(game, frames);
      game.port.send({ type: 'CallRally', x, z, foodId: id, count: 500 });
      frames.frames(30 * FPS);
      expect(rejected).toEqual([]);
      expect(rallyOf(game)?.running).toMatchObject({ ants: free, food: 'apple' });
      expect(agents.countTask(TASK_RALLY)).toBeGreaterThan(free * 0.8);
      expect(agents.countTask(TASK_RALLY)).toBeLessThanOrEqual(free);
      expect(game.port.query({ type: 'Directives' })?.shares).toEqual(shares);
      expect(agents.countTask(TASKS.indexOf('nurse'))).toBeGreaterThan(0);
    },
    SLOW_MS,
  );

  it(
    'gathers at a bare place, and goes home when called back',
    () => {
      const { game, frames, ended } = boot();
      const { agents, moves } = game.work.labor;
      const { x, z } = game.world.ground.blueprint.entrance;
      const place = { x: x - 60, z: z - 60 };
      game.port.send({ type: 'CallRally', ...place, foodId: null, count: 10 });
      frames.frames(3 * MINUTE);
      const there = () => {
        const pos = new Float32Array(3);
        let n = 0;
        for (let i = 0; i < agents.count; i++) {
          if (agents.task[i] !== TASK_RALLY || moves.region[i] !== REGION_SURFACE) continue;
          moves.position(i, pos, 0);
          if (Math.hypot((pos[0] ?? 0) - place.x, (pos[2] ?? 0) - place.z) < 35) n++;
        }
        return n;
      };
      expect(there()).toBeGreaterThanOrEqual(5);
      game.port.send({ type: 'EndRally' });
      frames.frames(2 * MINUTE);
      expect(ended.map(({ reason }) => reason)).toEqual(['recalled']);
      expect(agents.countTask(TASK_RALLY)).toBe(0);
      expect(there()).toBe(0);
    },
    SLOW_MS,
  );

  it(
    'ends when the food is gone, when its hour is up, and when it rains',
    () => {
      const done = boot();
      const food = drop(done.game, done.frames);
      done.game.port.send({ type: 'CallRally', x: food.x, z: food.z, foodId: food.id, count: 18 });
      for (let m = 0; m < 59 && done.ended.length === 0; m++) done.frames.frames(MINUTE);
      expect(done.ended[0]?.reason).toBe('done');
      expect(done.ended[0]?.loads).toBeGreaterThan(5);

      const time = boot(20);
      time.game.port.send({ type: 'CallRally', x: 0, z: 0, foodId: null, count: 2 });
      time.frames.frames(59 * MINUTE);
      expect(time.ended).toEqual([]);
      time.frames.frames(2 * MINUTE);
      expect(time.ended.map(({ reason }) => reason)).toEqual(['time']);

      const rain = boot(20);
      rain.game.port.send({ type: 'CallRally', x: 0, z: 0, foodId: null, count: 2 });
      rain.frames.frames(MINUTE);
      rain.game.port.send({ type: 'DebugSetWeather', kind: 'rain' });
      rain.frames.frames(4 * MINUTE);
      expect(rain.ended.map(({ reason }) => reason)).toEqual(['shelter']);
      rain.game.port.send({ type: 'CallRally', x: 0, z: 0, foodId: null, count: 2 });
      rain.frames.frames(FPS);
      expect(rain.rejected).toEqual(['sheltering']);
      const { agents, moves } = rain.game.work.labor;
      let outside = 0;
      for (let i = 0; i < agents.count; i++) if (moves.region[i] !== REGION_NEST) outside++;
      expect(outside).toBe(0);
    },
    SLOW_MS,
  );

  it(
    'goes on from a save exactly as it would have',
    async () => {
      const { game, frames, clock, saves } = boot();
      const { id, x, z } = drop(game, frames);
      game.port.send({ type: 'CallRally', x, z, foodId: id, count: 12 });
      frames.frames(90 * FPS);
      const codec = new SaveCodec('test', new SoilMaterialTable(SOIL_MATERIALS));
      await game.saves?.saveNow();
      const save = saves.at(-1);
      if (!save) throw new Error('the game was saved');
      expect(save.directives?.rally?.ants).toHaveLength(12);
      const file = await codec.toFile(save, clock.wall as never);
      const other = resumeAt((await codec.fromFile(file)).game, clock);
      for (let s = 0; s < 120; s++) {
        frames.frames(FPS);
        other.frames.frames(FPS);
        expect(stateHash(other.game)).toBe(stateHash(game));
      }
    },
    SLOW_MS,
  );

  it(
    'is over when the player comes back from an absence',
    () => {
      const { game, frames, ended } = boot(20);
      game.port.send({ type: 'CallRally', x: 0, z: 0, foodId: null, count: 2 });
      frames.frames(MINUTE);
      game.debug?.away.controller.jump(30);
      frames.frames(2);
      // Told to the absence's journal, not to the panel: the player sees the garden without it.
      expect(game.catchUp.journal.count('RallyEnded')).toBe(1);
      expect(ended).toEqual([]);
      expect(rallyOf(game)?.running).toBeNull();
    },
    SLOW_MS,
  );
});
